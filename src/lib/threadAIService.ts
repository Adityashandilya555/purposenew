import { supabase } from './supabase';
import { logger } from './logger';

// Stub type and function - Gemini AI has been removed
export interface ThreadSummaryResponse {
    overallTheme: string;
    keyInsights: string[];
    discussionPrompts: string[];
    engagementLevel: 'hot' | 'thinking' | 'insightful';
    disagreements?: string[];
    unresolvedTensions?: string[];
}

async function generateThreadSummary(
    _threadTitle: string,
    _sourceStrings: { title: string; content: string }[]
): Promise<ThreadSummaryResponse> {
    // AI generation has been removed - return placeholder
    return {
        overallTheme: 'Community discussion on this topic',
        keyInsights: ['Join the discussion to share your perspective'],
        discussionPrompts: ['What are your thoughts on this topic?'],
        engagementLevel: 'thinking',
    };
}

// =============================================================================
// TYPES
// =============================================================================

export interface CachedAISummary {
    id: string;
    thread_room_id: string;
    overall_theme: string;
    key_insights: string[];
    discussion_prompts: string[];
    engagement_level: 'hot' | 'thinking' | 'insightful';
    version: number;
    last_refined_at: string;
    refinement_contributors: RefinementContributor[];
    source_string_count: number;
    created_at: string;
    updated_at: string;
}

export interface RefinementContributor {
    user_id: string;
    user_name: string;
    contribution: string;
}

export interface TopContributor {
    user_id: string;
    full_name: string;
    avatar_url: string | null;
    total_points: number;
    contribution_count: number;
    rank: number;
    member_type: 'member' | 'contributor'; // 'member' = contributed strings (legacy), 'contributor' = joined after
}

export type ContributionType =
    | 'insight_refinement'     // Legacy: Comment that refined AI take (10 points)
    | 'valuable_comment'       // Legacy: High-quality discussion comment (5 points)
    | 'poll_creation'          // Legacy: Created a poll (3 points)
    | 'new_insight_added'      // Legacy: String added new uncovered insight (15 points)
    | 'first_responder'        // Legacy: First to respond to human insight point (7 points)
    | 'discussion'             // NEW: Regular discussion comment (0.5 points)
    | 'insight_response'       // NEW: Responding to insight prompt (0.75 points)
    | 'ai_take_changed'        // NEW: Comment caused AI to change its take (0.8 points)
    | 'comment_reply'          // NEW: Replying to someone else's comment (0.1 points)
    | 'deletion_penalty';      // Negative points when content is deleted

const POINTS_MAP: Record<ContributionType, number> = {
    insight_refinement: 10,
    valuable_comment: 5,
    poll_creation: 3,
    new_insight_added: 15,
    first_responder: 7,
    discussion: 0.5,           // NEW
    insight_response: 0.75,    // NEW
    ai_take_changed: 0.8,      // NEW
    comment_reply: 0.1,        // NEW: Replying to someone's comment
    deletion_penalty: 0,       // Placeholder - actual value computed dynamically
};



// =============================================================================
// AI SUMMARY FUNCTIONS
// =============================================================================

/**
 * Get cached AI summary for a thread.
 * If no cached summary exists and source strings are provided, generates one.
 */
export async function getThreadAISummary(
    threadRoomId: string,
    threadTitle?: string,
    sourceStrings?: { title: string; content: string }[]
): Promise<CachedAISummary | null> {
    try {
        // Try to fetch cached summary
        const { data: cached, error } = await supabase
            .from('thread_ai_summaries')
            .select('*')
            .eq('thread_room_id', threadRoomId)
            .maybeSingle();

        if (error) {
            console.error('Error fetching cached AI summary:', error);
        }

        // If cached exists and has same or more source strings, return it
        if (cached && (!sourceStrings || cached.source_string_count >= sourceStrings.length)) {
            return {
                ...cached,
                key_insights: cached.key_insights || [],
                discussion_prompts: cached.discussion_prompts || [],
                refinement_contributors: cached.refinement_contributors || [],
            };
        }

        // Generate new summary if we have title and strings
        if (threadTitle && sourceStrings && sourceStrings.length > 0) {
            const newSummary = await generateThreadSummary(threadTitle, sourceStrings);

            // Save to database
            const saved = await saveAISummary(threadRoomId, newSummary, sourceStrings.length);
            return saved;
        }

        return cached || null;
    } catch (error) {
        console.error('Error in getThreadAISummary:', error);
        return null;
    }
}

/**
 * Save or update AI summary in the database
 */
export async function saveAISummary(
    threadRoomId: string,
    summary: ThreadSummaryResponse,
    sourceStringCount: number,
    contributors: RefinementContributor[] = []
): Promise<CachedAISummary | null> {
    try {
        const { data, error } = await supabase.rpc('upsert_thread_ai_summary', {
            p_thread_room_id: threadRoomId,
            p_overall_theme: summary.overallTheme,
            p_key_insights: JSON.stringify(summary.keyInsights),
            p_discussion_prompts: JSON.stringify(summary.discussionPrompts),
            p_engagement_level: summary.engagementLevel,
            p_source_string_count: sourceStringCount,
            p_refinement_contributors: JSON.stringify(contributors),
        });

        if (error) {
            console.error('Error saving AI summary:', error);
            // Fallback: return the summary without caching
            return {
                id: 'temp',
                thread_room_id: threadRoomId,
                overall_theme: summary.overallTheme,
                key_insights: summary.keyInsights,
                discussion_prompts: summary.discussionPrompts,
                engagement_level: summary.engagementLevel,
                version: 1,
                last_refined_at: new Date().toISOString(),
                refinement_contributors: contributors,
                source_string_count: sourceStringCount,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            };
        }

        // Fetch the saved summary
        const { data: saved } = await supabase
            .from('thread_ai_summaries')
            .select('*')
            .eq('thread_room_id', threadRoomId)
            .single();

        return saved ? {
            ...saved,
            key_insights: saved.key_insights || [],
            discussion_prompts: saved.discussion_prompts || [],
            refinement_contributors: saved.refinement_contributors || [],
        } : null;
    } catch (error) {
        console.error('Error in saveAISummary:', error);
        return null;
    }
}

/**
 * Convert cached summary to ThreadSummaryResponse format for UI compatibility.
 * Handles JSONB fields that may come as strings from the database.
 */
export function toThreadSummaryResponse(cached: CachedAISummary): ThreadSummaryResponse & { refinementContributors: RefinementContributor[] } {
    // Parse JSONB fields if they're strings (Supabase sometimes returns JSONB as strings)
    const parseJsonField = <T>(field: T | string): T => {
        if (typeof field === 'string') {
            try {
                return JSON.parse(field);
            } catch {
                return [] as unknown as T;
            }
        }
        return field || ([] as unknown as T);
    };

    return {
        overallTheme: cached.overall_theme || '',
        keyInsights: parseJsonField<string[]>(cached.key_insights),
        discussionPrompts: parseJsonField<string[]>(cached.discussion_prompts),
        engagementLevel: cached.engagement_level || 'thinking',
        disagreements: [], // Not stored in cache, return empty
        unresolvedTensions: [], // Not stored in cache, return empty
        refinementContributors: parseJsonField<RefinementContributor[]>(cached.refinement_contributors),
    };
}


// =============================================================================
// CONTRIBUTOR POINTS FUNCTIONS
// =============================================================================

/**
 * Award points to a user for a contribution
 */
export async function awardContributorPoints(
    userId: string,
    threadRoomId: string,
    contributionType: ContributionType,
    details?: string,
    commentId?: string
): Promise<{ success: boolean; points: number }> {
    try {
        const points = POINTS_MAP[contributionType];

        logger.debug('awardContributorPoints called:', {
            userId,
            threadRoomId,
            contributionType,
            points,
            details,
            commentId
        });

        const { data, error } = await supabase.rpc('award_contributor_points', {
            p_user_id: userId,
            p_thread_room_id: threadRoomId,
            p_contribution_type: contributionType,
            p_points: points,
            p_details: details || null,
            p_comment_id: commentId || null,
        });

        if (error) {
            console.error('Error awarding points:', error);
            return { success: false, points: 0 };
        }

        logger.debug('Points awarded successfully:', { data, points });
        return { success: true, points };
    } catch (error) {
        console.error('Error in awardContributorPoints:', error);
        return { success: false, points: 0 };
    }
}

/**
 * Deduct points with penalty when content is deleted
 * Applies a 25% penalty on top of the original points to discourage gaming
 */
export async function deductContributorPointsWithPenalty(
    userId: string,
    threadRoomId: string,
    originalContributionType: ContributionType,
    commentId?: string
): Promise<{ success: boolean; deducted: number }> {
    try {
        const originalPoints = POINTS_MAP[originalContributionType] || 0;

        logger.debug('deductContributorPointsWithPenalty called:', {
            userId,
            threadRoomId,
            originalContributionType,
            originalPoints,
            commentId
        });

        const { data, error } = await supabase.rpc('deduct_contributor_points_with_penalty', {
            p_user_id: userId,
            p_thread_room_id: threadRoomId,
            p_original_contribution_type: originalContributionType,
            p_original_points: originalPoints,
            p_comment_id: commentId || null,
        });

        if (error) {
            console.error('Error deducting points:', error);
            return { success: false, deducted: 0 };
        }

        const deducted = data || originalPoints * 1.25;
        logger.debug('Points deducted successfully:', { deducted });
        return { success: true, deducted };
    } catch (error) {
        console.error('Error in deductContributorPointsWithPenalty:', error);
        return { success: false, deducted: 0 };
    }
}

/**
 * Get top contributors for a thread
 */
export async function getTopContributors(
    threadRoomId: string,
    limit: number = 10
): Promise<TopContributor[]> {
    try {
        const { data, error } = await supabase.rpc('get_top_contributors', {
            p_thread_room_id: threadRoomId,
            p_limit: limit,
        });

        if (error) {
            console.error('Error fetching top contributors:', error);
            return [];
        }

        return data || [];
    } catch (error) {
        console.error('Error in getTopContributors:', error);
        return [];
    }
}

/**
 * Get a user's total points across all threads
 */
export async function getUserTotalPoints(userId: string): Promise<{
    totalPoints: number;
    threadCount: number;
    topContributionType: ContributionType | null;
}> {
    try {
        const { data, error } = await supabase.rpc('get_user_total_points', {
            p_user_id: userId,
        });

        if (error || !data || data.length === 0) {
            return { totalPoints: 0, threadCount: 0, topContributionType: null };
        }

        const result = data[0];
        return {
            totalPoints: result.total_points || 0,
            threadCount: result.thread_count || 0,
            topContributionType: result.top_contribution_type as ContributionType | null,
        };
    } catch (error) {
        console.error('Error in getUserTotalPoints:', error);
        return { totalPoints: 0, threadCount: 0, topContributionType: null };
    }
}


// =============================================================================
// INSIGHT REFINEMENT DETECTION (placeholder for AI evaluation)
// =============================================================================

/**
 * Check if a comment addresses a "Point Requiring Human Insight"
 * Returns the insight index if it does, null otherwise
 */
export function detectInsightResponse(
    commentContent: string,
    discussionPrompts: string[]
): number | null {
    // Simple keyword matching for now
    // In future, this could use AI for more sophisticated matching
    const lowerComment = commentContent.toLowerCase();

    for (let i = 0; i < discussionPrompts.length; i++) {
        const prompt = discussionPrompts[i].toLowerCase();
        // Extract key words from the prompt (more than 4 chars)
        const keyWords = prompt.split(/\s+/).filter(w => w.length > 4);

        // Check if comment mentions at least 2 key words from the prompt
        const matchCount = keyWords.filter(word => lowerComment.includes(word)).length;
        if (matchCount >= 2) {
            return i;
        }
    }

    return null;
}

/**
 * Award first responder points if this is the first valuable response to an insight
 */
export async function checkFirstResponder(
    threadRoomId: string,
    insightIndex: number,
    userId: string,
    commentId: string
): Promise<boolean> {
    try {
        // Check if any first_responder points have been awarded for this insight in this thread
        const { data, error } = await supabase
            .from('contributor_points')
            .select('id')
            .eq('thread_room_id', threadRoomId)
            .eq('contribution_type', 'first_responder')
            .ilike('contribution_details', `%insight #${insightIndex + 1}%`)
            .limit(1);

        if (error || (data && data.length > 0)) {
            // Already awarded or error
            return false;
        }

        // Award first responder points
        await awardContributorPoints(
            userId,
            threadRoomId,
            'first_responder',
            `First to respond to insight #${insightIndex + 1}`,
            commentId
        );

        return true;
    } catch (error) {
        console.error('Error in checkFirstResponder:', error);
        return false;
    }
}
