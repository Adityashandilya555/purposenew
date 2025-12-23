import { useState } from 'react';
import { Heart, MessageCircle, Share2, Bookmark, Trash2, CheckCircle2 } from 'lucide-react';
import { WallPost as WallPostType, WallComment, useWallPosts } from '../../hooks/useWallPosts';
import { formatDistanceToNow } from '../../lib/dateUtils';
import { Button } from '../ui/button';
import { Loader2, Send } from 'lucide-react';
import { logger } from '../../lib/logger';

interface WallPostProps {
    post: WallPostType;
    currentUserId: string;
    onDeleted?: () => void;
}

export function WallPost({ post, currentUserId, onDeleted }: WallPostProps) {
    const [showComments, setShowComments] = useState(false);
    const [comments, setComments] = useState<WallComment[]>([]);
    const [commentText, setCommentText] = useState('');
    const [loadingComments, setLoadingComments] = useState(false);
    const [likesCount, setLikesCount] = useState(post.likes_count);
    const [commentsCount, setCommentsCount] = useState(post.comments_count);
    const [hasLiked, setHasLiked] = useState(post.user_has_liked);
    const [isLiking, setIsLiking] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isSubmittingComment, setIsSubmittingComment] = useState(false);

    const { deletePost, likePost, unlikePost, fetchComments, createComment, deleteComment, votePoll } = useWallPosts();

    // Debug: Log user_id comparison
    logger.debug('WallPost Debug:', {
        postId: post.id,
        postUserId: post.user_id,
        currentUserId: currentUserId,
        isMatch: post.user_id === currentUserId,
        profileFullName: post.profiles?.full_name
    });

    // Check if current user owns this post
    const isOwnPost = post.user_id === currentUserId;

    // Get author initials
    const authorInitials = post.profiles?.full_name
        ?.split(' ')
        .map(n => n[0])
        .join('')
        .toUpperCase() || 'U';

    // Handle delete
    const handleDelete = async (e: React.MouseEvent) => {
        logger.debug('handleDelete called! postId:', post.id);
        e.preventDefault();
        e.stopPropagation();

        // Temporarily removed confirm dialog for debugging
        // if (!window.confirm('Are you sure you want to delete this post?')) return;

        setIsDeleting(true);
        logger.debug('Calling deletePost...');
        const success = await deletePost(post.id);
        logger.debug('deletePost result:', success);
        setIsDeleting(false);

        if (success) {
            logger.debug('Delete successful, calling onDeleted');
            onDeleted?.();
        }
    };

    // Handle like toggle
    const handleLikeToggle = async () => {
        if (isLiking) return;

        setIsLiking(true);
        const success = hasLiked
            ? await unlikePost(post.id, currentUserId)
            : await likePost(post.id, currentUserId);

        if (success) {
            setHasLiked(!hasLiked);
            setLikesCount(prev => hasLiked ? prev - 1 : prev + 1);
        }
        setIsLiking(false);
    };

    // Handle comment toggle
    const handleToggleComments = async () => {
        if (!showComments && comments.length === 0) {
            setLoadingComments(true);
            const fetchedComments = await fetchComments(post.id);
            setComments(fetchedComments);
            setLoadingComments(false);
        }
        setShowComments(!showComments);
    };

    // Handle submit comment
    const handleSubmitComment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!commentText.trim()) return;

        setIsSubmittingComment(true);
        const newComment = await createComment(post.id, currentUserId, commentText);
        setIsSubmittingComment(false);

        if (newComment) {
            setComments(prev => [...prev, newComment]);
            setCommentsCount(prev => prev + 1);
            setCommentText('');
        }
    };

    // Handle delete comment
    const handleDeleteComment = async (commentId: string) => {
        if (!window.confirm('Delete this comment?')) return;

        const success = await deleteComment(commentId);
        if (success) {
            setComments(prev => prev.filter(c => c.id !== commentId));
            setCommentsCount(prev => prev - 1);
        }
    };

    // Render content with @mentions and #hashtags highlighted
    const renderContent = (text: string) => {
        const parts = text.split(/(@\w+|#\w+)/g);
        return parts.map((part, i) => {
            if (part.startsWith('@') || part.startsWith('#')) {
                return <span key={i} className="text-cyan-400 font-medium">{part}</span>;
            }
            return <span key={i}>{part}</span>;
        });
    };

    // Calculate poll percentages
    const totalVotes = post.votes?.length || 0;
    const getVotePercentage = (optionId: string) => {
        if (totalVotes === 0) return 0;
        const optionVotes = post.votes?.filter((v: any) => v.option_id === optionId).length || 0;
        return Math.round((optionVotes / totalVotes) * 100);
    };

    const handleVote = async (optionId: string) => {
        if (post.user_vote) return; // Already voted
        await votePoll(post.id, currentUserId, optionId);
        // Optimistic update could be handled here or refetch logic in parent
        // For now relying on subscription or parent refresh which happens in feed
        onDeleted?.(); // Hack to trigger refresh
    };

    return (
        <div className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-xl p-6 border border-gray-800/50 hover:border-gray-700/50 transition-colors">
            {/* Post Header */}
            <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 rounded-xl bg-cyan-400 flex items-center justify-center text-gray-900 flex-shrink-0 font-bold">
                    {authorInitials}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                        <div>
                            <h4 className="text-gray-100 font-medium">
                                {post.profiles?.full_name || 'Unknown User'}
                            </h4>
                            <p className="text-gray-500 text-sm">
                                {formatDistanceToNow(post.created_at)} • Visible to connections
                            </p>
                        </div>
                        {/* Delete button - only show for own posts */}
                        {isOwnPost && (
                            <button
                                onClick={(e) => handleDelete(e)}
                                disabled={isDeleting}
                                className="p-2 rounded-lg transition-colors text-gray-400 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                                title="Delete post"
                                type="button"
                            >
                                {isDeleting ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Trash2 className="w-4 h-4" />
                                )}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Poll Display */}
            {post.poll_question && post.poll_options && (
                <div className="mb-4 bg-gray-900/30 rounded-lg p-4 border border-gray-800/50">
                    <h5 className="text-gray-100 font-medium mb-3 text-lg">{post.poll_question}</h5>
                    <div className="space-y-2">
                        {post.poll_options.map((option) => {
                            const isSelected = post.user_vote === option.id;
                            const percentage = getVotePercentage(option.id);

                            return (
                                <button
                                    key={option.id}
                                    onClick={() => handleVote(option.id)}
                                    disabled={!!post.user_vote}
                                    className={`relative w-full text-left p-3 rounded-lg border transition-all overflow-hidden group ${isSelected
                                        ? 'border-cyan-500/50 bg-cyan-500/10'
                                        : post.user_vote
                                            ? 'border-gray-800 bg-gray-800/20 opacity-75'
                                            : 'border-gray-700 bg-gray-800/40 hover:border-cyan-500/30 hover:bg-gray-800/60'
                                        }`}
                                >
                                    {/* Progress Bar Background */}
                                    {post.user_vote && (
                                        <div
                                            className={`absolute top-0 left-0 h-full transition-all duration-500 ${isSelected ? 'bg-cyan-500/20' : 'bg-gray-700/20'
                                                }`}
                                            style={{ width: `${percentage}%` }}
                                        />
                                    )}

                                    <div className="relative flex justify-between items-center z-10">
                                        <div className="flex items-center gap-2">
                                            {isSelected && <CheckCircle2 className="w-4 h-4 text-cyan-400" />}
                                            <span className={isSelected ? 'text-cyan-100' : 'text-gray-300'}>
                                                {option.text}
                                            </span>
                                        </div>
                                        {post.user_vote && (
                                            <span className="text-sm font-medium text-gray-400">
                                                {percentage}%
                                            </span>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                    {post.user_vote && (
                        <div className="mt-3 text-sm text-gray-500 text-right">
                            {totalVotes} vote{totalVotes !== 1 ? 's' : ''}
                        </div>
                    )}
                </div>
            )}


            {/* Post Images */}
            {post.images && post.images.length > 0 && (
                <div className={`grid gap-2 mb-4 ${post.images.length === 1 ? 'grid-cols-1' :
                    post.images.length === 2 ? 'grid-cols-2' :
                        'grid-cols-2'
                    }`}>
                    {post.images.map((imageUrl, index) => (
                        <img
                            key={index}
                            src={imageUrl}
                            alt={`Post image ${index + 1}`}
                            className="w-full h-48 object-cover rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                            onClick={() => window.open(imageUrl, '_blank')}
                        />
                    ))}
                </div>
            )}

            {/* Engagement Bar */}
            <div className="flex items-center gap-4 text-sm text-gray-500 pb-4 border-b border-gray-700/50">
                <button
                    onClick={handleLikeToggle}
                    disabled={isLiking}
                    className={`flex items-center gap-1 transition-colors ${hasLiked
                        ? 'text-red-400 hover:text-red-300'
                        : 'hover:text-cyan-400'
                        }`}
                >
                    <Heart className={`w-4 h-4 ${hasLiked ? 'fill-current' : ''}`} />
                    <span>{likesCount}</span>
                </button>
                <button
                    onClick={handleToggleComments}
                    className="flex items-center gap-1 hover:text-cyan-400 transition-colors"
                >
                    <MessageCircle className="w-4 h-4" />
                    <span>{commentsCount}</span>
                </button>
                <button className="flex items-center gap-1 hover:text-cyan-400 transition-colors">
                    <Share2 className="w-4 h-4" />
                    <span>Share</span>
                </button>
                <button className="ml-auto text-gray-500 hover:text-cyan-400 transition-colors">
                    <Bookmark className="w-4 h-4" />
                </button>
            </div>

            {/* Comments Section */}
            {showComments && (
                <div className="mt-4 pt-4">
                    {/* Comment Input */}
                    <form onSubmit={handleSubmitComment} className="flex gap-3 mb-4">
                        <div className="w-8 h-8 rounded-lg bg-cyan-400 flex items-center justify-center text-gray-900 text-sm flex-shrink-0 font-bold">
                            {currentUserId[0]?.toUpperCase() || 'U'}
                        </div>
                        <div className="flex-1 flex gap-2">
                            <input
                                type="text"
                                placeholder="Write a comment..."
                                value={commentText}
                                onChange={(e) => setCommentText(e.target.value)}
                                className="flex-1 bg-gray-800/60 border border-gray-700/50 text-gray-100 placeholder:text-gray-500 rounded-lg px-4 py-2 text-sm focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/30"
                                maxLength={1000}
                            />
                            <Button
                                type="submit"
                                disabled={!commentText.trim() || isSubmittingComment}
                                size="sm"
                                className="bg-cyan-400 hover:bg-cyan-500 text-gray-900 px-4"
                            >
                                {isSubmittingComment ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Send className="w-4 h-4" />
                                )}
                            </Button>
                        </div>
                    </form>

                    {/* Comments List */}
                    {loadingComments ? (
                        <div className="flex items-center justify-center py-4">
                            <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
                        </div>
                    ) : comments.length === 0 ? (
                        <div className="text-center py-4 text-gray-500 text-sm">
                            No comments yet. Be the first to comment!
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {comments.map((comment) => {
                                const isOwnComment = comment.user_id === currentUserId;
                                const commentInitials = comment.profiles?.full_name
                                    ?.split(' ')
                                    .map(n => n[0])
                                    .join('')
                                    .toUpperCase() || 'U';

                                return (
                                    <div key={comment.id} className="flex gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-gray-900 text-sm flex-shrink-0 font-bold">
                                            {commentInitials}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="bg-gray-800/50 rounded-lg p-3">
                                                <div className="flex items-start justify-between mb-1">
                                                    <h5 className="text-gray-100 text-sm font-medium">
                                                        {comment.profiles?.full_name || 'Unknown User'}
                                                    </h5>
                                                    {isOwnComment && (
                                                        <button
                                                            onClick={() => handleDeleteComment(comment.id)}
                                                            className="text-gray-500 hover:text-red-400 text-xs transition-colors"
                                                        >
                                                            Delete
                                                        </button>
                                                    )}
                                                </div>
                                                <p className="text-gray-300 text-sm break-words">{comment.content}</p>
                                            </div>
                                            <div className="text-gray-500 text-xs mt-1 ml-3">
                                                {formatDistanceToNow(comment.created_at)}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
