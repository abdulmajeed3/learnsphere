import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { CourseQueryDto } from './dto/course-query.dto';
import { CourseStatus } from '@prisma/client';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class CoursesService {
  constructor(private prisma: PrismaService) {}

  async findAll(query: CourseQueryDto) {
    const { search, categoryId, difficulty, page = 1, limit = 12 } = query;
    const skip = (page - 1) * limit;

    const where: any = { status: CourseStatus.PUBLISHED };
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (categoryId) where.categoryId = categoryId;
    if (difficulty) where.difficulty = difficulty;

    const [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        skip,
        take: limit,
        include: {
          instructor: { select: { id: true, name: true, avatarUrl: true } },
          category: { select: { id: true, name: true, slug: true } },
          _count: { select: { lessons: true, enrollments: true } },
          reviews: { select: { rating: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.course.count({ where }),
    ]);

    const data = courses.map((c) => {
      const { reviews, ...rest } = c;
      const averageRating =
        reviews.length > 0
          ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
          : null;
      return { ...rest, averageRating, reviewCount: reviews.length };
    });

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string, userId?: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
      include: {
        instructor: { select: { id: true, name: true, bio: true, avatarUrl: true } },
        category: true,
        lessons: {
          orderBy: { order: 'asc' },
          select: { id: true, title: true, type: true, order: true, duration: true },
        },
        quizzes: { select: { id: true, title: true } },
        _count: { select: { enrollments: true } },
        reviews: { select: { rating: true } },
      },
    });
    if (!course) throw new NotFoundException('Course not found');
    if (course.status === CourseStatus.DRAFT && course.instructorId !== userId) {
      throw new NotFoundException('Course not found');
    }
    const { reviews, ...rest } = course;
    const averageRating =
      reviews.length > 0
        ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
        : null;
    return { ...rest, averageRating, reviewCount: reviews.length };
  }

  async findBySlug(slug: string, userId?: string) {
    const course = await this.prisma.course.findUnique({
      where: { slug },
      include: {
        instructor: { select: { id: true, name: true, bio: true, avatarUrl: true } },
        category: true,
        lessons: {
          orderBy: { order: 'asc' },
          select: { id: true, title: true, type: true, order: true, duration: true },
        },
        quizzes: { select: { id: true, title: true } },
        _count: { select: { enrollments: true } },
        reviews: { select: { rating: true } },
      },
    });
    if (!course) throw new NotFoundException('Course not found');
    if (course.status === CourseStatus.DRAFT && course.instructorId !== userId) {
      throw new NotFoundException('Course not found');
    }
    const { reviews, ...rest } = course;
    const averageRating =
      reviews.length > 0
        ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
        : null;
    return { ...rest, averageRating, reviewCount: reviews.length };
  }

  async create(instructorId: string, dto: CreateCourseDto) {
    const slug = this.generateSlug(dto.title);
    const exists = await this.prisma.course.findUnique({ where: { slug } });
    if (exists) throw new ConflictException('A course with this title already exists');

    return this.prisma.course.create({
      data: {
        ...dto,
        slug,
        instructorId,
        objectives: dto.objectives ?? [],
      },
      include: {
        instructor: { select: { id: true, name: true } },
        category: true,
      },
    });
  }

  async update(id: string, instructorId: string, dto: UpdateCourseDto) {
    const course = await this.prisma.course.findUnique({ where: { id } });
    if (!course) throw new NotFoundException('Course not found');
    if (course.instructorId !== instructorId) throw new ForbiddenException('Access denied');

    const updateData: any = { ...dto };
    if (dto.title && dto.title !== course.title) {
      updateData.slug = this.generateSlug(dto.title);
    }

    return this.prisma.course.update({
      where: { id },
      data: updateData,
      include: {
        instructor: { select: { id: true, name: true } },
        category: true,
      },
    });
  }

  async remove(id: string, instructorId: string) {
    const course = await this.prisma.course.findUnique({ where: { id } });
    if (!course) throw new NotFoundException('Course not found');
    if (course.instructorId !== instructorId) throw new ForbiddenException('Access denied');
    await this.prisma.course.delete({ where: { id } });
    return { message: 'Course deleted' };
  }

  async publish(id: string, instructorId: string) {
    const course = await this.prisma.course.findUnique({ where: { id } });
    if (!course) throw new NotFoundException('Course not found');
    if (course.instructorId !== instructorId) throw new ForbiddenException('Access denied');
    return this.prisma.course.update({
      where: { id },
      data: { status: CourseStatus.PUBLISHED },
    });
  }

  async unpublish(id: string, instructorId: string) {
    const course = await this.prisma.course.findUnique({ where: { id } });
    if (!course) throw new NotFoundException('Course not found');
    if (course.instructorId !== instructorId) throw new ForbiddenException('Access denied');
    return this.prisma.course.update({
      where: { id },
      data: { status: CourseStatus.DRAFT },
    });
  }

  async findByInstructor(instructorId: string) {
    return this.prisma.course.findMany({
      where: { instructorId },
      include: {
        category: { select: { id: true, name: true } },
        _count: { select: { lessons: true, enrollments: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getAnalytics(courseId: string, instructorId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        lessons: { orderBy: { order: 'asc' }, select: { id: true, title: true, order: true } },
        quizzes: { select: { id: true, title: true } },
      },
    });
    if (!course) throw new NotFoundException('Course not found');
    if (course.instructorId !== instructorId)
      throw new ForbiddenException('Not the course instructor');

    const thirtyDaysAgo = new Date(Date.now() - THIRTY_DAYS_MS);

    const [totalEnrollments, activeStudents, completedStudents, allEnrollments, quizAttempts] =
      await Promise.all([
        this.prisma.enrollment.count({ where: { courseId } }),
        this.prisma.enrollment.count({ where: { courseId, progress: { some: {} } } }),
        this.prisma.certificate.count({ where: { courseId } }),
        this.prisma.enrollment.findMany({
          where: { courseId, enrolledAt: { gte: thirtyDaysAgo } },
          select: { enrolledAt: true },
        }),
        this.prisma.quizAttempt.findMany({
          where: { quiz: { courseId } },
          select: { quizId: true, score: true, totalPoints: true },
        }),
      ]);

    // Enrollment trend: last 30 days grouped by date
    const trendMap = new Map<string, number>();
    for (let i = 0; i < 30; i++) {
      const d = new Date(Date.now() - (29 - i) * 24 * 60 * 60 * 1000);
      trendMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const e of allEnrollments) {
      const key = e.enrolledAt.toISOString().slice(0, 10);
      if (trendMap.has(key)) trendMap.set(key, (trendMap.get(key) ?? 0) + 1);
    }
    const enrollmentTrend = Array.from(trendMap.entries()).map(([date, count]) => ({
      date,
      count,
    }));

    // Lesson funnel: completion count per lesson
    const lessonProgressCounts = await Promise.all(
      course.lessons.map((lesson) =>
        this.prisma.lessonProgress
          .count({ where: { lessonId: lesson.id } })
          .then((completions) => ({
            lessonId: lesson.id,
            title: lesson.title,
            order: lesson.order,
            completions,
            completionRate:
              totalEnrollments > 0 ? Math.round((completions / totalEnrollments) * 100) : 0,
          })),
      ),
    );

    // Quiz stats grouped by quiz
    const quizMap = new Map<string, { score: number; totalPoints: number }[]>();
    for (const a of quizAttempts) {
      if (!quizMap.has(a.quizId)) quizMap.set(a.quizId, []);
      quizMap.get(a.quizId)!.push({ score: a.score, totalPoints: a.totalPoints });
    }
    const quizStats = course.quizzes.map((quiz) => {
      const attempts = quizMap.get(quiz.id) ?? [];
      const avgScore =
        attempts.length > 0
          ? Math.round(
              attempts.reduce(
                (sum, a) => sum + (a.totalPoints > 0 ? (a.score / a.totalPoints) * 100 : 0),
                0,
              ) / attempts.length,
            )
          : null;
      return { quizId: quiz.id, title: quiz.title, avgScore, attemptCount: attempts.length };
    });

    const overallAvgScore =
      quizAttempts.length > 0
        ? Math.round(
            quizAttempts.reduce(
              (sum, a) => sum + (a.totalPoints > 0 ? (a.score / a.totalPoints) * 100 : 0),
              0,
            ) / quizAttempts.length,
          )
        : null;

    return {
      totalEnrollments,
      activeStudents,
      completedStudents,
      completionRate:
        totalEnrollments > 0 ? Math.round((completedStudents / totalEnrollments) * 100) : 0,
      avgQuizScore: overallAvgScore,
      enrollmentTrend,
      lessonFunnel: lessonProgressCounts,
      quizStats,
    };
  }

  private generateSlug(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
}
