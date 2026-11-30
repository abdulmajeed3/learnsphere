import { Injectable, NotFoundException, ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { PrismaService } from '../prisma/prisma.service';
import { ChatMessageDto } from './dto/chat-message.dto';

@Injectable()
export class AiService {
  private client: Anthropic | null = null;

  constructor(private prisma: PrismaService) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (apiKey) {
      this.client = new Anthropic({ apiKey });
    }
  }

  async chat(studentId: string, lessonId: string, dto: ChatMessageDto) {
    if (!this.client) {
      throw new ServiceUnavailableException('AI assistant is not configured');
    }

    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { course: { select: { id: true, title: true } } },
    });
    if (!lesson) throw new NotFoundException('Lesson not found');

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId, courseId: lesson.course.id } },
    });
    if (!enrollment) throw new ForbiddenException('Must be enrolled to use the AI assistant');

    const systemPrompt = [
      `You are a helpful study assistant for the course "${lesson.course.title}".`,
      `The student is currently on lesson: "${lesson.title}".`,
      lesson.content
        ? `\nLesson content:\n${lesson.content.slice(0, 8000)}`
        : '',
      '\nAnswer the student\'s questions clearly and concisely, referencing the lesson material when relevant.',
      'If the question is unrelated to the lesson or course, gently redirect them.',
    ].join('');

    const history = dto.history ?? [];
    const messages: Anthropic.MessageParam[] = [
      ...history.map((h) => ({ role: h.role, content: h.content })),
      { role: 'user', content: dto.message },
    ];

    const response = await this.client.messages.create({
      model: 'claude-haiku-5-5',
      max_tokens: 1024,
      system: systemPrompt,
      messages,
    });

    const textBlock = response.content.find((b): b is Anthropic.TextBlock => b.type === 'text');
    return {
      reply: textBlock?.text ?? '',
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    };
  }
}
