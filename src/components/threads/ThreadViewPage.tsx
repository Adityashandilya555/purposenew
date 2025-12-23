/**
 * Thread View Page Component - Redesigned to Match Reference
 * 
 * Features:
 * - Tabs navigation (Discussion, Market, Members, Polls)
 * - Two-column layout (main content + right sidebar)
 * - STRING CONCLUSION section with AI Take inside
 * - Points Requiring Human Insight with collapsible discussions
 * - Top Contributors sidebar (ranked by points)
 * - Enhanced Discussion with likes/replies
 */

import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Hash, MessageSquare, BarChart3, Users, Eye, ChevronDown, ChevronUp, Lock, Sparkles, TrendingUp, User, Loader2, Plus, ThumbsUp, Reply, ChevronRight, ExternalLink, Clock, AlertCircle, Home, UserPlus, ShoppingBag, X, Star, Search, Trash2, AlertTriangle } from 'lucide-react';
import { getThreadRoom, getThreadWithDetails, ThreadRoomWithDetails, getThreadComments, addThreadComment, ThreadRoom, ThreadComment, deleteThreadComment, incrementThreadViewCount, getThreadMembersFull, checkUserStringContribution, ThreadMemberFull, markThreadEngaged, clearMemberCache, recordThreadView } from '../../lib/threadService';
import { ThreadPoll as PollData, getThreadPolls, createPoll, subscribeToPolls } from '../../lib/threadPollService';
import { getUserColor } from '../../lib/stringsService';
import { getThreadViewStyles, getVibrantHashtagStyles, getHashtagColor, ThreadColorScheme } from '../../lib/threadColors';
import { getThreadAISummary, toThreadSummaryResponse, getTopContributors, TopContributor, RefinementContributor, awardContributorPoints, detectInsightResponse, checkFirstResponder, deductContributorPointsWithPenalty, ContributionType } from '../../lib/threadAIService';
import { ThreadSummaryResponse } from '../../lib/gemini';
import { parseMentions, findUsersByNames, createMentions } from '../../lib/mentionsService';
import { MentionInput } from '../ui/MentionInput';
import { ThreadPoll } from './ThreadPoll';
import { toast } from 'sonner';
import { formatDistanceToNow } from '../../lib/dateUtils';
import { getProductsByHashtags, MarketplaceProduct, formatPrice, trackEvent } from '../../lib/marketplaceService';
import { sendConnectionRequest, removeConnection, getConnectionStatus } from '../../lib/connectionService';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { ProfileViewModal } from './ProfileViewModal';

interface ThreadViewPageProps {
    threadId: string;
    onBack: () => void;
    onViewProfile?: (userId: string) => void;
    onSidebarDataChange?: (data: ThreadSidebarData | null) => void;
}

// Sidebar data to pass to parent for left sidebar
export interface ThreadSidebarData {
    topContributors: TopContributor[];
    topAgents: MarketplaceProduct[];
    loadingContributors: boolean;
    loadingAgents: boolean;
    allHashtags: string[];
}

type TabType = 'discussion' | 'rooms' | 'members' | 'polls';

export function ThreadViewPage({ threadId, onBack, onViewProfile, onSidebarDataChange }: ThreadViewPageProps) {
    const [thread, setThread] = useState<ThreadRoomWithDetails | null>(null);
    const [polls, setPolls] = useState<PollData[]>([]);
    const [comments, setComments] = useState<ThreadComment[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<TabType>('discussion');
    const [aiSummary, setAiSummary] = useState<ThreadSummaryResponse & { refinementContributors?: RefinementContributor[] } | null>(null);
    const [loadingAI, setLoadingAI] = useState(false);
    const [expandedInsight, setExpandedInsight] = useState<number | null>(null);
    const [topContributors, setTopContributors] = useState<TopContributor[]>([]);
    const [newComment, setNewComment] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [showCreatePoll, setShowCreatePoll] = useState(false);
    const [newPollQuestion, setNewPollQuestion] = useState('');
    const [newPollOptions, setNewPollOptions] = useState(['', '']);
    const [creatingPoll, setCreatingPoll] = useState(false);

    // Explore marketplace state
    const [showExploreModal, setShowExploreModal] = useState(false);
    const [exploreProducts, setExploreProducts] = useState<(MarketplaceProduct & { matchScore: number; matchedTags: string[] })[]>([]);
    const [loadingExplore, setLoadingExplore] = useState(false);
    const [exploreSearch, setExploreSearch] = useState('');

    // Top Agents state (actual marketplace products, not user profiles)
    const [topAgents, setTopAgents] = useState<(MarketplaceProduct & { matchScore: number; matchedTags: string[] })[]>([]);
    const [loadingTopAgents, setLoadingTopAgents] = useState(false);

    // Collapsible widget states
    const [conclusionCollapsed, setConclusionCollapsed] = useState(false);
    const [insightsCollapsed, setInsightsCollapsed] = useState(false);

    // Insight reference tracking - which insight the user is responding to
    const [replyToInsight, setReplyToInsight] = useState<{ index: number; question: string } | null>(null);

    // @ mention autocomplete state
    const [showMentions, setShowMentions] = useState(false);
    const [mentionSearch, setMentionSearch] = useState('');
    const [mentionCursorPos, setMentionCursorPos] = useState(0);

    // NEW: Thread members (from thread_memberships, not just comments)
    const [threadMembers, setThreadMembers] = useState<ThreadMemberFull[]>([]);
    // NEW: Current user's string contribution status (for connection gating)
    const [canConnect, setCanConnect] = useState(false);
    // NEW: Connection status map for each member { [userId]: 'none' | 'pending' | 'accepted' | 'self' }
    const [memberConnections, setMemberConnections] = useState<{ [userId: string]: { status: string; connectionId?: string } }>({});
    // NEW: Loading state for connection actions
    const [connectingTo, setConnectingTo] = useState<string | null>(null);
    // NEW: Current user ID to hide self-connect button
    const [currentUserId, setCurrentUserId] = useState<string | null>(null);
    // NEW: Profile view modal state
    const [viewingProfile, setViewingProfile] = useState<{ userId: string; name: string } | null>(null);
    // NEW: Comment delete confirmation state
    const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
    const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
    // NEW: Reply to comment state
    const [replyToComment, setReplyToComment] = useState<{ commentId: string; authorName: string; authorId: string } | null>(null);
    // NEW: Expanded comments state for threaded view
    const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
    // NEW: Purpose Rooms for sidebar navigation
    const [purposeRooms, setPurposeRooms] = useState<{ id: string; name: string; description: string; color: string; is_default?: boolean }[]>([]);
    const [loadingRooms, setLoadingRooms] = useState(false);

    const toggleReplies = (commentId: string) => {
        setExpandedComments(prev => ({
            ...prev,
            [commentId]: !prev[commentId]
        }));
    };

    // Handler for deleting a comment with penalty
    const handleDeleteComment = async (comment: ThreadComment) => {
        if (!currentUserId) return;

        setDeletingCommentId(comment.id);
        setShowDeleteConfirm(null);

        // Determine contribution type based on whether comment was responding to insight
        const contributionType = comment.insight_prompt_index !== null
            ? 'insight_response' as const
            : 'discussion' as const;

        // Deduct points with penalty first
        const penaltyResult = await deductContributorPointsWithPenalty(
            currentUserId,
            threadId,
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
                // Refresh top contributors
                const contributors = await getTopContributors(threadId, 10);
                setTopContributors(contributors.filter(c => c.total_points > 0));
            } else {
                toast.success('Comment deleted');
            }
        } else {
            toast.error(result.error || 'Failed to delete comment');
        }
    };

    // Generate comprehensive thread view styles from dominant hashtags
    const allHashtags: string[] = thread?.source_strings
        ? thread.source_strings.flatMap(s => s.hashtags || [])
        : [];
    const threadStyles = getThreadViewStyles(allHashtags);
    const colorScheme = threadStyles.scheme;

    // Participants now derived from threadMembers (engaged users from thread_memberships)
    // This ensures member count shows all engaged users, not just commenters
    const participants = threadMembers.map(m => ({
        id: m.user_id,
        name: m.full_name || 'Anonymous',
        avatar_url: m.avatar_url,
        has_string_contribution: m.has_string_contribution
    }));

    const loadThread = async () => {
        setLoading(true);
        try {
            // Increment view count
            await incrementThreadViewCount(threadId);

            // Get current user ID to hide self-connect button
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                setCurrentUserId(user.id);
            }

            const threadData = await getThreadWithDetails(threadId);
            if (threadData) {
                setThread(threadData);
                await recordThreadView(threadId);

                // Auto-engage user when they view the thread (allows commenting and shows in members)
                await markThreadEngaged(threadId, 'acknowledged');
                // Clear cache to ensure fresh member list includes user
                clearMemberCache(threadId);

                // Load cached AI summary (or generate if first time)
                if (threadData.source_strings && threadData.source_strings.length > 0) {
                    setLoadingAI(true);
                    try {
                        const cached = await getThreadAISummary(
                            threadId,
                            threadData.title,
                            threadData.source_strings.map(s => ({ title: s.title, content: s.content }))
                        );
                        if (cached) {
                            const summary = toThreadSummaryResponse(cached);
                            setAiSummary(summary);
                        }
                    } catch (err) {
                        console.error('Error loading AI summary:', err);
                    } finally {
                        setLoadingAI(false);
                    }
                }

                // Load top contributors (only users with points > 0)
                const contributors = await getTopContributors(threadId, 10);
                setTopContributors(contributors.filter(c => c.total_points > 0));

                // Load top agents (actual marketplace products) based on thread hashtags
                setLoadingTopAgents(true);
                try {
                    const hashtags = threadData.source_strings
                        ? threadData.source_strings.flatMap(s => s.hashtags || [])
                        : [];
                    if (hashtags.length > 0) {
                        const agents = await getProductsByHashtags(hashtags, 5);
                        setTopAgents(agents);
                    }
                } catch (err) {
                    console.error('Error loading top agents:', err);
                } finally {
                    setLoadingTopAgents(false);
                }
            }

            // Load members, polls, comments, purpose rooms, and check string contribution in parallel
            const [membersData, pollsData, commentsData, hasStringContribution, roomsData] = await Promise.all([
                getThreadMembersFull(threadId),
                getThreadPolls(threadId),
                getThreadComments(threadId),
                checkUserStringContribution(threadId),
                supabase.from('purpose_rooms').select('id, name, description, color, is_default').order('created_at', { ascending: false })
            ]);

            setThreadMembers(membersData);
            setPolls(pollsData);
            setComments(commentsData);
            setCanConnect(hasStringContribution);
            if (roomsData.data) {
                setPurposeRooms(roomsData.data);
            }

            // Load connection statuses for all members
            const connectionStatuses: { [userId: string]: { status: string; connectionId?: string } } = {};
            await Promise.all(
                membersData.map(async (member) => {
                    const connStatus = await getConnectionStatus(member.user_id);
                    connectionStatuses[member.user_id] = {
                        status: connStatus.status,
                        connectionId: connStatus.connectionId
                    };
                })
            );
            setMemberConnections(connectionStatuses);

            const unsubscribe = subscribeToPolls(
                threadId,
                (newPoll) => setPolls(prev => [newPoll, ...prev]),
                (deletedId) => setPolls(prev => prev.filter(p => p.id !== deletedId))
            );

            return () => unsubscribe();
        } catch (error) {
            console.error('Error loading thread:', error);
            toast.error('Failed to load thread');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadThread();
    }, [threadId]);

    // Pass sidebar data to parent for left sidebar display
    // Using JSON.stringify for stable dependency comparison
    const sidebarDataRef = useRef({ topContributors, topAgents, loadingTopAgents, allHashtags });
    sidebarDataRef.current = { topContributors, topAgents, loadingTopAgents, allHashtags };

    useEffect(() => {
        if (onSidebarDataChange) {
            onSidebarDataChange({
                topContributors: sidebarDataRef.current.topContributors,
                topAgents: sidebarDataRef.current.topAgents,
                loadingContributors: false,
                loadingAgents: sidebarDataRef.current.loadingTopAgents,
                allHashtags: sidebarDataRef.current.allHashtags
            });
        }
        // Cleanup on unmount only
        return () => {
            if (onSidebarDataChange) {
                onSidebarDataChange(null);
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [topContributors.length, topAgents.length, loadingTopAgents, allHashtags.length]);

    const handleSubmitComment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newComment.trim()) return;

        setSubmitting(true);
        // Pass insight index if replying to an insight
        const insightIndex = replyToInsight?.index ?? null;
        // Pass parentCommentId if replying to a comment
        const parentCommentId = replyToComment?.commentId || null;

        const result = await addThreadComment(
            threadId,
            newComment.trim(),
            insightIndex,
            parentCommentId
        );
        if (result.success && result.data) {
            setComments(prev => [...prev, result.data!]);

            // If it was a reply, auto-expand the parent comment
            if (parentCommentId) {
                setExpandedComments(prev => ({
                    ...prev,
                    [parentCommentId]: true
                }));
            }

            // Award points based on comment type
            // 0.1 for replying to a comment, 0.75 for responding to insight, 0.5 for regular discussion
            let contributionType: ContributionType = 'discussion';
            let details = 'Discussion comment';

            if (replyToComment) {
                contributionType = 'comment_reply';
                details = `Reply to ${replyToComment.authorName}'s comment`;
            } else if (replyToInsight) {
                contributionType = 'insight_response';
                details = `Response to insight: "${replyToInsight.question.slice(0, 50)}..."`;
            }

            console.log('🔥 [DEBUG] About to award points:', { userId: result.data.user_id, threadId, contributionType, commentId: result.data.id });

            const pointsResult = await awardContributorPoints(
                result.data.user_id,
                threadId,
                contributionType,
                details,
                result.data.id
            );

            console.log('🔥 [DEBUG] Points result:', pointsResult);

            // Process mentions in the comment - also include the original comment author if replying
            let mentionedNames = parseMentions(newComment);

            // If replying to a comment, ensure the original author is mentioned (creates profile thread entry)
            if (replyToComment && !mentionedNames.includes(replyToComment.authorName)) {
                mentionedNames.push(replyToComment.authorName);
            }

            if (mentionedNames.length > 0) {
                const users = await findUsersByNames(mentionedNames);
                // Also include the replyToComment author directly if not found by name
                if (replyToComment) {
                    const alreadyIncluded = users.some(u => u.userId === replyToComment.authorId);
                    if (!alreadyIncluded) {
                        users.push({ userId: replyToComment.authorId, name: replyToComment.authorName });
                    }
                }
                if (users.length > 0) {
                    await createMentions(
                        'thread_comment',
                        result.data.id,
                        threadId,
                        users.map(u => u.userId)
                    );
                }
            } else if (replyToComment) {
                // Even if no mentions parsed, create mention for the reply target
                await createMentions(
                    'thread_comment',
                    result.data.id,
                    threadId,
                    [replyToComment.authorId]
                );
            }

            setNewComment('');
            setReplyToInsight(null); // Clear insight reference after posting
            setReplyToComment(null); // Clear comment reply reference
            toast.success('Comment posted!');

            // Refresh top contributors to show updated points
            const contributors = await getTopContributors(threadId, 10);
            setTopContributors(contributors.filter(c => c.total_points > 0));
        } else {
            toast.error(result.error || 'Failed to post comment');
        }
        setSubmitting(false);
    };

    const handleCreatePoll = async () => {
        const validOptions = newPollOptions.filter(o => o.trim());
        if (!newPollQuestion.trim() || validOptions.length < 2) {
            toast.error('Please enter a question and at least 2 options');
            return;
        }

        setCreatingPoll(true);
        const result = await createPoll(threadId, newPollQuestion.trim(), validOptions);
        if (result.success && result.data) {
            toast.success('Poll created!');

            // Award points for poll creation
            if (currentUserId) {
                await awardContributorPoints(
                    currentUserId,
                    threadId,
                    'poll_creation',
                    `Created poll: "${newPollQuestion.trim().slice(0, 50)}..."`
                );
                // Refresh top contributors
                const contributors = await getTopContributors(threadId, 10);
                setTopContributors(contributors.filter(c => c.total_points > 0));
            }

            setShowCreatePoll(false);
            setNewPollQuestion('');
            setNewPollOptions(['', '']);
            const pollsData = await getThreadPolls(threadId);
            setPolls(pollsData);
        } else {
            toast.error(result.error || 'Failed to create poll');
        }
        setCreatingPoll(false);
    };

    // Handler for sending connection request
    const handleConnect = async (targetUserId: string, targetName: string) => {
        if (!canConnect) {
            toast.error('Contribute a string to this thread to connect');
            return;
        }
        setConnectingTo(targetUserId);
        const result = await sendConnectionRequest(targetUserId);
        if (result.success) {
            toast.success(`Connection request sent to ${targetName}!`);
            setMemberConnections(prev => ({
                ...prev,
                [targetUserId]: { status: 'pending' }
            }));
        } else {
            toast.error(result.error || 'Failed to send connection request');
        }
        setConnectingTo(null);
    };

    // Handler for removing connection
    const handleRemoveConnection = async (targetUserId: string, targetName: string) => {
        setConnectingTo(targetUserId);
        const result = await removeConnection(targetUserId);
        if (result.success) {
            toast.success(`Removed connection with ${targetName}`);
            setMemberConnections(prev => ({
                ...prev,
                [targetUserId]: { status: 'none' }
            }));
        } else {
            toast.error(result.error || 'Failed to remove connection');
        }
        setConnectingTo(null);
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
            </div>
        );
    }

    if (!thread) {
        return (
            <div className="max-w-6xl mx-auto p-8 text-center">
                <h2 className="text-xl text-gray-400">Thread not found</h2>
                <button onClick={onBack} className="mt-4 text-cyan-400 hover:text-cyan-300">← Back</button>
            </div>
        );
    }

    return (
        <>
            <div className="max-w-6xl mx-auto">
                {/* Thread Color Accent Bar - with glow effect */}
                <div
                    className="h-2 rounded-full mb-4"
                    style={{
                        ...threadStyles.accentBar,
                    }}
                />
                {/* Back Button */}
                <button onClick={onBack} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors mb-4">
                    <ArrowLeft className="w-5 h-5" />
                    <span>Back to threads</span>
                </button>

                {/* ============================================ */}
                {/* HEADER WITH TAGS - Enhanced with vibrant gradient */}
                {/* ============================================ */}
                <div
                    className="mb-4 p-5 rounded-xl backdrop-blur-sm"
                    style={{
                        ...threadStyles.header,
                    }}
                >
                    {/* Category Tags - each with glow effect */}
                    <div className="flex flex-wrap gap-2 mb-4">
                        {thread.primary_hashtags.map((tag, i) => {
                            const vibrantStyles = getVibrantHashtagStyles(tag, 'medium');
                            return (
                                <span
                                    key={tag}
                                    className="px-3 py-1.5 text-sm rounded-full font-medium transition-all hover:scale-105"
                                    style={vibrantStyles}
                                >
                                    {i === 0 ? tag : `#${tag}`}
                                </span>
                            );
                        })}
                    </div>

                    {/* Title */}
                    <h1 className="text-2xl md:text-3xl font-bold text-white mb-3">{thread.title}</h1>

                    <div className="flex items-center gap-4 text-sm text-gray-400">
                        <span className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {formatDistanceToNow(thread.created_at || new Date().toISOString())}
                        </span>
                        <span className="flex items-center gap-1">
                            <Users className="w-4 h-4" />
                            {new Set(comments.map(c => c.user_id)).size} perspectives
                        </span>
                        <span className="flex items-center gap-1">
                            <MessageSquare className="w-4 h-4" />
                            {comments.length} discussions
                        </span>
                        <span className="flex items-center gap-1">
                            <Eye className="w-4 h-4" />
                            {thread.view_count || 0} views
                        </span>
                    </div>
                </div>

                {/* ============================================ */}
                {/* TABS - Enhanced with glow on active */}
                {/* ============================================ */}
                <div className="flex items-center gap-6 border-b border-zinc-800 mb-6">
                    {[
                        { id: 'discussion', label: 'Discussion', icon: MessageSquare },
                        { id: 'rooms', label: 'Custom Rooms', icon: Home },
                        { id: 'members', label: `People (${participants.length})`, icon: Users },
                        { id: 'polls', label: 'Polls', icon: BarChart3 },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as TabType)}
                            className={`flex items-center gap-2 py-3 border-b-2 transition-all duration-200 ${activeTab === tab.id
                                ? 'font-medium'
                                : 'border-transparent text-gray-400 hover:text-gray-200'
                                }`}
                            style={activeTab === tab.id ? threadStyles.activeTab : undefined}
                        >
                            <tab.icon className="w-4 h-4" style={activeTab === tab.id ? { filter: `drop-shadow(0 0 4px ${colorScheme.primary})` } : undefined} />
                            <span>{tab.label}</span>
                        </button>
                    ))}
                </div>

                {/* ============================================ */}
                {/* TWO-COLUMN LAYOUT */}
                {/* ============================================ */}
                <div className="flex gap-6">
                    {/* MAIN CONTENT */}
                    <div className="flex-1 space-y-6">
                        {activeTab === 'discussion' && (
                            <>
                                {/* ============================================ */}
                                {/* STRING CONCLUSION (with AI Take inside) */}
                                {/* ============================================ */}
                                <div className="bg-zinc-900/70 rounded-xl border border-zinc-800 overflow-hidden">
                                    {/* Header - Clickable to collapse */}
                                    <button
                                        onClick={() => setConclusionCollapsed(!conclusionCollapsed)}
                                        className="w-full flex items-center justify-between gap-3 p-4 border-b border-zinc-800 hover:bg-zinc-800/30 transition-colors"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 rounded-lg bg-zinc-800">
                                                <Lock className="w-4 h-4 text-gray-400" />
                                            </div>
                                            <div className="text-left">
                                                <h2 className="text-sm font-semibold text-white uppercase tracking-wider">STRING CONCLUSION</h2>
                                                <p className="text-xs text-gray-500">AI-generated synthesis based on community insights</p>
                                            </div>
                                        </div>
                                        {conclusionCollapsed ? (
                                            <ChevronDown className="w-5 h-5 text-gray-400" />
                                        ) : (
                                            <ChevronUp className="w-5 h-5 text-gray-400" />
                                        )}
                                    </button>

                                    {/* Content - Collapsible with scroll */}
                                    {!conclusionCollapsed && (
                                        <div className="p-5 max-h-[400px] overflow-y-auto">
                                            {loadingAI ? (
                                                <div className="flex items-center gap-3 text-gray-400">
                                                    <Loader2 className="w-5 h-5 animate-spin" />
                                                    <span>Synthesizing community insights...</span>
                                                </div>
                                            ) : aiSummary ? (
                                                <>
                                                    {/* Overview Paragraph */}
                                                    <p className="text-gray-300 leading-relaxed mb-6">
                                                        {aiSummary.overallTheme}
                                                    </p>

                                                    {/* AI Take Section (INSIDE String Conclusion) */}
                                                    <div
                                                        className="bg-zinc-800/50 rounded-xl p-4 border"
                                                        style={{ borderColor: `${colorScheme.primary}30` }}
                                                    >
                                                        <div className="flex items-center gap-2 mb-4">
                                                            <Sparkles
                                                                className="w-5 h-5"
                                                                style={{
                                                                    color: colorScheme.primary,
                                                                    filter: `drop-shadow(0 0 6px ${colorScheme.primary})`
                                                                }}
                                                            />
                                                            <span className="font-medium text-white">AI Take</span>
                                                        </div>

                                                        <div className="space-y-4">
                                                            {(Array.isArray(aiSummary.keyInsights) ? aiSummary.keyInsights : []).map((insight: string, i: number) => (
                                                                <div key={i} className="flex items-start gap-3">
                                                                    <div
                                                                        className="w-2 h-2 rounded-full mt-2 flex-shrink-0"
                                                                        style={{
                                                                            backgroundColor: colorScheme.primary,
                                                                            boxShadow: `0 0 8px ${colorScheme.primary}`
                                                                        }}
                                                                    />
                                                                    <p className="text-gray-300">{insight}</p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </>
                                            ) : (
                                                <p className="text-gray-400">No AI synthesis available yet.</p>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* ============================================ */}
                                {/* POINTS REQUIRING HUMAN INSIGHT */}
                                {/* ============================================ */}
                                {aiSummary && aiSummary.discussionPrompts.length > 0 && (
                                    <div className="bg-zinc-900/50 rounded-xl border border-zinc-800 overflow-hidden">
                                        {/* Collapsible Header */}
                                        <button
                                            onClick={() => setInsightsCollapsed(!insightsCollapsed)}
                                            className="w-full flex items-center justify-between p-5 hover:bg-zinc-800/30 transition-colors"
                                        >
                                            <div className="flex items-center gap-2">
                                                <TrendingUp className="w-5 h-5 text-purple-400" />
                                                <h3 className="font-semibold text-white">Points Requiring Human Insight</h3>
                                                <span className="px-2 py-0.5 text-xs rounded-full bg-purple-500/20 text-purple-400">{aiSummary.discussionPrompts.length}</span>
                                            </div>
                                            {insightsCollapsed ? (
                                                <ChevronDown className="w-5 h-5 text-gray-400" />
                                            ) : (
                                                <ChevronUp className="w-5 h-5 text-gray-400" />
                                            )}
                                        </button>

                                        {/* Collapsible Content with Scroll */}
                                        {!insightsCollapsed && (
                                            <div className="px-5 pb-5">
                                                <p className="text-sm text-gray-500 mb-4">Key discussion points that need community expertise and experience</p>

                                                {/* Scrollable questions container */}
                                                <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                                                    {(Array.isArray(aiSummary.discussionPrompts) ? aiSummary.discussionPrompts : []).map((prompt: string, i: number) => {
                                                        // Filter comments for this specific insight
                                                        const insightResponses = comments.filter(c => c.insight_prompt_index === i);

                                                        return (
                                                            <div key={i} className="bg-zinc-800/50 rounded-xl border border-zinc-700/50 overflow-hidden">
                                                                {/* Question with ALWAYS VISIBLE Add Response button */}
                                                                <div className="p-4">
                                                                    <div className="flex items-start gap-3 mb-3">
                                                                        <div className="p-1.5 rounded-lg bg-purple-500/20 mt-0.5 flex-shrink-0">
                                                                            <AlertCircle className="w-4 h-4 text-purple-400" />
                                                                        </div>
                                                                        <div className="flex-1">
                                                                            <div className="flex items-start justify-between gap-2">
                                                                                <span className="text-white font-medium">{prompt}</span>
                                                                                <span className="px-2 py-0.5 text-xs rounded-full bg-orange-500/20 text-orange-400 flex-shrink-0">high</span>
                                                                            </div>
                                                                        </div>
                                                                    </div>

                                                                    {/* Response count and Add Response - ALWAYS VISIBLE */}
                                                                    <div className="flex items-center justify-between ml-9">
                                                                        <button
                                                                            onClick={() => setExpandedInsight(expandedInsight === i ? null : i)}
                                                                            className="flex items-center gap-2 text-sm text-gray-400 hover:text-gray-300 transition-colors"
                                                                        >
                                                                            <div className="flex -space-x-1.5">
                                                                                {participants.slice(0, 3).map(p => (
                                                                                    <div
                                                                                        key={p.id}
                                                                                        className="w-5 h-5 rounded-full border-2 border-zinc-800"
                                                                                        style={{ backgroundColor: getUserColor(p.id) }}
                                                                                    />
                                                                                ))}
                                                                            </div>
                                                                            <span>{insightResponses.length} responses</span>
                                                                            {expandedInsight === i ? (
                                                                                <ChevronUp className="w-4 h-4" />
                                                                            ) : (
                                                                                <ChevronDown className="w-4 h-4" />
                                                                            )}
                                                                        </button>

                                                                        {/* Add Response Button - ALWAYS VISIBLE */}
                                                                        <button
                                                                            onClick={() => {
                                                                                setReplyToInsight({ index: i, question: prompt });
                                                                                // Scroll to discussion input
                                                                                const discussionSection = document.getElementById('discussion-input');
                                                                                if (discussionSection) {
                                                                                    discussionSection.scrollIntoView({ behavior: 'smooth' });
                                                                                    discussionSection.focus();
                                                                                }
                                                                            }}
                                                                            className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 transition-colors text-sm font-medium flex items-center gap-1"
                                                                        >
                                                                            <Plus className="w-3.5 h-3.5" />
                                                                            Add Response
                                                                        </button>
                                                                    </div>
                                                                </div>

                                                                {/* Expanded Discussion - Shows existing responses */}
                                                                {expandedInsight === i && (
                                                                    <div className="border-t border-zinc-700/50 p-4 space-y-3 bg-zinc-900/50">
                                                                        {insightResponses.length > 0 ? (
                                                                            insightResponses.map((comment) => (
                                                                                <div key={comment.id} className="pl-4 border-l-2 border-cyan-500/30">
                                                                                    <div className="flex items-center gap-2 mb-1">
                                                                                        <span className="text-gray-300 text-sm font-medium">
                                                                                            {comment.profiles?.full_name || 'Member'}
                                                                                        </span>
                                                                                        <span className="text-gray-500 text-xs">
                                                                                            {formatDistanceToNow(comment.created_at)}
                                                                                        </span>
                                                                                    </div>
                                                                                    <p className="text-gray-400 text-sm">{comment.content}</p>
                                                                                </div>
                                                                            ))
                                                                        ) : (
                                                                            <p className="text-gray-500 text-sm italic">No responses yet. Be the first to share your insight!</p>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ); // Explicit return closing brace for map
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* ============================================ */}
                                {/* DISCUSSION SECTION */}
                                {/* ============================================ */}
                                <div className="bg-zinc-900/50 rounded-xl border border-zinc-800 p-5">
                                    <div className="flex items-center gap-2 mb-4">
                                        <MessageSquare className="w-5 h-5 text-gray-400" />
                                        <h3 className="font-semibold text-white">Discussion ({comments.length})</h3>
                                    </div>

                                    {/* Insight Reference Banner - Shown when replying to an insight */}
                                    {replyToInsight && (
                                        <div className="mb-4 p-3 rounded-lg bg-purple-500/10 border border-purple-500/30 flex items-start justify-between gap-3">
                                            <div className="flex items-start gap-2">
                                                <AlertCircle className="w-4 h-4 text-purple-400 mt-0.5 flex-shrink-0" />
                                                <div>
                                                    <p className="text-sm text-purple-300 font-medium">Responding to insight:</p>
                                                    <p className="text-sm text-gray-400 mt-0.5 line-clamp-2">{replyToInsight.question}</p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => setReplyToInsight(null)}
                                                className="text-gray-400 hover:text-white transition-colors p-1"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    )}

                                    {/* Comment Reply Banner - Shown when replying to a comment */}
                                    {replyToComment && (
                                        <div className="mb-4 p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-start justify-between gap-3">
                                            <div className="flex items-start gap-2">
                                                <Reply className="w-4 h-4 text-cyan-400 mt-0.5 flex-shrink-0" />
                                                <div>
                                                    <p className="text-sm text-cyan-300 font-medium">Replying to {replyToComment.authorName}:</p>
                                                    <p className="text-xs text-gray-400 mt-0.5">Points for contribution: 0.1</p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => {
                                                    setReplyToComment(null);
                                                    setNewComment(''); // Clear the auto-inserted @name
                                                }}
                                                className="text-gray-400 hover:text-white transition-colors p-1"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    )}

                                    {/* Comment Input with @ Mention Support */}
                                    <form onSubmit={handleSubmitComment} className="mb-6">
                                        <div className="flex gap-3">
                                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center flex-shrink-0">
                                                <User className="w-5 h-5 text-white" />
                                            </div>
                                            <div className="flex-1 relative">
                                                <MentionInput
                                                    id="discussion-input"
                                                    value={newComment}
                                                    onChange={setNewComment}
                                                    placeholder={replyToInsight ? `Share your insight on: "${replyToInsight.question.slice(0, 50)}..."` : "Share your thoughts... Type @ to mention members"}
                                                    threadRoomId={threadId}
                                                    disabled={submitting}
                                                    className="w-full p-3 pr-24 bg-zinc-800/50 border border-zinc-700 rounded-xl text-gray-200 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 resize-none min-h-[80px]"
                                                    rows={2}
                                                />
                                                <button
                                                    type="submit"
                                                    disabled={!newComment.trim() || submitting}
                                                    className="absolute right-3 bottom-3 px-4 py-1.5 rounded-lg bg-zinc-700 hover:bg-zinc-600 text-white text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5"
                                                >
                                                    <span>Post</span>
                                                </button>
                                            </div>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-2 ml-13">💡 Tip: Type @ to mention room members</p>
                                    </form>

                                    {/* Comments List - Threaded View */}
                                    <div className="space-y-4">
                                        {comments
                                            .filter(c => !c.parent_comment_id) // Only root comments at top level
                                            .map((comment) => {
                                                const replies = comments.filter(c => c.parent_comment_id === comment.id);
                                                const hasReplies = replies.length > 0;
                                                const isExpanded = expandedComments[comment.id];

                                                // Render function for a single comment content
                                                const renderCommentContent = (c: ThreadComment, isReply = false) => {
                                                    const cUserColor = getUserColor(c.user_id);
                                                    const cAuthorName = c.profiles?.full_name || 'Member';
                                                    const cAvatarUrl = c.profiles?.avatar_url;

                                                    return (
                                                        <div className="flex gap-4">
                                                            <div
                                                                className={`${isReply ? 'w-10 h-10' : 'w-12 h-12'} rounded-full flex items-center justify-center flex-shrink-0 transition-all overflow-hidden`}
                                                                style={{ backgroundColor: cAvatarUrl ? 'transparent' : cUserColor }}
                                                            >
                                                                {cAvatarUrl ? (
                                                                    <img src={cAvatarUrl} alt={cAuthorName} className="w-full h-full object-cover" />
                                                                ) : (
                                                                    <User className={`${isReply ? 'w-5 h-5' : 'w-6 h-6'} text-white`} />
                                                                )}
                                                            </div>
                                                            <div className="flex-1">
                                                                <div className="flex items-center justify-between mb-1">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="font-medium text-white">{cAuthorName}</span>
                                                                        <span className="text-gray-500">•</span>
                                                                        <span className="text-sm text-gray-500">{formatDistanceToNow(c.created_at)}</span>
                                                                    </div>
                                                                    {/* Delete button for own comments */}
                                                                    {c.user_id === currentUserId && (
                                                                        showDeleteConfirm === c.id ? (
                                                                            <div className="flex items-center gap-2 text-xs">
                                                                                <span className="text-amber-400 flex items-center gap-1">
                                                                                    <AlertTriangle className="w-3 h-3" />
                                                                                    25% penalty
                                                                                </span>
                                                                                <button
                                                                                    onClick={() => handleDeleteComment(c)}
                                                                                    disabled={deletingCommentId === c.id}
                                                                                    className="px-2 py-0.5 bg-red-500/20 text-red-400 rounded hover:bg-red-500/30 transition-colors"
                                                                                >
                                                                                    {deletingCommentId === c.id ? 'Deleting...' : 'Confirm'}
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
                                                                                onClick={() => setShowDeleteConfirm(c.id)}
                                                                                className="p-1 rounded hover:bg-red-500/20 text-gray-500 hover:text-red-400 transition-colors"
                                                                                title="Delete comment (points penalty applies)"
                                                                            >
                                                                                <Trash2 className="w-3.5 h-3.5" />
                                                                            </button>
                                                                        )
                                                                    )}
                                                                </div>

                                                                {/* Insight Reference Quote */}
                                                                {c.insight_prompt_index !== null && c.insight_prompt_index !== undefined && aiSummary?.discussionPrompts?.[c.insight_prompt_index] && (
                                                                    <div className="mb-2 pl-3 border-l-2 border-purple-500/50 bg-purple-500/5 rounded-r-lg py-2 pr-2">
                                                                        <p className="text-xs text-purple-400 font-medium mb-0.5">Responding to insight:</p>
                                                                        <p className="text-sm text-gray-400 italic">{aiSummary.discussionPrompts[c.insight_prompt_index]}</p>
                                                                    </div>
                                                                )}

                                                                <p className="text-gray-300 mb-2">{c.content}</p>

                                                                <div className="flex items-center gap-4 text-sm">
                                                                    <button className="flex items-center gap-1.5 text-gray-500 hover:text-cyan-400 transition-colors">
                                                                        <ThumbsUp className="w-4 h-4" />
                                                                        <span>{Math.floor(Math.random() * 30)}</span>
                                                                    </button>
                                                                    <button
                                                                        onClick={() => {
                                                                            const authName = c.profiles?.full_name || 'Member';
                                                                            setReplyToComment({
                                                                                commentId: c.id,
                                                                                authorName: authName,
                                                                                authorId: c.user_id
                                                                            });
                                                                            setNewComment(`@${authName} `);
                                                                            const input = document.getElementById('discussion-input');
                                                                            if (input) {
                                                                                input.scrollIntoView({ behavior: 'smooth' });
                                                                                setTimeout(() => input.focus(), 300);
                                                                            }
                                                                        }}
                                                                        className="flex items-center gap-1.5 text-gray-500 hover:text-cyan-400 transition-colors"
                                                                    >
                                                                        <Reply className="w-4 h-4" />
                                                                        <span>Reply</span>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                };

                                                return (
                                                    <div key={comment.id} className="group">
                                                        {renderCommentContent(comment)}

                                                        {hasReplies && (
                                                            <div className="ml-13 mt-2">
                                                                <button
                                                                    onClick={() => toggleReplies(comment.id)}
                                                                    className="flex items-center gap-2 text-sm text-cyan-400 hover:text-cyan-300 transition-colors font-medium mb-2"
                                                                >
                                                                    {isExpanded ? (
                                                                        <>
                                                                            <ChevronUp className="w-4 h-4" />
                                                                            Hide replies
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <ChevronDown className="w-4 h-4" />
                                                                            View {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
                                                                        </>
                                                                    )}
                                                                </button>

                                                                {isExpanded && (
                                                                    <div className="space-y-4 pl-3 border-l-2 border-zinc-800 animate-in fade-in slide-in-from-top-2 duration-300">
                                                                        {replies.map(reply => (
                                                                            <div key={reply.id}>
                                                                                {renderCommentContent(reply, true)}
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        }

                                        {comments.length === 0 && (
                                            <div className="text-center py-6 text-gray-500">
                                                <MessageSquare className="w-10 h-10 mx-auto mb-2 opacity-40" />
                                                <p className="text-sm italic">Be the first to start the discussion!</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </>
                        )}

                        {activeTab === 'polls' && (
                            <div className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <h3 className="font-semibold text-white">Polls ({polls.length})</h3>
                                    <button
                                        onClick={() => setShowCreatePoll(!showCreatePoll)}
                                        className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 transition-colors"
                                    >
                                        <Plus className="w-4 h-4" />
                                        Create Poll
                                    </button>
                                </div>

                                {showCreatePoll && (
                                    <div className="bg-zinc-900/80 rounded-xl p-5 border border-zinc-700">
                                        <input
                                            type="text"
                                            value={newPollQuestion}
                                            onChange={(e) => setNewPollQuestion(e.target.value)}
                                            placeholder="What do you want to ask?"
                                            className="w-full p-3 bg-zinc-800/50 border border-zinc-700 rounded-lg text-gray-200 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 mb-3"
                                        />
                                        <div className="space-y-2 mb-3">
                                            {newPollOptions.map((option, index) => (
                                                <input
                                                    key={index}
                                                    type="text"
                                                    value={option}
                                                    onChange={(e) => {
                                                        const updated = [...newPollOptions];
                                                        updated[index] = e.target.value;
                                                        setNewPollOptions(updated);
                                                    }}
                                                    placeholder={`Option ${index + 1}`}
                                                    className="w-full p-2.5 bg-zinc-800/50 border border-zinc-700 rounded-lg text-gray-200 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                                                />
                                            ))}
                                        </div>
                                        <div className="flex justify-between">
                                            <button
                                                onClick={() => newPollOptions.length < 6 && setNewPollOptions([...newPollOptions, ''])}
                                                className="text-sm text-cyan-400 hover:text-cyan-300"
                                            >
                                                + Add option
                                            </button>
                                            <button
                                                onClick={handleCreatePoll}
                                                disabled={creatingPoll}
                                                className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-white text-sm disabled:opacity-50"
                                            >
                                                {creatingPoll ? 'Creating...' : 'Create Poll'}
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {polls.length === 0 ? (
                                    <div className="text-center py-10 text-gray-500">
                                        <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-40" />
                                        <p>No polls yet. Create one to gather perspectives!</p>
                                    </div>
                                ) : (
                                    polls.map((poll) => (
                                        <ThreadPoll
                                            key={poll.id}
                                            poll={poll}
                                            threadRoomId={threadId}
                                            isEngaged={true}
                                            onVote={() => loadThread()}
                                            onDelete={(pollId) => setPolls(prev => prev.filter(p => p.id !== pollId))}
                                            onPointsDeducted={async () => {
                                                // Refresh top contributors after point deduction
                                                const contributors = await getTopContributors(threadId, 10);
                                                setTopContributors(contributors.filter(c => c.total_points > 0));
                                            }}
                                        />
                                    ))
                                )}
                            </div>
                        )}

                        {activeTab === 'members' && (
                            <div className="bg-zinc-900/50 rounded-xl border border-zinc-800 p-5">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="font-semibold text-white">People ({participants.length})</h3>
                                    <span className="text-xs text-gray-500">Showing {participants.length} users</span>
                                </div>
                                {participants.length === 0 ? (
                                    <div className="text-center py-6 text-gray-500">
                                        <Users className="w-10 h-10 mx-auto mb-2 opacity-40" />
                                        <p className="text-sm">No people yet</p>
                                        <p className="text-xs mt-1">Be the first to engage with this thread!</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {participants.map((p) => {
                                            const connStatus = memberConnections[p.id]?.status || 'none';
                                            const isLoading = connectingTo === p.id;
                                            const isSelf = p.id === currentUserId;

                                            return (
                                                <div key={p.id} className="flex items-center justify-between p-4 bg-zinc-800/50 rounded-xl border border-zinc-700/50 hover:border-zinc-600 transition-all">
                                                    <div className="flex items-center gap-4">
                                                        {/* Avatar with colored background or profile picture */}
                                                        <div
                                                            className="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden"
                                                            style={{ backgroundColor: p.avatar_url ? 'transparent' : getUserColor(p.id) }}
                                                        >
                                                            {p.avatar_url ? (
                                                                <img src={p.avatar_url} alt={p.name} className="w-full h-full object-cover" />
                                                            ) : (
                                                                <User className="w-7 h-7 text-white" />
                                                            )}
                                                        </div>

                                                        {/* Name and details */}
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <span className="text-white font-semibold text-lg">{p.name}</span>
                                                                {/* Self badge */}
                                                                {isSelf && (
                                                                    <span className="px-2 py-0.5 text-xs rounded-full bg-purple-500/20 text-purple-400 border border-purple-500/30">
                                                                        You
                                                                    </span>
                                                                )}
                                                                {/* Connection degree badge */}
                                                                {!isSelf && connStatus === 'accepted' && (
                                                                    <span className="px-2 py-0.5 text-xs rounded-full bg-green-500/20 text-green-400 border border-green-500/30">
                                                                        1st
                                                                    </span>
                                                                )}
                                                                {!isSelf && connStatus === 'pending' && (
                                                                    <span className="px-2 py-0.5 text-xs rounded-full bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
                                                                        Pending
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-sm text-cyan-400/80">
                                                                {p.has_string_contribution ? 'Member' : 'Contributor'}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    {/* Action buttons */}
                                                    <div className="flex items-center gap-2">
                                                        {/* View Profile - navigates to full profile page */}
                                                        <button
                                                            onClick={() => {
                                                                if (onViewProfile) {
                                                                    onViewProfile(p.id);
                                                                } else {
                                                                    setViewingProfile({ userId: p.id, name: p.name });
                                                                }
                                                            }}
                                                            className="p-2.5 rounded-lg hover:bg-zinc-700 text-gray-400 hover:text-white transition-colors"
                                                            title="View Profile"
                                                        >
                                                            <Eye className="w-5 h-5" />
                                                        </button>

                                                        {/* Connection button - HIDE for self, show based on status for others */}
                                                        {!isSelf && (
                                                            <>
                                                                {connStatus === 'accepted' ? (
                                                                    <button
                                                                        onClick={() => handleRemoveConnection(p.id, p.name)}
                                                                        disabled={isLoading}
                                                                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-700 text-gray-300 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30 border border-zinc-600 transition-all"
                                                                        title="Remove connection"
                                                                    >
                                                                        {isLoading ? (
                                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                                        ) : (
                                                                            <>
                                                                                <UserPlus className="w-4 h-4" />
                                                                                <span className="text-sm">Remove</span>
                                                                            </>
                                                                        )}
                                                                    </button>
                                                                ) : connStatus === 'pending' ? (
                                                                    <button
                                                                        disabled
                                                                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-700 text-gray-500 border border-zinc-600 cursor-not-allowed"
                                                                    >
                                                                        <Clock className="w-4 h-4" />
                                                                        <span className="text-sm">Pending</span>
                                                                    </button>
                                                                ) : canConnect ? (
                                                                    <button
                                                                        onClick={() => handleConnect(p.id, p.name)}
                                                                        disabled={isLoading}
                                                                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-white hover:bg-cyan-400 transition-colors"
                                                                        title={`Connect with ${p.name}`}
                                                                    >
                                                                        {isLoading ? (
                                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                                        ) : (
                                                                            <>
                                                                                <UserPlus className="w-4 h-4" />
                                                                                <span className="text-sm font-medium">Connect</span>
                                                                            </>
                                                                        )}
                                                                    </button>
                                                                ) : (
                                                                    <button
                                                                        disabled
                                                                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-800 text-gray-500 border border-zinc-700 cursor-not-allowed"
                                                                        title="Contribute a string to connect"
                                                                    >
                                                                        <UserPlus className="w-4 h-4" />
                                                                        <span className="text-sm">Connect</span>
                                                                    </button>
                                                                )}
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                                {!canConnect && participants.length > 0 && (
                                    <p className="text-xs text-gray-500 mt-4 text-center">
                                        💡 Contribute a string to this thread to connect with members
                                    </p>
                                )}
                            </div>
                        )}

                        {activeTab === 'rooms' && (
                            <div className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <h3 className="font-semibold text-white">Custom Rooms</h3>
                                    <button className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 transition-colors">
                                        <Plus className="w-4 h-4" />
                                        Create Room
                                    </button>
                                </div>

                                {/* Custom Room Cards */}
                                <div className="space-y-3">
                                    {/* Sample Custom Room */}
                                    <div className="bg-zinc-900/70 rounded-xl border border-zinc-800 p-4 hover:border-zinc-700 transition-colors cursor-pointer">
                                        <div className="flex items-start gap-3">
                                            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-2xl">
                                                💼
                                            </div>
                                            <div className="flex-1">
                                                <h4 className="text-white font-medium">Career Transitions</h4>
                                                <p className="text-sm text-gray-400 mt-0.5">Focused discussion on career pivots</p>
                                                <div className="flex items-center gap-2 mt-2">
                                                    <span className="text-xs text-gray-500">12 members</span>
                                                    <span className="text-xs text-gray-600">•</span>
                                                    <span className="text-xs text-gray-500">Active now</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Creator Info */}
                                        <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center">
                                                    <User className="w-3 h-3 text-white" />
                                                </div>
                                                <span className="text-xs text-gray-400">Created by John D.</span>
                                            </div>
                                            <button className="px-2 py-1 text-xs rounded-lg bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20 border border-cyan-500/30 transition-colors flex items-center gap-1">
                                                <UserPlus className="w-3 h-3" />
                                                Connect
                                            </button>
                                        </div>
                                    </div>

                                    {/* Empty State */}
                                    <div className="text-center py-6 text-gray-500">
                                        <Home className="w-10 h-10 mx-auto mb-2 opacity-40" />
                                        <p className="text-sm">No custom rooms yet</p>
                                        <p className="text-xs mt-1">Create one to start focused discussions!</p>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>


                </div >
            </div >




            {showExploreModal && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-zinc-900 rounded-2xl border border-zinc-800 w-full max-w-2xl h-[85vh] flex flex-col overflow-hidden">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between p-5 border-b border-zinc-800 flex-shrink-0">
                            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                <ShoppingBag className="w-5 h-5 text-purple-400" />
                                Explore Products
                            </h2>
                            <button
                                onClick={() => {
                                    setShowExploreModal(false);
                                    setExploreSearch('');
                                }}
                                className="p-2 rounded-lg hover:bg-zinc-800 text-gray-400 hover:text-white transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Search Bar */}
                        <div className="px-5 py-3 border-b border-zinc-800 flex-shrink-0">
                            <div className="relative">
                                <input
                                    type="text"
                                    value={exploreSearch}
                                    onChange={(e) => setExploreSearch(e.target.value)}
                                    placeholder="Search products..."
                                    className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2.5 pl-10 text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 transition-colors"
                                />
                                <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                            </div>
                        </div>

                        {/* Scrollable Content */}
                        <div className="flex-1 overflow-y-auto p-5">
                            {loadingExplore ? (
                                <div className="flex items-center justify-center py-12">
                                    <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
                                </div>
                            ) : exploreProducts.filter(p =>
                                exploreSearch === '' ||
                                p.name.toLowerCase().includes(exploreSearch.toLowerCase()) ||
                                p.description?.toLowerCase().includes(exploreSearch.toLowerCase())
                            ).length === 0 ? (
                                <div className="text-center py-12">
                                    <ShoppingBag className="w-12 h-12 mx-auto mb-3 text-gray-600" />
                                    <p className="text-gray-400">No products found</p>
                                    <p className="text-sm text-gray-500 mt-1">Try a different search term</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {exploreProducts.filter(p =>
                                        exploreSearch === '' ||
                                        p.name.toLowerCase().includes(exploreSearch.toLowerCase()) ||
                                        p.description?.toLowerCase().includes(exploreSearch.toLowerCase())
                                    ).map((product) => (
                                        <div
                                            key={product.id}
                                            className="bg-zinc-800/50 rounded-xl border border-zinc-700 p-4 hover:border-zinc-600 transition-colors cursor-pointer"
                                            onClick={() => {
                                                trackEvent(product.id, 'click', {
                                                    source: 'room_chat',
                                                    recommendationReason: `Matched hashtags: ${product.matchedTags.join(', ')}`,
                                                });
                                                if (product.demo_url) {
                                                    window.open(product.demo_url, '_blank');
                                                }
                                            }}
                                        >
                                            <div className="flex gap-4">
                                                {/* Thumbnail */}
                                                <div className="w-20 h-20 rounded-lg bg-zinc-700 flex-shrink-0 overflow-hidden">
                                                    {product.thumbnail_url ? (
                                                        <img
                                                            src={product.thumbnail_url}
                                                            alt={product.name}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center">
                                                            <ShoppingBag className="w-8 h-8 text-gray-500" />
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Content */}
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <h3 className="font-medium text-white truncate">{product.name}</h3>
                                                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium flex-shrink-0 ${product.price === 0
                                                            ? 'bg-green-500/20 text-green-400'
                                                            : 'bg-purple-500/20 text-purple-400'
                                                            }`}>
                                                            {formatPrice(product.price, product.currency)}
                                                        </span>
                                                    </div>
                                                    <p className="text-sm text-gray-400 mt-1 line-clamp-2">
                                                        {product.short_description || product.description?.slice(0, 100)}
                                                    </p>

                                                    {/* Matched Tags */}
                                                    <div className="flex flex-wrap gap-1.5 mt-2">
                                                        {product.matchedTags.slice(0, 4).map((tag) => (
                                                            <span
                                                                key={tag}
                                                                className="px-2 py-0.5 rounded-full text-xs bg-cyan-500/20 text-cyan-400"
                                                            >
                                                                #{tag}
                                                            </span>
                                                        ))}
                                                    </div>

                                                    {/* Footer */}
                                                    <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
                                                        {product.average_rating > 0 && (
                                                            <span className="flex items-center gap-1">
                                                                <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                                                                {product.average_rating.toFixed(1)}
                                                            </span>
                                                        )}
                                                        <span>{product.category.replace(/_/g, ' ')}</span>
                                                        {product.demo_url && (
                                                            <span className="flex items-center gap-1 text-cyan-400">
                                                                <ExternalLink className="w-3 h-3" />
                                                                Try it
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )
            }

            {/* Profile View Modal */}
            {
                viewingProfile && (
                    <ProfileViewModal
                        userId={viewingProfile.userId}
                        userName={viewingProfile.name}
                        onClose={() => setViewingProfile(null)}
                        currentUserId={currentUserId}
                        canConnect={canConnect}
                        connectionStatus={memberConnections[viewingProfile.userId]?.status || 'none'}
                        onConnect={() => handleConnect(viewingProfile.userId, viewingProfile.name)}
                        onRemoveConnection={() => handleRemoveConnection(viewingProfile.userId, viewingProfile.name)}
                    />
                )
            }
        </>
    );
}
