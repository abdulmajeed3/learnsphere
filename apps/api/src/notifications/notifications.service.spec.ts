import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { NotificationsService } from './notifications.service';
import { PrismaService } from '../prisma/prisma.service';

const mockNotif = {
  id: 'n-1',
  type: NotificationType.ANNOUNCEMENT,
  title: 'Hello',
  body: 'Body',
  isRead: false,
  userId: 'u-1',
  courseId: 'c-1',
  threadId: null,
  createdAt: new Date(),
};

describe('NotificationsService', () => {
  let service: NotificationsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      notification: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        createMany: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [NotificationsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  describe('getUnreadCount', () => {
    it('returns count of unread notifications', async () => {
      prisma.notification.count.mockResolvedValue(3);
      const result = await service.getUnreadCount('u-1');
      expect(result).toEqual({ count: 3 });
    });
  });

  describe('markRead', () => {
    it('throws NotFoundException when not found', async () => {
      prisma.notification.findUnique.mockResolvedValue(null);
      await expect(service.markRead('u-1', 'n-1')).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when wrong user', async () => {
      prisma.notification.findUnique.mockResolvedValue({ ...mockNotif, userId: 'other' });
      await expect(service.markRead('u-1', 'n-1')).rejects.toThrow(ForbiddenException);
    });

    it('marks notification as read', async () => {
      prisma.notification.findUnique.mockResolvedValue(mockNotif);
      prisma.notification.update.mockResolvedValue({ ...mockNotif, isRead: true });
      const result = await service.markRead('u-1', 'n-1');
      expect(result.isRead).toBe(true);
    });
  });

  describe('markAllRead', () => {
    it('calls updateMany for the user', async () => {
      prisma.notification.updateMany.mockResolvedValue({ count: 2 });
      await service.markAllRead('u-1');
      expect(prisma.notification.updateMany).toHaveBeenCalledWith({
        where: { userId: 'u-1', isRead: false },
        data: { isRead: true },
      });
    });
  });

  describe('createBulk', () => {
    it('skips createMany when userIds is empty', async () => {
      await service.createBulk([], { type: NotificationType.ANNOUNCEMENT, title: 'T', body: 'B' });
      expect(prisma.notification.createMany).not.toHaveBeenCalled();
    });

    it('calls createMany with all userIds', async () => {
      prisma.notification.createMany.mockResolvedValue({ count: 2 });
      await service.createBulk(['u-1', 'u-2'], {
        type: NotificationType.ANNOUNCEMENT,
        title: 'Hi',
        body: 'Body',
        courseId: 'c-1',
      });
      expect(prisma.notification.createMany).toHaveBeenCalledWith({
        data: [
          {
            userId: 'u-1',
            type: NotificationType.ANNOUNCEMENT,
            title: 'Hi',
            body: 'Body',
            courseId: 'c-1',
          },
          {
            userId: 'u-2',
            type: NotificationType.ANNOUNCEMENT,
            title: 'Hi',
            body: 'Body',
            courseId: 'c-1',
          },
        ],
      });
    });
  });
});
