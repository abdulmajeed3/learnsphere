import { Test, TestingModule } from '@nestjs/testing';
import { AiService } from './ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException, ForbiddenException, ServiceUnavailableException } from '@nestjs/common';

const mockPrisma = {
  lesson: { findUnique: jest.fn() },
  enrollment: { findUnique: jest.fn() },
};

describe('AiService', () => {
  let service: AiService;

  beforeEach(async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const module: TestingModule = await Test.createTestingModule({
      providers: [AiService, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();

    service = module.get<AiService>(AiService);
    jest.clearAllMocks();
  });

  it('throws ServiceUnavailableException when API key not set', async () => {
    await expect(service.chat('s1', 'l1', { message: 'hello' })).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('throws NotFoundException when lesson not found', async () => {
    (service as any).client = {};
    mockPrisma.lesson.findUnique.mockResolvedValue(null);
    await expect(service.chat('s1', 'l1', { message: 'hello' })).rejects.toThrow(NotFoundException);
  });

  it('throws ForbiddenException when not enrolled', async () => {
    (service as any).client = {};
    mockPrisma.lesson.findUnique.mockResolvedValue({
      id: 'l1',
      title: 'Lesson 1',
      content: 'content',
      course: { id: 'c1', title: 'Course 1' },
    });
    mockPrisma.enrollment.findUnique.mockResolvedValue(null);
    await expect(service.chat('s1', 'l1', { message: 'hello' })).rejects.toThrow(
      ForbiddenException,
    );
  });
});
