/**
 * Thread Poll Component
 * 
 * Displays a single poll with voting functionality.
 * Voting is gated until user has engaged with the thread.
 */

import { useState } from 'react';
import { BarChart3, Check, User, Trash2, Clock, AlertTriangle } from 'lucide-react';
import { ThreadPoll as PollData, votePoll, deletePoll } from '../../lib/threadPollService';
import { deductContributorPointsWithPenalty } from '../../lib/threadAIService';
import { getUserColor, getAnonymousName } from '../../lib/stringsService';
import { formatDistanceToNow } from '../../lib/dateUtils';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';

interface ThreadPollProps {
    poll: PollData;
    threadRoomId: string; // Required for point deduction
    isEngaged: boolean;
    onVote?: () => void;
    onDelete?: (pollId: string) => void;
    onEngageRequired?: () => void;
    onPointsDeducted?: () => void; // Callback to refresh contributors after point deduction
}

export function ThreadPoll({ poll, threadRoomId, isEngaged, onVote, onDelete, onEngageRequired, onPointsDeducted }: ThreadPollProps) {
    const { user } = useAuth();
    const [voting, setVoting] = useState(false);
    const [selectedOption, setSelectedOption] = useState<string | null>(poll.user_vote || null);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const hasVoted = poll.user_vote !== null;
    const totalVotes = poll.total_votes || 0;
    const isCreator = user?.id === poll.created_by;
    const userColor = getUserColor(poll.created_by);
    const creatorName = getAnonymousName(poll.created_by);

    const handleVote = async (optionId: string) => {
        if (!isEngaged) {
            onEngageRequired?.();
            return;
        }

        if (hasVoted) {
            toast.info('You have already voted on this poll');
            return;
        }

        setVoting(true);
        setSelectedOption(optionId);

        const result = await votePoll(poll.id, optionId);

        if (!result.success) {
            toast.error(result.error || 'Failed to vote');
            setSelectedOption(null);
        } else {
            toast.success('Vote recorded!');
            onVote?.();
        }

        setVoting(false);
    };

    const handleDelete = async () => {
        if (!isCreator || !user) return;

        setDeleting(true);
        setShowDeleteConfirm(false);

        // Deduct points with penalty first
        const penaltyResult = await deductContributorPointsWithPenalty(
            user.id,
            threadRoomId,
            'poll_creation'
        );

        // Then delete the poll
        const result = await deletePoll(poll.id);

        setDeleting(false);

        if (result.success) {
            if (penaltyResult.success && penaltyResult.deducted > 0) {
                toast.success(`Poll deleted. ${penaltyResult.deducted.toFixed(2)} points deducted (incl. 25% penalty)`);
                onPointsDeducted?.();
            } else {
                toast.success('Poll deleted');
            }
            onDelete?.(poll.id);
        } else {
            toast.error(result.error || 'Failed to delete poll');
        }
    };

    const getOptionPercentage = (optionId: string) => {
        if (totalVotes === 0) return 0;
        return Math.round(((poll.vote_counts?.[optionId] || 0) / totalVotes) * 100);
    };

    return (
        <div className="bg-gradient-to-br from-zinc-900/80 to-zinc-950/80 backdrop-blur rounded-xl p-5 border border-zinc-800/50 hover:border-zinc-700/50 transition-all">
            {/* Poll Header */}
            <div className="flex items-start gap-3 mb-4">
                <div
                    className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: userColor }}
                >
                    <User className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                        <div>
                            <span className="text-gray-200 font-medium">{creatorName}</span>
                            <span className="text-gray-500 text-sm ml-2">
                                {formatDistanceToNow(poll.created_at)}
                            </span>
                        </div>
                        {isCreator && (
                            showDeleteConfirm ? (
                                <div className="flex items-center gap-2 text-xs">
                                    <span className="text-amber-400 flex items-center gap-1">
                                        <AlertTriangle className="w-3 h-3" />
                                        25% penalty
                                    </span>
                                    <button
                                        onClick={handleDelete}
                                        disabled={deleting}
                                        className="px-2 py-0.5 bg-red-500/20 text-red-400 rounded hover:bg-red-500/30 transition-colors"
                                    >
                                        {deleting ? 'Deleting...' : 'Confirm'}
                                    </button>
                                    <button
                                        onClick={() => setShowDeleteConfirm(false)}
                                        className="px-2 py-0.5 bg-zinc-700 text-gray-300 rounded hover:bg-zinc-600 transition-colors"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            ) : (
                                <button
                                    onClick={() => setShowDeleteConfirm(true)}
                                    className="p-1.5 rounded-lg hover:bg-red-500/20 text-gray-500 hover:text-red-400 transition-colors"
                                    title="Delete poll (points penalty applies)"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            )
                        )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>{totalVotes} vote{totalVotes !== 1 ? 's' : ''}</span>
                    </div>
                </div>
            </div>

            {/* Question */}
            <h3 className="text-lg font-medium text-white mb-4">{poll.question}</h3>

            {/* Options */}
            <div className="space-y-2">
                {poll.options.map((option) => {
                    const percentage = getOptionPercentage(option.id);
                    const isSelected = selectedOption === option.id;
                    const isUserVote = poll.user_vote === option.id;

                    return (
                        <button
                            key={option.id}
                            onClick={() => handleVote(option.id)}
                            disabled={voting || hasVoted}
                            className={`relative w-full p-3 rounded-lg border transition-all overflow-hidden text-left ${isSelected || isUserVote
                                ? 'border-cyan-500/50 bg-cyan-500/10'
                                : 'border-zinc-700 hover:border-zinc-600 bg-zinc-800/30'
                                } ${!isEngaged && !hasVoted ? 'opacity-60' : ''} ${voting ? 'cursor-wait' : hasVoted ? 'cursor-default' : 'cursor-pointer'
                                }`}
                        >
                            {/* Progress bar (shown after voting) */}
                            {hasVoted && (
                                <div
                                    className="absolute inset-y-0 left-0 bg-cyan-500/20 transition-all duration-500"
                                    style={{ width: `${percentage}%` }}
                                />
                            )}

                            <div className="relative flex items-center justify-between z-10">
                                <div className="flex items-center gap-2">
                                    {isUserVote && (
                                        <div className="w-5 h-5 rounded-full bg-cyan-500 flex items-center justify-center">
                                            <Check className="w-3 h-3 text-white" />
                                        </div>
                                    )}
                                    <span className={`${isUserVote ? 'text-cyan-400' : 'text-gray-200'}`}>
                                        {option.text}
                                    </span>
                                </div>
                                {hasVoted && (
                                    <span className="text-sm font-medium text-gray-400">
                                        {percentage}%
                                    </span>
                                )}
                            </div>
                        </button>
                    );
                })}
            </div>

            {/* Engagement Required Notice */}
            {!isEngaged && !hasVoted && (
                <p className="text-amber-400/80 text-sm mt-3 flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    Click "Start Thinking" to vote
                </p>
            )}
        </div>
    );
}
