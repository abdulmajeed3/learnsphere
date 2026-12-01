import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Pin,
  PinOff,
  CheckCircle,
  Trash2,
  MessageCircle,
  CheckCheck,
} from 'lucide-react';
import { discussionsApi } from '@/api/discussions';
import { coursesApi } from '@/api/courses';
import { PageSpinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { useAuthStore } from '@/stores/authStore';

function Avatar({ name, role }: { name?: string; role?: string }) {
  return (
    <div
      className={`h-9 w-9 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 ${
        role === 'INSTRUCTOR' ? 'bg-purple-100 text-purple-700' : 'bg-primary-100 text-primary-700'
      }`}
    >
      {name?.charAt(0).toUpperCase() ?? '?'}
    </div>
  );
}

export function DiscussionThreadPage() {
  const { courseId, threadId } = useParams<{ courseId: string; threadId: string }>();
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [replyBody, setReplyBody] = useState('');

  const { data: course } = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => coursesApi.get(courseId!),
  });

  const {
    data: thread,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['discussion-thread', threadId],
    queryFn: () => discussionsApi.getThread(threadId!),
    enabled: !!threadId,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['discussion-thread', threadId] });

  const postReply = useMutation({
    mutationFn: () => discussionsApi.createReply(threadId!, replyBody.trim()),
    onSuccess: () => {
      invalidate();
      setReplyBody('');
    },
  });

  const deleteThread = useMutation({
    mutationFn: () => discussionsApi.deleteThread(threadId!),
    onSuccess: () => navigate(`/courses/${courseId}/discussion`),
  });

  const deleteReply = useMutation({
    mutationFn: (replyId: string) => discussionsApi.deleteReply(replyId),
    onSuccess: invalidate,
  });

  const togglePin = useMutation({
    mutationFn: () =>
      thread?.isPinned
        ? discussionsApi.unpinThread(threadId!)
        : discussionsApi.pinThread(threadId!),
    onSuccess: invalidate,
  });

  const markAnswer = useMutation({
    mutationFn: (replyId: string) => discussionsApi.markAnswer(replyId),
    onSuccess: invalidate,
  });

  if (isLoading) return <PageSpinner />;
  if (error || !thread)
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <Alert message="Thread not found." />
      </div>
    );

  const isInstructor = user?.role === 'INSTRUCTOR' && user.id === course?.instructorId;
  const isThreadAuthor = user?.id === thread.authorId;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="mb-5 flex items-center gap-2 text-sm">
        <Link
          to={`/courses/${courseId}/discussion`}
          className="text-primary-600 hover:underline flex items-center gap-1"
        >
          <ChevronLeft className="h-4 w-4" /> Discussion
        </Link>
      </div>

      {/* Thread */}
      <div className="card p-6 mb-6">
        <div className="flex items-start gap-4">
          <Avatar name={thread.author?.name} role={thread.author?.role} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-semibold text-gray-900">{thread.author?.name}</span>
              {thread.author?.role === 'INSTRUCTOR' && (
                <span className="text-xs text-purple-600 bg-purple-50 rounded-full px-2 py-0.5">
                  Instructor
                </span>
              )}
              {thread.isPinned && (
                <span className="text-xs text-primary-600 bg-primary-50 rounded-full px-2 py-0.5 flex items-center gap-1">
                  <Pin className="h-3 w-3" /> Pinned
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400 mb-3">
              {new Date(thread.createdAt).toLocaleString()}
            </p>
            <h1 className="text-xl font-bold text-gray-900 mb-3">{thread.title}</h1>
            <p className="text-gray-700 whitespace-pre-wrap">{thread.body}</p>
          </div>
        </div>

        {/* Thread actions */}
        <div className="mt-4 pt-4 border-t border-gray-100 flex gap-2 justify-end">
          {isInstructor && (
            <button
              onClick={() => togglePin.mutate()}
              disabled={togglePin.isPending}
              className="btn-ghost text-xs gap-1"
            >
              {thread.isPinned ? (
                <>
                  <PinOff className="h-3.5 w-3.5" /> Unpin
                </>
              ) : (
                <>
                  <Pin className="h-3.5 w-3.5" /> Pin
                </>
              )}
            </button>
          )}
          {(isThreadAuthor || isInstructor) && (
            <button
              onClick={() => {
                if (confirm('Delete this thread and all its replies?')) deleteThread.mutate();
              }}
              disabled={deleteThread.isPending}
              className="btn-ghost text-xs text-red-500 hover:bg-red-50 gap-1"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Thread
            </button>
          )}
        </div>
      </div>

      {/* Replies */}
      <div className="mb-6">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-2">
          <MessageCircle className="h-4 w-4" />
          {thread.replies?.length ?? 0} Replies
        </h2>

        {thread.replies?.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-6">
            No replies yet. Be the first to respond!
          </p>
        )}

        <div className="space-y-4">
          {thread.replies?.map((reply) => (
            <div
              key={reply.id}
              className={`card p-5 ${reply.isAnswer ? 'border-l-4 border-l-green-500' : ''}`}
            >
              <div className="flex items-start gap-3">
                <Avatar name={reply.author?.name} role={reply.author?.role} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-gray-900 text-sm">
                      {reply.author?.name}
                    </span>
                    {reply.author?.role === 'INSTRUCTOR' && (
                      <span className="text-xs text-purple-600 bg-purple-50 rounded-full px-2 py-0.5">
                        Instructor
                      </span>
                    )}
                    {reply.isAnswer && (
                      <span className="text-xs text-green-700 bg-green-50 rounded-full px-2 py-0.5 flex items-center gap-1">
                        <CheckCheck className="h-3 w-3" /> Accepted Answer
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mb-2">
                    {new Date(reply.createdAt).toLocaleString()}
                  </p>
                  <p className="text-gray-700 text-sm whitespace-pre-wrap">{reply.body}</p>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-gray-50 flex gap-2 justify-end">
                {(isThreadAuthor || isInstructor) && (
                  <button
                    onClick={() => markAnswer.mutate(reply.id)}
                    disabled={markAnswer.isPending}
                    className={`btn-ghost text-xs gap-1 ${
                      reply.isAnswer ? 'text-green-600 hover:bg-green-50' : ''
                    }`}
                  >
                    <CheckCircle className="h-3.5 w-3.5" />
                    {reply.isAnswer ? 'Unmark Answer' : 'Mark as Answer'}
                  </button>
                )}
                {(user?.id === reply.authorId || isInstructor) && (
                  <button
                    onClick={() => deleteReply.mutate(reply.id)}
                    disabled={deleteReply.isPending}
                    className="btn-ghost text-xs text-red-500 hover:bg-red-50 gap-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Reply form */}
      <div className="card p-5">
        <h2 className="font-semibold text-gray-900 mb-3">Post a Reply</h2>
        <textarea
          value={replyBody}
          onChange={(e) => setReplyBody(e.target.value)}
          placeholder="Write your reply..."
          rows={4}
          className="input resize-none mb-3"
          maxLength={5000}
        />
        <button
          onClick={() => postReply.mutate()}
          disabled={postReply.isPending || !replyBody.trim()}
          className="btn-primary text-sm"
        >
          {postReply.isPending ? 'Posting...' : 'Post Reply'}
        </button>
        {postReply.isError && (
          <Alert
            message={(postReply.error as any)?.response?.data?.message ?? 'Failed to post reply'}
            className="mt-3"
          />
        )}
      </div>
    </div>
  );
}
