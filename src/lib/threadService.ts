/**
 * Thread Rooms Service
 * 
 * Handles CRUD operations for thread rooms and thread-string associations.
 * Thread rooms are auto-generated from semantically similar strings.
 */

import { supabase } from './supabase';
import { generateThreadTitle } from './embeddingService';

export interface ThreadRoom {
    id: string;
    parent_room_id: string;
    title: string;
    description?: string;
    primary_hashtags: string[];
    string_count: number;
    view_count: number;
    created_at: string;
    updated_at: string;
}

/**
 * Get all thread rooms for a purpose room (legacy - filtered by parent)
 */
export async function getThreadRooms(parentRoomId: string): Promise<ThreadRoom[]> {
    const { data, error } = await supabase
        .from('thread_rooms')
        .select('*')
        .eq('parent_room_id', parentRoomId)
        .order('string_count', { ascending: false });

    if (error) throw error;
    return data || [];
}

/**
 * Get ALL thread rooms (no parent filter - for unified chat mode)
 * Orders by string_count DESC, then by recency
 */
export async function getAllThreadRooms(limit: number = 50): Promise<ThreadRoom[]> {
    const { data, error } = await supabase
        .from('thread_rooms')
        .select('*')
        .order('string_count', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(limit);

    if (error) throw error;
    return data || [];
}

/**
 * Get a single thread room by ID
 */
export async function getThreadRoom(threadRoomId: string): Promise<ThreadRoom | null> {
    const { data, error } = await supabase
        .from('thread_rooms')
        .select('*')
        .eq('id', threadRoomId)
        .single();

    if (error) {
        console.error('Error fetching thread room:', error);
        return null;
    }
    return data;
}

/**
 * Increment the view count for a thread room
 */
export async function incrementThreadViewCount(threadRoomId: string): Promise<void> {
    const { error } = await supabase.rpc('increment_thread_view_count', {
        p_thread_id: threadRoomId
    });

    if (error) {
        console.error('Error incrementing thread view count:', error);
    }
}

/**
 * Get strings in a specific thread room
 */
export async function getThreadStrings(threadRoomId: string) {
    const { data, error } = await supabase
        .from('strings')
        .select(`
            *,
            profiles:user_id (id, full_name, avatar_url)
        `)
        .eq('thread_room_id', threadRoomId)
        .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
}

/**
 * Create a new thread room (called by clustering job)
 */
export async function createThreadRoom(
    parentRoomId: string,
    title: string,
    primaryHashtags: string[],
    description?: string,
    clusterId?: number
): Promise<ThreadRoom> {
    const { data, error } = await supabase
        .from('thread_rooms')
        .insert({
            parent_room_id: parentRoomId,
            title,
            description,
            primary_hashtags: primaryHashtags,
            cluster_id: clusterId,
        })
        .select()
        .single();

    if (error) throw error;
    return data;
}

/**
 * Assign strings to a thread room
 */
export async function assignStringsToThread(stringIds: string[], threadRoomId: string) {
    const { error } = await supabase
        .from('strings')
        .update({ thread_room_id: threadRoomId })
        .in('id', stringIds);

    if (error) throw error;
}

/**
 * Manual thread creation from similar strings
 */
export async function createThreadFromStrings(
    stringIds: string[],
    parentRoomId: string,
    customTitle?: string
): Promise<ThreadRoom> {
    // Get string contents for title generation
    const { data: strings } = await supabase
        .from('strings')
        .select('content, hashtags')
        .in('id', stringIds);

    if (!strings || strings.length === 0) {
        throw new Error('No strings found');
    }

    // Generate title if not provided
    const title = customTitle || await generateThreadTitle(strings.map(s => s.content));

    // Extract common hashtags
    const hashtagCounts: Record<string, number> = {};
    strings.forEach(s => {
        (s.hashtags || []).forEach((tag: string) => {
            hashtagCounts[tag] = (hashtagCounts[tag] || 0) + 1;
        });
    });

    const primaryHashtags = Object.entries(hashtagCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([tag]) => tag);

    // Create thread room
    const threadRoom = await createThreadRoom(parentRoomId, title, primaryHashtags);

    // Assign strings
    await assignStringsToThread(stringIds, threadRoom.id);

    return threadRoom;
}

/**
 * Subscribe to real-time thread room updates
 */
export function subscribeToThreadRooms(
    parentRoomId: string,
    onInsert: (newThread: ThreadRoom) => void,
    onUpdate?: (updatedThread: ThreadRoom) => void
) {
    const channel = supabase
        .channel(`thread-rooms-${parentRoomId}`)
        .on(
            'postgres_changes',
            {
                event: 'INSERT',
                schema: 'public',
                table: 'thread_rooms',
                filter: `parent_room_id=eq.${parentRoomId}`,
            },
            (payload) => {
                onInsert(payload.new as ThreadRoom);
            }
        )
        .on(
            'postgres_changes',
            {
                event: 'UPDATE',
                schema: 'public',
                table: 'thread_rooms',
                filter: `parent_room_id=eq.${parentRoomId}`,
            },
            (payload) => {
                if (onUpdate) {
                    onUpdate(payload.new as ThreadRoom);
                }
            }
        )
        .subscribe();

    // Return unsubscribe function
    return () => {
        supabase.removeChannel(channel);
    };
}

// =============================================================================
// THREAD COMMENTS
// =============================================================================

export interface ThreadComment {
    id: string;
    thread_room_id: string;
    user_id: string;
    content: string;
    created_at: string;
    parent_comment_id?: string | null; // ID of parent comment if this is reply
    insight_prompt_index?: number | null; // Index of the insight this comment responds to
    profiles?: {
        full_name: string;
        avatar_url: string | null;
    };
}

/**
 * Get comments for a thread room
 */
export async function getThreadComments(threadRoomId: string, limit = 50): Promise<ThreadComment[]> {
    const { data, error } = await supabase
        .from('thread_comments')
        .select(`
            *,
            profiles:user_id (full_name, avatar_url)
        `)
        .eq('thread_room_id', threadRoomId)
        .order('created_at', { ascending: true })
        .limit(limit);

    if (error) throw error;
    return data || [];
}

/**
 * Add a comment to a thread
 * @param insightPromptIndex - Optional index of the insight this comment responds to
 */
export async function addThreadComment(
    threadRoomId: string,
    content: string,
    insightPromptIndex?: number | null,
    parentCommentId?: string | null
): Promise<{ success: boolean; error?: string; data?: ThreadComment }> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        // Check rate limit
        const { data: canComment } = await supabase.rpc('check_comment_rate_limit', {
            p_user_id: user.id
        });

        if (!canComment) {
            return { success: false, error: 'Rate limit exceeded: Max 10 comments per hour' };
        }

        // Check engagement
        const { data: isEngaged } = await supabase.rpc('is_user_engaged', {
            p_user_id: user.id,
            p_thread_room_id: threadRoomId
        });

        if (!isEngaged) {
            return { success: false, error: 'You must engage with this thread before commenting' };
        }

        const { data, error } = await supabase
            .from('thread_comments')
            .insert({
                thread_room_id: threadRoomId,
                user_id: user.id,
                content,
                insight_prompt_index: insightPromptIndex ?? null,
                parent_comment_id: parentCommentId ?? null
            })
            .select(`
                *,
                profiles:user_id (full_name, avatar_url)
            `)
            .single();

        if (error) {
            console.error('Error adding comment:', error);
            return { success: false, error: error.message };
        }

        return { success: true, data };
    } catch (error: any) {
        console.error('Error adding comment:', error);
        return { success: false, error: error.message };
    }
}

/**
 * Delete a comment
 */
export async function deleteThreadComment(commentId: string): Promise<{ success: boolean; error?: string }> {
    const { error } = await supabase
        .from('thread_comments')
        .delete()
        .eq('id', commentId);

    if (error) {
        return { success: false, error: error.message };
    }
    return { success: true };
}

// =============================================================================
// THREAD MEMBERSHIP / ENGAGEMENT
// =============================================================================

export interface ThreadMembership {
    id: string;
    thread_room_id: string;
    user_id: string;
    viewed_at: string;
    engaged_at: string | null;
    engagement_type: 'acknowledged' | 'time_based' | 'captain_interaction' | null;
}

/**
 * Check if current user is engaged with a thread
 */
export async function checkEngagement(threadRoomId: string): Promise<boolean> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;

    const { data } = await supabase.rpc('is_user_engaged', {
        p_user_id: user.id,
        p_thread_room_id: threadRoomId
    });

    return data ?? false;
}

/**
 * Get user's membership for a thread
 */
export async function getThreadMembership(threadRoomId: string): Promise<ThreadMembership | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
        .from('thread_memberships')
        .select('*')
        .eq('thread_room_id', threadRoomId)
        .eq('user_id', user.id)
        .maybeSingle();

    if (error) {
        console.error('Error getting membership:', error);
        return null;
    }
    return data;
}

/**
 * Record that user viewed a thread
 */
export async function recordThreadView(threadRoomId: string): Promise<void> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
        .from('thread_memberships')
        .upsert({
            thread_room_id: threadRoomId,
            user_id: user.id,
            viewed_at: new Date().toISOString()
        }, {
            onConflict: 'thread_room_id,user_id',
            ignoreDuplicates: true
        });
}

/**
 * Mark user as engaged with thread (after clicking "Start Thinking" button)
 */
export async function markThreadEngaged(
    threadRoomId: string,
    engagementType: 'acknowledged' | 'time_based' | 'captain_interaction' = 'acknowledged'
): Promise<{ success: boolean; error?: string }> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        const { error } = await supabase
            .from('thread_memberships')
            .upsert({
                thread_room_id: threadRoomId,
                user_id: user.id,
                viewed_at: new Date().toISOString(),
                engaged_at: new Date().toISOString(),
                engagement_type: engagementType
            }, {
                onConflict: 'thread_room_id,user_id'
            });

        if (error) {
            console.error('Error marking engaged:', error);
            return { success: false, error: error.message };
        }

        return { success: true };
    } catch (error: any) {
        console.error('Error marking engaged:', error);
        return { success: false, error: error.message };
    }
}

// =============================================================================
// THREAD MEMBERS WITH STRING CONTRIBUTION STATUS
// =============================================================================

export interface ThreadMemberFull {
    user_id: string;
    full_name: string;
    avatar_url: string | null;
    engaged_at: string;
    has_string_contribution: boolean;
}

// Cache to avoid redundant API calls
let memberCache: { [threadId: string]: { members: ThreadMemberFull[]; timestamp: number } } = {};
let currentUserStringContributionCache: { [threadId: string]: { hasContribution: boolean; timestamp: number } } = {};
const CACHE_TTL = 60000; // 1 minute cache

/**
 * Get all engaged thread members with their string contribution status.
 * Used for the Members tab and connection gating.
 * Results are cached to minimize API calls.
 */
export async function getThreadMembersFull(threadRoomId: string): Promise<ThreadMemberFull[]> {
    // Check cache first
    const cached = memberCache[threadRoomId];
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return cached.members;
    }

    try {
        const { data, error } = await supabase.rpc('get_thread_members_full', {
            p_thread_room_id: threadRoomId
        });

        if (error) {
            console.error('Error fetching thread members:', error);
            // Fallback to basic query if RPC not available
            const { data: fallbackData } = await supabase
                .from('thread_memberships')
                .select(`
                    user_id,
                    engaged_at,
                    profiles:user_id (full_name, avatar_url)
                `)
                .eq('thread_room_id', threadRoomId)
                .not('engaged_at', 'is', null);

            if (fallbackData) {
                const members = fallbackData.map((m: any) => ({
                    user_id: m.user_id,
                    full_name: m.profiles?.full_name || 'Anonymous',
                    avatar_url: m.profiles?.avatar_url || null,
                    engaged_at: m.engaged_at,
                    has_string_contribution: false // Can't determine without RPC
                }));
                memberCache[threadRoomId] = { members, timestamp: Date.now() };
                return members;
            }
            return [];
        }

        const members = data || [];
        memberCache[threadRoomId] = { members, timestamp: Date.now() };
        return members;
    } catch (error) {
        console.error('Error in getThreadMembersFull:', error);
        return [];
    }
}

/**
 * Check if the current user has contributed a string to this thread.
 * This determines if they can send connection requests to other members.
 * Results are cached to minimize API calls.
 */
export async function checkUserStringContribution(threadRoomId: string): Promise<boolean> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;

    // Check cache first
    const cached = currentUserStringContributionCache[threadRoomId];
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return cached.hasContribution;
    }

    try {
        const { data, error } = await supabase.rpc('check_user_string_contribution', {
            p_user_id: user.id,
            p_thread_room_id: threadRoomId
        });

        if (error) {
            console.error('Error checking string contribution:', error);
            // Fallback: direct query
            const { data: strings } = await supabase
                .from('strings')
                .select('id')
                .eq('user_id', user.id)
                .eq('thread_room_id', threadRoomId)
                .limit(1);

            const hasContribution = (strings && strings.length > 0) || false;
            currentUserStringContributionCache[threadRoomId] = { hasContribution, timestamp: Date.now() };
            return hasContribution;
        }

        const hasContribution = data || false;
        currentUserStringContributionCache[threadRoomId] = { hasContribution, timestamp: Date.now() };
        return hasContribution;
    } catch (error) {
        console.error('Error in checkUserStringContribution:', error);
        return false;
    }
}

/**
 * Clear member cache for a thread (call when member list changes)
 */
export function clearMemberCache(threadRoomId?: string) {
    if (threadRoomId) {
        delete memberCache[threadRoomId];
        delete currentUserStringContributionCache[threadRoomId];
    } else {
        memberCache = {};
        currentUserStringContributionCache = {};
    }
}

// =============================================================================
// EXTENDED THREAD DATA
// =============================================================================

export interface ThreadRoomWithDetails extends ThreadRoom {
    summary?: string;
    poll_count: number;
    comment_count: number;
    is_engaged?: boolean;
    source_strings?: {
        id: string;
        title: string;
        content: string;
        user_id: string;
        created_at: string;
        hashtags?: string[];
    }[];
}

/**
 * Get a thread room with all details for the ThreadViewPage
 */
export async function getThreadWithDetails(threadRoomId: string): Promise<ThreadRoomWithDetails | null> {
    const { data: { user } } = await supabase.auth.getUser();

    // Fetch thread room
    const { data: thread, error } = await supabase
        .from('thread_rooms')
        .select('*')
        .eq('id', threadRoomId)
        .single();

    if (error || !thread) {
        console.error('Error fetching thread:', error);
        return null;
    }

    // Fetch source strings
    const { data: strings } = await supabase
        .from('strings')
        .select('id, title, content, user_id, created_at, hashtags')
        .eq('thread_room_id', threadRoomId)
        .order('created_at', { ascending: false });

    // Check engagement if user is logged in
    let isEngaged = false;
    if (user) {
        const { data } = await supabase.rpc('is_user_engaged', {
            p_user_id: user.id,
            p_thread_room_id: threadRoomId
        });
        isEngaged = data ?? false;
    }

    return {
        ...thread,
        source_strings: strings || [],
        is_engaged: isEngaged
    };
}

/**
 * Subscribe to real-time comment updates
 */
export function subscribeToThreadComments(
    threadRoomId: string,
    onInsert: (comment: ThreadComment) => void,
    onDelete?: (commentId: string) => void
) {
    const channel = supabase
        .channel(`thread-comments-${threadRoomId}`)
        .on(
            'postgres_changes',
            {
                event: 'INSERT',
                schema: 'public',
                table: 'thread_comments',
                filter: `thread_room_id=eq.${threadRoomId}`,
            },
            async (payload) => {
                // Fetch full comment with profile
                const { data } = await supabase
                    .from('thread_comments')
                    .select(`*, profiles:user_id (full_name, avatar_url)`)
                    .eq('id', payload.new.id)
                    .single();

                if (data) {
                    onInsert(data);
                }
            }
        )
        .on(
            'postgres_changes',
            {
                event: 'DELETE',
                schema: 'public',
                table: 'thread_comments',
            },
            (payload) => {
                if (onDelete && payload.old.id) {
                    onDelete(payload.old.id);
                }
            }
        )
        .subscribe();

    return () => {
        supabase.removeChannel(channel);
    };
}

