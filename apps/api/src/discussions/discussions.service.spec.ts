import { Test, TestingModule } from '@nestjs/testing';
import { DiscussionsService } from './discussions.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotFoundException, ForbiddenException } from '@nestjs/common';

const mockPrisma = {
  course: { findUnique: jest.fn() },
  enrollment: { findUnique: jest.fn() },
  discussionThread: {
    findMany: jest.fn(),
    count: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
    update: jest.fn(),
  },
  discussionReply: {
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
};

const mockNotifications = {
  createOne: jest.fn().mockResolvedValue(undefined),
  createBulk: jest.fn().mockResolvedValue(undefined),
};

describe('DiscussionsService', () => {
  let service: DiscussionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscussionsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: NotificationsService, useValue: mockNotifications },
      ],
    }).compile();
    service = module.get<DiscussionsService>(DiscussionsService);
    jest.clearAllMocks();
  });

  describe('listThreads', () => {
    it('throws NotFoundException when course not found', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(null);
      await expect(service.listThreads('u1', 'c1')).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when not enrolled or instructor', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({ id: 'c1', instructorId: 'other' });
      mockPrisma.enrollment.findUnique.mockResolvedValue(null);
      await expect(service.listThreads('u1', 'c1')).rejects.toThrow(ForbiddenException);
    });

    it('returns threads when enrolled', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({ id: 'c1', instructorId: 'other' });
      mockPrisma.enrollment.findUnique.mockResolvedValue({ id: 'e1' });
      mockPrisma.discussionThread.findMany.mockResolvedValue([]);
      mockPrisma.discussionThread.count.mockResolvedValue(0);
      const result = await service.listThreads('u1', 'c1');
      expect(result.data).toEqual([]);
    });
  });

  describe('createThread', () => {
    it('allows instructor to create thread without enrollment', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({ id: 'c1', instructorId: 'inst1' });
      const thread = { id: 't1', title: 'Q', body: 'Body' };
      mockPrisma.discussionThread.create.mockResolvedValue(thread);
      const result = await service.createThread('inst1', 'c1', { title: 'Q', body: 'Body' });
      expect(result).toEqual(thread);
    });
  });

  describe('markAnswer', () => {
    it('throws ForbiddenException for non-thread-author non-instructor', async () => {
      mockPrisma.discussionReply.findUnique.mockResolvedValue({
        id: 'r1',
        isAnswer: false,
        threadId: 't1',
        thread: { authorId: 'other', course: { instructorId: 'inst' } },
      });
      await expect(service.markAnswer('u1', 'r1')).rejects.toThrow(ForbiddenException);
    });
  });
});
