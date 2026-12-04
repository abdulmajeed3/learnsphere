import api from '@/lib/axios';

export interface CourseAnalytics {
  totalEnrollments: number;
  activeStudents: number;
  completedStudents: number;
  completionRate: number;
  avgQuizScore: number | null;
  enrollmentTrend: { date: string; count: number }[];
  lessonFunnel: {
    lessonId: string;
    title: string;
    order: number;
    completions: number;
    completionRate: number;
  }[];
  quizStats: {
    quizId: string;
    title: string;
    avgScore: number | null;
    attemptCount: number;
  }[];
}

export const analyticsApi = {
  getCourse: (courseId: string) =>
    api.get<CourseAnalytics>(`/courses/${courseId}/analytics`).then((r) => r.data),
};
