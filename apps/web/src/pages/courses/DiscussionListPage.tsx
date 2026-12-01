import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import { MessageCircle, Pin, ChevronRight, Plus, X } from 'lucide-react';
import { discussionsApi } from '@/api/discussions';
import { coursesApi } from '@/api/courses';
import { PageSpinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { useAuthStore } from '@/stores/authStore';

export function DiscussionListPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const { data: course } = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => coursesApi.get(courseId!),
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['discussions', courseId],
    queryFn: () => discussionsApi.listThreads(courseId!),
    enabled: !!courseId,
  });

  const createThread = useMutation({
    mutationFn: () =>
      discussionsApi.createThread(courseId!, { title: title.trim(), body: body.trim() }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['discussions', courseId] });
      setTitle('');
      setBody('');
      setShowForm(false);
    },
  });

  if (isLoading) return <PageSpinner />;

  const threads = data?.data ?? [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center gap-3">
        <Link to={`/courses/${courseId}`} className="text-sm text-primary-600 hover:underline">
          {course?.title ?? 'Course'}
        </Link>
        <ChevronRight className="h-4 w-4 text-gray-400" />
        <div className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-primary-600" />
          <h1 className="text-xl font-bold text-gray-900">Discussion Forum</h1>
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-gray-500">{data?.meta.total ?? 0} threads</p>
        <button onClick={() => setShowForm((v) => !v)} className="btn-primary text-sm gap-1.5">
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? 'Cancel' : 'New Thread'}
        </button>
      </div>

      {showForm && (
        <div className="card p-5 mb-6">
          <h2 className="font-semibold text-gray-900 mb-3">Start a new thread</h2>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Thread title (e.g. 'Help with lesson 3')"
            className="input mb-3"
            maxLength={200}
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Describe your question or topic in detail..."
            rows={4}
            className="input resize-none mb-3"
            maxLength={5000}
          />
          <button
            onClick={() => createThread.mutate()}
            disabled={createThread.isPending || !title.trim() || !body.trim()}
            className="btn-primary text-sm"
          >
            {createThread.isPending ? 'Posting...' : 'Post Thread'}
          </button>
          {createThread.isError && (
            <Alert
              message={(createThread.error as any)?.response?.data?.message ?? 'Failed to post'}
              className="mt-3"
            />
          )}
        </div>
      )}

      {error && <Alert message="Could not load discussions." />}

      {threads.length === 0 ? (
        <div className="card p-10 text-center text-gray-500">
          <MessageCircle className="h-10 w-10 mx-auto mb-3 text-gray-300" />
          <p className="font-medium">No threads yet</p>
          <p className="text-sm mt-1">Be the first to start a discussion!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {threads.map((thread) => (
            <Link
              key={thread.id}
              to={`/courses/${courseId}/discussion/${thread.id}`}
              className="card p-4 flex items-start gap-4 hover:shadow-md transition-shadow group"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  {thread.isPinned && (
                    <span className="inline-flex items-center gap-1 text-xs text-primary-600 bg-primary-50 rounded-full px-2 py-0.5">
                      <Pin className="h-3 w-3" /> Pinned
                    </span>
                  )}
                  {thread.author?.role === 'INSTRUCTOR' && (
                    <span className="text-xs text-purple-600 bg-purple-50 rounded-full px-2 py-0.5">
                      Instructor
                    </span>
                  )}
                </div>
                <h3 className="font-semibold text-gray-900 group-hover:text-primary-700 truncate">
                  {thread.title}
                </h3>
                <p className="text-sm text-gray-500 line-clamp-1 mt-0.5">{thread.body}</p>
                <div className="mt-2 flex items-center gap-3 text-xs text-gray-400">
                  <span>by {thread.author?.name}</span>
                  <span>·</span>
                  <span>{new Date(thread.createdAt).toLocaleDateString()}</span>
                  <span>·</span>
                  <span className="flex items-center gap-1">
                    <MessageCircle className="h-3 w-3" />
                    {thread._count?.replies ?? 0} replies
                  </span>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-gray-300 group-hover:text-primary-500 shrink-0 mt-1" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
