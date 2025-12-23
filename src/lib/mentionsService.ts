/**
 * Mentions Service
 * 
 * Handles @ mention functionality:
 * - Parsing mentions from text
 * - Creating mention records when posting
 * - Fetching thread members for autocomplete
 * - Getting user's mentions feed for profile
 */

import { supabase } from './supabase';

export interface ThreadMember {
    user_id: string;
    full_name: string;
    avatar_url: string | null;
}

export interface MentionFeedItem {
    mention_id: string;
    source_type: 'thread_comment' | 'custom_room_post';
    source_id: string;
    thread_room_id: string | null;
    thread_title: string | null;
    mentioned_by_user_id: string;
    mentioned_by_name: string;
    mentioned_by_avatar: string | null;
    comment_content: string | null;
    created_at: string;
}

/**
 * Parse @mentions from text content
 * Returns array of mentioned usernames (without the @ symbol)
 */
export function parseMentions(text: string): string[] {
    const mentionRegex = /@(\w+(?:\s+\w+)?)/g;
    const mentions: string[] = [];
    let match;

    while ((match = mentionRegex.exec(text)) !== null) {
        mentions.push(match[1]);
    }

    return [...new Set(mentions)]; // Remove duplicates
}

/**
 * Get thread members for @ mention autocomplete
 */
export async function getThreadMembers(threadRoomId: string): Promise<ThreadMember[]> {
    try {
        const { data, error } = await supabase.rpc('get_thread_members', {
            p_thread_room_id: threadRoomId
        });

        if (error) {
            console.error('Error fetching thread members:', error);
            // Fallback: fetch from thread_memberships directly
            const { data: fallbackData } = await supabase
                .from('thread_memberships')
                .select(`
                    user_id,
                    profiles:user_id (full_name, avatar_url)
                `)
                .eq('thread_room_id', threadRoomId)
                .not('engaged_at', 'is', null);

            if (fallbackData) {
                return fallbackData.map((m: any) => ({
                    user_id: m.user_id,
                    full_name: m.profiles?.full_name || 'Unknown',
                    avatar_url: m.profiles?.avatar_url || null
                }));
            }
            return [];
        }

        return data || [];
    } catch (error) {
        console.error('Error in getThreadMembers:', error);
        return [];
    }
}

/**
 * Find user IDs from mentioned names
 */
export async function findUsersByNames(names: string[]): Promise<{ name: string; userId: string }[]> {
    if (names.length === 0) return [];

    const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('full_name', names);

    if (error) {
        console.error('Error finding users by names:', error);
        return [];
    }

    return (data || []).map(user => ({
        name: user.full_name,
        userId: user.id
    }));
}

/**
 * Create mention records for a comment/post
 */
export async function createMentions(
    sourceType: 'thread_comment' | 'custom_room_post',
    sourceId: string,
    threadRoomId: string | null,
    mentionedUserIds: string[]
): Promise<{ success: boolean; error?: string }> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        if (mentionedUserIds.length === 0) {
            return { success: true }; // No mentions to create
        }

        // Filter out self-mentions
        const filteredIds = mentionedUserIds.filter(id => id !== user.id);
        if (filteredIds.length === 0) {
            return { success: true };
        }

        const mentions = filteredIds.map(userId => ({
            source_type: sourceType,
            source_id: sourceId,
            thread_room_id: threadRoomId,
            mentioned_user_id: userId,
            mentioned_by_user_id: user.id
        }));

        const { error } = await supabase
            .from('user_mentions')
            .insert(mentions);

        if (error) {
            console.error('Error creating mentions:', error);
            return { success: false, error: error.message };
        }

        return { success: true };
    } catch (error: any) {
        console.error('Error in createMentions:', error);
        return { success: false, error: error.message };
    }
}

/**
 * Get mentions feed for user's profile
 */
export async function getMentionsForUser(limit: number = 20): Promise<MentionFeedItem[]> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return [];

        const { data, error } = await supabase.rpc('get_user_mentions', {
            p_user_id: user.id,
            p_limit: limit
        });

        if (error) {
            console.error('Error fetching user mentions:', error);
            // Fallback: direct query
            const { data: fallbackData } = await supabase
                .from('user_mentions')
                .select(`
                    id,
                    source_type,
                    source_id,
                    thread_room_id,
                    mentioned_by_user_id,
                    created_at,
                    thread_rooms:thread_room_id (title),
                    profiles:mentioned_by_user_id (full_name, avatar_url),
                    thread_comments:source_id (content)
                `)
                .eq('mentioned_user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(limit);

            if (fallbackData) {
                return fallbackData.map((item: any) => ({
                    mention_id: item.id,
                    source_type: item.source_type,
                    source_id: item.source_id,
                    thread_room_id: item.thread_room_id,
                    thread_title: item.thread_rooms?.title || null,
                    mentioned_by_user_id: item.mentioned_by_user_id,
                    mentioned_by_name: item.profiles?.full_name || 'Unknown',
                    mentioned_by_avatar: item.profiles?.avatar_url || null,
                    comment_content: item.thread_comments?.content || null,
                    created_at: item.created_at
                }));
            }
            return [];
        }

        return data || [];
    } catch (error) {
        console.error('Error in getMentionsForUser:', error);
        return [];
    }
}

/**
 * Subscribe to new mentions for real-time updates
 */
export function subscribeToMentions(
    userId: string,
    onNewMention: (mention: MentionFeedItem) => void
) {
    const channel = supabase
        .channel(`user-mentions-${userId}`)
        .on(
            'postgres_changes',
            {
                event: 'INSERT',
                schema: 'public',
                table: 'user_mentions',
                filter: `mentioned_user_id=eq.${userId}`,
            },
            async (payload) => {
                // Fetch full mention data
                const { data } = await supabase
                    .from('user_mentions')
                    .select(`
                        id,
                        source_type,
                        source_id,
                        thread_room_id,
                        mentioned_by_user_id,
                        created_at,
                        thread_rooms:thread_room_id (title),
                        profiles:mentioned_by_user_id (full_name, avatar_url),
                        thread_comments:source_id (content)
                    `)
                    .eq('id', payload.new.id)
                    .single();

                if (data) {
                    const mention: MentionFeedItem = {
                        mention_id: data.id,
                        source_type: data.source_type,
                        source_id: data.source_id,
                        thread_room_id: data.thread_room_id,
                        thread_title: (data as any).thread_rooms?.title || null,
                        mentioned_by_user_id: data.mentioned_by_user_id,
                        mentioned_by_name: (data as any).profiles?.full_name || 'Unknown',
                        mentioned_by_avatar: (data as any).profiles?.avatar_url || null,
                        comment_content: (data as any).thread_comments?.content || null,
                        created_at: data.created_at
                    };
                    onNewMention(mention);
                }
            }
        )
        .subscribe();

    return () => {
        supabase.removeChannel(channel);
    };
}
