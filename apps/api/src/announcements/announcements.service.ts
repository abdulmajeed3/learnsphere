import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';

@Injectable()
export class AnnouncementsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async findByCourse(courseId: string, userId: string) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');

    const isInstructor = course.instructorId === userId;
    if (!isInstructor) {
      const enrollment = await this.prisma.enrollment.findUnique({
        where: { studentId_courseId: { studentId: userId, courseId } },
      });
      if (!enrollment) throw new ForbiddenException('Must be enrolled or the instructor');
    }

    return this.prisma.announcement.findMany({
      where: { courseId },
      orderBy: { createdAt: 'desc' },
      include: { instructor: { select: { id: true, name: true, avatarUrl: true } } },
    });
  }

  async create(courseId: string, instructorId: string, dto: CreateAnnouncementDto) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');
    if (course.instructorId !== instructorId)
      throw new ForbiddenException('Not the course instructor');

    const [announcement, enrollments] = await Promise.all([
      this.prisma.announcement.create({
        data: { title: dto.title, body: dto.body, courseId, instructorId },
        include: { instructor: { select: { id: true, name: true, avatarUrl: true } } },
      }),
      this.prisma.enrollment.findMany({ where: { courseId }, select: { studentId: true } }),
    ]);

    const studentIds = enrollments.map((e) => e.studentId);
    this.notifications.createBulk(studentIds, {
      type: NotificationType.ANNOUNCEMENT,
      title: dto.title,
      body: `New announcement in ${course.title}`,
      courseId,
    });

    return announcement;
  }

  async remove(announcementId: string, instructorId: string) {
    const announcement = await this.prisma.announcement.findUnique({
      where: { id: announcementId },
    });
    if (!announcement) throw new NotFoundException('Announcement not found');
    if (announcement.instructorId !== instructorId)
      throw new ForbiddenException('Not the course instructor');

    await this.prisma.announcement.delete({ where: { id: announcementId } });
  }
}
