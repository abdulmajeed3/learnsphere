import { useQuery } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
  ResponsiveContainer,
} from 'recharts';
import { ChevronLeft, Users, TrendingUp, Award, Star } from 'lucide-react';
import { analyticsApi } from '@/api/analytics';
import { coursesApi } from '@/api/courses';
import { PageSpinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';

function StatCard({
  label,
  value,
  sub,
  icon,
  color = 'primary',
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  color?: 'primary' | 'green' | 'yellow' | 'blue';
}) {
  const colors = {
    primary: 'bg-primary-50 text-primary-600',
    green: 'bg-green-50 text-green-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    blue: 'bg-blue-50 text-blue-600',
  };
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-gray-500">{label}</span>
        <div className={`h-9 w-9 rounded-lg flex items-center justify-center ${colors[color]}`}>
          {icon}
        </div>
      </div>
      <p className="text-3xl font-bold text-gray-900">{value}</p>
      {sub && <p className="text-sm text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

function dateLabel(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function CourseAnalyticsPage() {
  const { courseId } = useParams<{ courseId: string }>();

  const { data: course } = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => coursesApi.get(courseId!),
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['course-analytics', courseId],
    queryFn: () => analyticsApi.getCourse(courseId!),
    enabled: !!courseId,
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data)
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <Alert message="Could not load analytics." />
      </div>
    );

  const trendData = data.enrollmentTrend.map((d) => ({
    ...d,
    label: dateLabel(d.date),
  }));

  const maxFunnel = Math.max(...data.lessonFunnel.map((l) => l.completions), 1);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6">
        <Link
          to="/instructor/courses"
          className="text-sm text-primary-600 hover:underline flex items-center gap-1 mb-3"
        >
          <ChevronLeft className="h-4 w-4" /> My Courses
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">
          {course?.title ?? 'Course'} — Analytics
        </h1>
        <p className="text-sm text-gray-500 mt-1">Student engagement and progress overview</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Total Enrollments"
          value={data.totalEnrollments}
          icon={<Users className="h-5 w-5" />}
          color="primary"
        />
        <StatCard
          label="Active Students"
          value={data.activeStudents}
          sub={`${data.totalEnrollments > 0 ? Math.round((data.activeStudents / data.totalEnrollments) * 100) : 0}% of enrolled`}
          icon={<TrendingUp className="h-5 w-5" />}
          color="blue"
        />
        <StatCard
          label="Completion Rate"
          value={`${data.completionRate}%`}
          sub={`${data.completedStudents} certificates issued`}
          icon={<Award className="h-5 w-5" />}
          color="green"
        />
        <StatCard
          label="Avg Quiz Score"
          value={data.avgQuizScore != null ? `${data.avgQuizScore}%` : '—'}
          sub={data.avgQuizScore != null ? 'across all attempts' : 'no quiz attempts yet'}
          icon={<Star className="h-5 w-5" />}
          color="yellow"
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        {/* Enrollment trend */}
        <div className="card p-5">
          <h2 className="font-semibold text-gray-900 mb-4">Enrollments — Last 30 Days</h2>
          {data.totalEnrollments === 0 ? (
            <p className="text-sm text-gray-400 text-center py-10">No enrollments yet</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={trendData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="enrollGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#9ca3af' }}
                  tickLine={false}
                  interval={4}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#9ca3af' }}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
                  labelStyle={{ color: '#374151' }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  name="Enrollments"
                  stroke="#6366f1"
                  strokeWidth={2}
                  fill="url(#enrollGrad)"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Quiz performance */}
        <div className="card p-5">
          <h2 className="font-semibold text-gray-900 mb-4">Quiz Performance</h2>
          {data.quizStats.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-10">No quizzes in this course</p>
          ) : data.quizStats.every((q) => q.attemptCount === 0) ? (
            <p className="text-sm text-gray-400 text-center py-10">No quiz attempts yet</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data.quizStats} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
                  dataKey="title"
                  tick={{ fontSize: 11, fill: '#9ca3af' }}
                  tickLine={false}
                  width={80}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#9ca3af' }}
                  tickLine={false}
                  unit="%"
                />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
                  formatter={(v: number) => [`${v}%`, 'Avg Score']}
                />
                <Bar dataKey="avgScore" name="Avg Score" radius={[4, 4, 0, 0]}>
                  {data.quizStats.map((_, i) => (
                    <Cell
                      key={i}
                      fill={
                        (data.quizStats[i].avgScore ?? 0) >= 70
                          ? '#22c55e'
                          : (data.quizStats[i].avgScore ?? 0) >= 50
                            ? '#f59e0b'
                            : '#ef4444'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Lesson completion funnel */}
      <div className="card p-5">
        <h2 className="font-semibold text-gray-900 mb-4">Lesson Completion Funnel</h2>
        {data.lessonFunnel.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-6">No lessons in this course</p>
        ) : (
          <div className="space-y-3">
            {data.lessonFunnel.map((lesson) => (
              <div key={lesson.lessonId} className="flex items-center gap-3">
                <span className="text-xs text-gray-400 w-5 shrink-0 text-right">
                  {lesson.order}
                </span>
                <span className="text-sm text-gray-700 w-48 truncate shrink-0" title={lesson.title}>
                  {lesson.title}
                </span>
                <div className="flex-1 bg-gray-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${maxFunnel > 0 ? Math.round((lesson.completions / maxFunnel) * 100) : 0}%`,
                      backgroundColor:
                        lesson.completionRate >= 70
                          ? '#22c55e'
                          : lesson.completionRate >= 40
                            ? '#f59e0b'
                            : '#6366f1',
                    }}
                  />
                </div>
                <span className="text-xs text-gray-500 w-20 text-right shrink-0">
                  {lesson.completions} / {data.totalEnrollments} ({lesson.completionRate}%)
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quiz details table */}
      {data.quizStats.length > 0 && (
        <div className="card p-5 mt-6">
          <h2 className="font-semibold text-gray-900 mb-4">Quiz Details</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 border-b border-gray-100">
                <th className="pb-2 font-medium">Quiz</th>
                <th className="pb-2 font-medium text-right">Attempts</th>
                <th className="pb-2 font-medium text-right">Avg Score</th>
                <th className="pb-2 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.quizStats.map((quiz) => (
                <tr key={quiz.quizId} className="border-b border-gray-50 last:border-0">
                  <td className="py-2.5 text-gray-700">{quiz.title}</td>
                  <td className="py-2.5 text-right text-gray-600">{quiz.attemptCount}</td>
                  <td className="py-2.5 text-right font-medium">
                    {quiz.avgScore != null ? `${quiz.avgScore}%` : '—'}
                  </td>
                  <td className="py-2.5 text-right">
                    {quiz.avgScore == null ? (
                      <span className="text-gray-400 text-xs">No data</span>
                    ) : quiz.avgScore >= 70 ? (
                      <span className="badge-green text-xs">Good</span>
                    ) : quiz.avgScore >= 50 ? (
                      <span className="badge-yellow text-xs">Fair</span>
                    ) : (
                      <span className="badge-red text-xs">Needs attention</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
