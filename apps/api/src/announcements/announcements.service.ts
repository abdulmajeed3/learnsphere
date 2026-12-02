import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';

@Injectable()
export class AnnouncementsService {
  constructor(private prisma: PrismaService) {}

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

    return this.prisma.announcement.create({
      data: { title: dto.title, body: dto.body, courseId, instructorId },
      include: { instructor: { select: { id: true, name: true, avatarUrl: true } } },
    });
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
