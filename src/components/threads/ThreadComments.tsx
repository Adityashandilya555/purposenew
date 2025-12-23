/**
 * Thread Comments Component
 * 
 * Displays comments within a thread and allows adding new comments.
 * Commenting is gated until user has engaged with the thread.
 */

import { useState, useEffect } from 'react';
import { User, Send, Trash2, MessageSquare, Clock, AlertTriangle } from 'lucide-react';
import { ThreadComment, getThreadComments, addThreadComment, deleteThreadComment, subscribeToThreadComments } from '../../lib/threadService';
import { deductContributorPointsWithPenalty } from '../../lib/threadAIService';
import { getUserColor, getAnonymousName } from '../../lib/stringsService';
import { formatDistanceToNow } from '../../lib/dateUtils';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';

interface ThreadCommentsProps {
    threadRoomId: string;
    isEngaged: boolean;
    onEngageRequired?: () => void;
    emptyStateMessage?: string;
    onPointsDeducted?: () => void; // Callback to refresh contributors after point deduction
}

export function ThreadComments({ threadRoomId, isEngaged, onEngageRequired, emptyStateMessage, onPointsDeducted }: ThreadCommentsProps) {
    const { user } = useAuth();
    const [comments, setComments] = useState<ThreadComment[]>([]);
    const [loading, setLoading] = useState(true);
    const [newComment, setNewComment] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

    useEffect(() => {
        loadComments();

        // Subscribe to real-time updates
        const unsubscribe = subscribeToThreadComments(
            threadRoomId,
            (newComment) => {
                setComments(prev => [...prev, newComment]);
            },
            (deletedId) => {
                setComments(prev => prev.filter(c => c.id !== deletedId));
            }
        );

        return () => unsubscribe();
    }, [threadRoomId]);

    const loadComments = async () => {
        try {
            setLoading(true);
            const data = await getThreadComments(threadRoomId);
            setComments(data);
        } catch (error) {
            console.error('Error loading comments:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!isEngaged) {
            onEngageRequired?.();
            return;
        }

        if (!newComment.trim()) return;

        setSubmitting(true);
        const result = await addThreadComment(threadRoomId, newComment.trim());

        if (result.success) {
            setNewComment('');
            toast.success('Comment added!');
        } else {
            toast.error(result.error || 'Failed to add comment');
        }

        setSubmitting(false);
    };

    const handleDelete = async (comment: ThreadComment) => {
        if (!user) return;

        setDeletingCommentId(comment.id);
        setShowDeleteConfirm(null);

        // Determine contribution type based on whether comment was responding to insight
        const contributionType = comment.insight_prompt_index !== null
            ? 'insight_response'
            : 'discussion';

        // Deduct points with penalty first
        const penaltyResult = await deductContributorPointsWithPenalty(
            user.id,
            threadRoomId,
            contributionType,
            comment.id
        );

        // Then delete the comment
        const result = await deleteThreadComment(comment.id);

        setDeletingCommentId(null);

        if (result.success) {
            setComments(prev => prev.filter(c => c.id !== comment.id));
            if (penaltyResult.success && penaltyResult.deducted > 0) {
                toast.success(`Comment deleted. ${penaltyResult.deducted.toFixed(2)} points deducted (incl. 25% penalty)`);
                onPointsDeducted?.();
            } else {
                toast.success('Comment deleted');
            }
        } else {
            toast.error(result.error || 'Failed to delete comment');
        }
    };

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center gap-2 text-gray-400">
                <MessageSquare className="w-5 h-5" />
                <span className="font-medium">Discussion ({comments.length})</span>
            </div>

            {/* Comments List */}
            {loading ? (
                <div className="text-center py-4 text-gray-500">Loading comments...</div>
            ) : comments.length === 0 ? (
                <div className="text-center py-6 text-gray-400">
                    <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-40" />
                    <p className="text-sm italic">{emptyStateMessage || "No comments yet. Be the first to share your perspective!"}</p>
                </div>
            ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
                    {comments.map((comment) => {
                        const userColor = getUserColor(comment.user_id);
                        const authorName = getAnonymousName(comment.user_id);
                        const isOwner = user?.id === comment.user_id;

                        return (
                            <div
                                key={comment.id}
                                className="flex gap-3 p-3 bg-zinc-900/50 rounded-lg border border-zinc-800/50 hover:border-zinc-700/50 transition-colors"
                            >
                                <div
                                    className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                                    style={{ backgroundColor: userColor }}
                                >
                                    <User className="w-4 h-4 text-white" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="text-gray-200 text-sm font-medium">{authorName}</span>
                                            <span className="text-gray-500 text-xs">
                                                {formatDistanceToNow(comment.created_at)}
                                            </span>
                                        </div>
                                        {isOwner && (
                                            showDeleteConfirm === comment.id ? (
                                                <div className="flex items-center gap-2 text-xs">
                                                    <span className="text-amber-400 flex items-center gap-1">
                                                        <AlertTriangle className="w-3 h-3" />
                                                        25% penalty
                                                    </span>
                                                    <button
                                                        onClick={() => handleDelete(comment)}
                                                        disabled={deletingCommentId === comment.id}
                                                        className="px-2 py-0.5 bg-red-500/20 text-red-400 rounded hover:bg-red-500/30 transition-colors"
                                                    >
                                                        {deletingCommentId === comment.id ? 'Deleting...' : 'Confirm'}
                                                    </button>
                                                    <button
                                                        onClick={() => setShowDeleteConfirm(null)}
                                                        className="px-2 py-0.5 bg-zinc-700 text-gray-300 rounded hover:bg-zinc-600 transition-colors"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => setShowDeleteConfirm(comment.id)}
                                                    className="p-1 rounded hover:bg-red-500/20 text-gray-500 hover:text-red-400 transition-colors"
                                                    title="Delete comment (points penalty applies)"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            )
                                        )}
                                    </div>
                                    <p className="text-gray-300 text-sm mt-1 whitespace-pre-wrap">
                                        {comment.content}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Add Comment Form with Glow Effect */}
            <form onSubmit={handleSubmit} className="relative group">
                <div className={`relative ${!isEngaged ? 'opacity-60' : ''}`}>
                    <textarea
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder="Share your perspective..."
                        className="w-full p-3 pr-12 bg-zinc-900/50 border border-zinc-700 rounded-xl text-gray-200 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-transparent resize-none transition-shadow duration-300 focus:shadow-[0_0_20px_rgba(6,182,212,0.15)]"
                        rows={2}
                        disabled={submitting}
                    />
                    <button
                        type="submit"
                        disabled={!newComment.trim() || submitting}
                        className="absolute right-3 bottom-3 p-2 rounded-lg bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-cyan-500/20"
                    >
                        <Send className="w-4 h-4" />
                    </button>
                </div>
            </form>
        </div>
    );
}
