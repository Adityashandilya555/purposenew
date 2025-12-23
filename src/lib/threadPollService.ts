/**
 * Thread Poll Service
 * 
 * Handles CRUD operations for polls within thread rooms.
 * Includes voting, rate limiting, and engagement checks.
 */

import { supabase } from './supabase';

export interface PollOption {
    id: string;
    text: string;
}

export interface ThreadPoll {
    id: string;
    thread_room_id: string;
    created_by: string;
    question: string;
    options: PollOption[];
    created_at: string;
    expires_at?: string;
    // Joined data
    vote_counts?: Record<string, number>;
    total_votes?: number;
    user_vote?: string | null;
    creator_profile?: {
        full_name: string;
        avatar_url: string | null;
    };
}

export interface PollVote {
    id: string;
    poll_id: string;
    user_id: string;
    option_id: string;
    created_at: string;
}

/**
 * Get all polls for a thread room with vote counts
 */
export async function getThreadPolls(threadRoomId: string): Promise<ThreadPoll[]> {
    const { data: { user } } = await supabase.auth.getUser();

    // Fetch polls
    const { data: polls, error } = await supabase
        .from('thread_polls')
        .select(`
            *,
            profiles:created_by (full_name, avatar_url)
        `)
        .eq('thread_room_id', threadRoomId)
        .order('created_at', { ascending: false });

    if (error) throw error;
    if (!polls) return [];

    // Fetch all votes for these polls
    const pollIds = polls.map(p => p.id);
    const { data: votes } = await supabase
        .from('thread_poll_votes')
        .select('poll_id, option_id, user_id')
        .in('poll_id', pollIds);

    // Calculate vote counts and find user's vote
    return polls.map(poll => {
        const pollVotes = (votes || []).filter(v => v.poll_id === poll.id);
        const voteCounts: Record<string, number> = {};
        let userVote: string | null = null;

        pollVotes.forEach(v => {
            voteCounts[v.option_id] = (voteCounts[v.option_id] || 0) + 1;
            if (user && v.user_id === user.id) {
                userVote = v.option_id;
            }
        });

        return {
            ...poll,
            creator_profile: poll.profiles,
            vote_counts: voteCounts,
            total_votes: pollVotes.length,
            user_vote: userVote,
        };
    });
}

/**
 * Create a new poll in a thread room
 */
export async function createPoll(
    threadRoomId: string,
    question: string,
    options: string[],
    expiresAt?: Date
): Promise<{ success: boolean; error?: string; data?: ThreadPoll }> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        // Check rate limit
        const { data: canCreate } = await supabase.rpc('check_poll_rate_limit', {
            p_user_id: user.id,
            p_thread_room_id: threadRoomId
        });

        if (!canCreate) {
            return { success: false, error: 'Rate limit exceeded: You can only create 1 poll per thread per day' };
        }

        // Check engagement
        const { data: isEngaged } = await supabase.rpc('is_user_engaged', {
            p_user_id: user.id,
            p_thread_room_id: threadRoomId
        });

        if (!isEngaged) {
            return { success: false, error: 'You must engage with this thread before creating polls' };
        }

        // Create options with unique IDs
        const pollOptions: PollOption[] = options.map((text, index) => ({
            id: `option_${index}_${Date.now()}`,
            text
        }));

        const { data, error } = await supabase
            .from('thread_polls')
            .insert({
                thread_room_id: threadRoomId,
                created_by: user.id,
                question,
                options: pollOptions,
                expires_at: expiresAt?.toISOString()
            })
            .select()
            .single();

        if (error) {
            console.error('Error creating poll:', error);
            return { success: false, error: error.message };
        }

        return { success: true, data };
    } catch (error: any) {
        console.error('Error creating poll:', error);
        return { success: false, error: error.message };
    }
}

/**
 * Vote on a poll
 */
export async function votePoll(
    pollId: string,
    optionId: string
): Promise<{ success: boolean; error?: string }> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        // Get poll to check thread_room_id for engagement
        const { data: poll } = await supabase
            .from('thread_polls')
            .select('thread_room_id')
            .eq('id', pollId)
            .single();

        if (!poll) {
            return { success: false, error: 'Poll not found' };
        }

        // Check engagement
        const { data: isEngaged } = await supabase.rpc('is_user_engaged', {
            p_user_id: user.id,
            p_thread_room_id: poll.thread_room_id
        });

        if (!isEngaged) {
            return { success: false, error: 'You must engage with this thread before voting' };
        }

        // Insert or update vote (upsert)
        const { error } = await supabase
            .from('thread_poll_votes')
            .upsert({
                poll_id: pollId,
                user_id: user.id,
                option_id: optionId
            }, {
                onConflict: 'poll_id,user_id'
            });

        if (error) {
            console.error('Error voting:', error);
            return { success: false, error: error.message };
        }

        return { success: true };
    } catch (error: any) {
        console.error('Error voting:', error);
        return { success: false, error: error.message };
    }
}

/**
 * Delete a poll (only creator can delete)
 */
export async function deletePoll(pollId: string): Promise<{ success: boolean; error?: string }> {
    try {
        const { error } = await supabase
            .from('thread_polls')
            .delete()
            .eq('id', pollId);

        if (error) {
            console.error('Error deleting poll:', error);
            return { success: false, error: error.message };
        }

        return { success: true };
    } catch (error: any) {
        console.error('Error deleting poll:', error);
        return { success: false, error: error.message };
    }
}

/**
 * Subscribe to real-time poll updates
 */
export function subscribeToPolls(
    threadRoomId: string,
    onInsert: (poll: ThreadPoll) => void,
    onDelete?: (pollId: string) => void
) {
    const channel = supabase
        .channel(`thread-polls-${threadRoomId}`)
        .on(
            'postgres_changes',
            {
                event: 'INSERT',
                schema: 'public',
                table: 'thread_polls',
                filter: `thread_room_id=eq.${threadRoomId}`,
            },
            (payload) => {
                onInsert(payload.new as ThreadPoll);
            }
        )
        .on(
            'postgres_changes',
            {
                event: 'DELETE',
                schema: 'public',
                table: 'thread_polls',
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
