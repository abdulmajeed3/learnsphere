import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AnnouncementsService } from './announcements.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

const mockAnnouncement = {
  id: 'ann-1',
  title: 'Welcome!',
  body: 'Course has started.',
  courseId: 'course-1',
  instructorId: 'inst-1',
  createdAt: new Date(),
  updatedAt: new Date(),
  instructor: { id: 'inst-1', name: 'Instructor', avatarUrl: null },
};

const mockCourse = { id: 'course-1', instructorId: 'inst-1' };

const mockNotifications = {
  createOne: jest.fn().mockResolvedValue(undefined),
  createBulk: jest.fn().mockResolvedValue(undefined),
};

describe('AnnouncementsService', () => {
  let service: AnnouncementsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      course: { findUnique: jest.fn() },
      enrollment: { findUnique: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
      announcement: {
        findMany: jest.fn(),
        create: jest.fn(),
        findUnique: jest.fn(),
        delete: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnnouncementsService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsService, useValue: mockNotifications },
      ],
    }).compile();

    service = module.get<AnnouncementsService>(AnnouncementsService);
  });

  describe('findByCourse', () => {
    it('throws NotFoundException when course not found', async () => {
      prisma.course.findUnique.mockResolvedValue(null);
      await expect(service.findByCourse('x', 'u-1')).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when not enrolled or instructor', async () => {
      prisma.course.findUnique.mockResolvedValue({ ...mockCourse, instructorId: 'other' });
      prisma.enrollment.findUnique.mockResolvedValue(null);
      await expect(service.findByCourse('course-1', 'u-1')).rejects.toThrow(ForbiddenException);
    });

    it('returns announcements for enrolled student', async () => {
      prisma.course.findUnique.mockResolvedValue({ ...mockCourse, instructorId: 'other' });
      prisma.enrollment.findUnique.mockResolvedValue({ id: 'e-1' });
      prisma.announcement.findMany.mockResolvedValue([mockAnnouncement]);
      const result = await service.findByCourse('course-1', 'student-1');
      expect(result).toHaveLength(1);
    });

    it('allows instructor to view without enrollment', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);
      prisma.announcement.findMany.mockResolvedValue([mockAnnouncement]);
      const result = await service.findByCourse('course-1', 'inst-1');
      expect(prisma.enrollment.findUnique).not.toHaveBeenCalled();
      expect(result).toHaveLength(1);
    });
  });

  describe('create', () => {
    it('throws ForbiddenException for non-owner instructor', async () => {
      prisma.course.findUnique.mockResolvedValue({ ...mockCourse, instructorId: 'other' });
      await expect(
        service.create('course-1', 'inst-1', { title: 'Hi', body: 'Some body text here' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('creates announcement for course owner', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);
      prisma.announcement.create.mockResolvedValue(mockAnnouncement);
      const result = await service.create('course-1', 'inst-1', {
        title: 'Welcome!',
        body: 'Course has started.',
      });
      expect(result).toMatchObject({ title: 'Welcome!' });
    });
  });

  describe('remove', () => {
    it('throws NotFoundException when announcement missing', async () => {
      prisma.announcement.findUnique.mockResolvedValue(null);
      await expect(service.remove('ann-1', 'inst-1')).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException for wrong instructor', async () => {
      prisma.announcement.findUnique.mockResolvedValue({
        ...mockAnnouncement,
        instructorId: 'other',
      });
      await expect(service.remove('ann-1', 'inst-1')).rejects.toThrow(ForbiddenException);
    });

    it('deletes when authorized', async () => {
      prisma.announcement.findUnique.mockResolvedValue(mockAnnouncement);
      prisma.announcement.delete.mockResolvedValue(undefined);
      await expect(service.remove('ann-1', 'inst-1')).resolves.toBeUndefined();
      expect(prisma.announcement.delete).toHaveBeenCalledWith({ where: { id: 'ann-1' } });
    });
  });
});
