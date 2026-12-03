import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateThreadDto } from './dto/create-thread.dto';
import { CreateReplyDto } from './dto/create-reply.dto';

const AUTHOR_SELECT = { id: true, name: true, avatarUrl: true, role: true };

@Injectable()
export class DiscussionsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  private async assertAccess(userId: string, courseId: string) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');

    if (course.instructorId === userId) return { course, isInstructor: true };

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId: userId, courseId } },
    });
    if (!enrollment) throw new ForbiddenException('Must be enrolled to participate in discussions');

    return { course, isInstructor: false };
  }

  async listThreads(userId: string, courseId: string, page = 1, limit = 20) {
    await this.assertAccess(userId, courseId);
    const skip = (page - 1) * limit;

    const [threads, total] = await Promise.all([
      this.prisma.discussionThread.findMany({
        where: { courseId },
        include: {
          author: { select: AUTHOR_SELECT },
          _count: { select: { replies: true } },
        },
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.discussionThread.count({ where: { courseId } }),
    ]);

    return { data: threads, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getThread(userId: string, threadId: string) {
    const thread = await this.prisma.discussionThread.findUnique({
      where: { id: threadId },
      include: {
        author: { select: AUTHOR_SELECT },
        replies: {
          include: { author: { select: AUTHOR_SELECT } },
          orderBy: [{ isAnswer: 'desc' }, { createdAt: 'asc' }],
        },
      },
    });
    if (!thread) throw new NotFoundException('Thread not found');
    await this.assertAccess(userId, thread.courseId);
    return thread;
  }

  async createThread(userId: string, courseId: string, dto: CreateThreadDto) {
    await this.assertAccess(userId, courseId);
    return this.prisma.discussionThread.create({
      data: { title: dto.title, body: dto.body, authorId: userId, courseId },
      include: { author: { select: AUTHOR_SELECT } },
    });
  }

  async deleteThread(userId: string, threadId: string) {
    const thread = await this.prisma.discussionThread.findUnique({ where: { id: threadId } });
    if (!thread) throw new NotFoundException('Thread not found');

    const { course } = await this.assertAccess(userId, thread.courseId);
    if (thread.authorId !== userId && course.instructorId !== userId) {
      throw new ForbiddenException('Not authorized');
    }

    await this.prisma.discussionThread.delete({ where: { id: threadId } });
    return { message: 'Thread deleted' };
  }

  async pinThread(instructorId: string, threadId: string, pin: boolean) {
    const thread = await this.prisma.discussionThread.findUnique({ where: { id: threadId } });
    if (!thread) throw new NotFoundException('Thread not found');

    const course = await this.prisma.course.findUnique({ where: { id: thread.courseId } });
    if (!course || course.instructorId !== instructorId) {
      throw new ForbiddenException('Only the course instructor can pin threads');
    }

    return this.prisma.discussionThread.update({
      where: { id: threadId },
      data: { isPinned: pin },
      include: { author: { select: AUTHOR_SELECT } },
    });
  }

  async createReply(userId: string, threadId: string, dto: CreateReplyDto) {
    const thread = await this.prisma.discussionThread.findUnique({ where: { id: threadId } });
    if (!thread) throw new NotFoundException('Thread not found');
    await this.assertAccess(userId, thread.courseId);

    const reply = await this.prisma.discussionReply.create({
      data: { body: dto.body, authorId: userId, threadId },
      include: { author: { select: AUTHOR_SELECT } },
    });

    // Notify thread author (unless they replied to their own thread)
    if (thread.authorId !== userId) {
      this.notifications.createOne(thread.authorId, {
        type: NotificationType.DISCUSSION_REPLY,
        title: 'New reply on your thread',
        body: `Someone replied to "${thread.title}"`,
        courseId: thread.courseId,
        threadId,
      });
    }

    return reply;
  }

  async deleteReply(userId: string, replyId: string) {
    const reply = await this.prisma.discussionReply.findUnique({
      where: { id: replyId },
      include: { thread: { include: { course: true } } },
    });
    if (!reply) throw new NotFoundException('Reply not found');

    const isInstructor = reply.thread.course.instructorId === userId;
    if (reply.authorId !== userId && !isInstructor) {
      throw new ForbiddenException('Not authorized');
    }

    await this.prisma.discussionReply.delete({ where: { id: replyId } });
    return { message: 'Reply deleted' };
  }

  async markAnswer(userId: string, replyId: string) {
    const reply = await this.prisma.discussionReply.findUnique({
      where: { id: replyId },
      include: { thread: { include: { course: true } } },
    });
    if (!reply) throw new NotFoundException('Reply not found');

    const isInstructor = reply.thread.course.instructorId === userId;
    const isThreadAuthor = reply.thread.authorId === userId;
    if (!isInstructor && !isThreadAuthor) {
      throw new ForbiddenException('Only the thread author or instructor can mark an answer');
    }

    // Toggle: unmark all other answers in thread, then toggle this one
    const newValue = !reply.isAnswer;
    if (newValue) {
      await this.prisma.discussionReply.updateMany({
        where: { threadId: reply.threadId, isAnswer: true },
        data: { isAnswer: false },
      });
    }

    const updated = await this.prisma.discussionReply.update({
      where: { id: replyId },
      data: { isAnswer: newValue },
      include: { author: { select: AUTHOR_SELECT } },
    });

    // Notify the reply author when their answer is accepted (not when un-marked)
    if (newValue && reply.authorId !== userId) {
      this.notifications.createOne(reply.authorId, {
        type: NotificationType.ANSWER_MARKED,
        title: 'Your reply was marked as the answer',
        body: `Your reply on "${reply.thread.title}" was accepted`,
        courseId: reply.thread.courseId,
        threadId: reply.threadId,
      });
    }

    return updated;
  }
}
