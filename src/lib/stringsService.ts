/**
 * Strings Service
 * 
 * Handles CRUD operations and real-time subscriptions for strings (shared insights).
 * Includes deterministic color generation based on user ID.
 */

import { supabase } from './supabase';
import { generateEmbedding, extractHashtags } from './embeddingService';
import { logger } from './logger';

// Color palette for user icons (matches the app's color scheme)
const USER_COLORS = [
    '#c084fc', // purple
    '#60a5fa', // blue
    '#4ade80', // green
    '#fb923c', // orange
    '#f472b6', // pink
    '#22d3ee', // cyan
    '#f87171', // red
    '#818cf8', // indigo
];

export interface StringData {
    id: string;
    user_id: string;
    title: string;
    content: string;
    room_id: string | null;
    created_at: string;
    // New fields for threading
    embedding?: number[];
    hashtags?: string[];
    thread_room_id?: string | null;
    // Joined from profiles
    profiles?: {
        full_name: string;
        avatar_url: string | null;
    };
}

/**
 * Generate a deterministic color for a user based on their ID.
 * No Gemini API needed - uses simple hash function.
 */
export function getUserColor(userId: string): string {
    const hash = userId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return USER_COLORS[hash % USER_COLORS.length];
}

// Adjectives and nouns for anonymous name generation
const ADJECTIVES = [
    'Curious', 'Wise', 'Bold', 'Calm', 'Bright',
    'Swift', 'Keen', 'Noble', 'Gentle', 'Brave',
    'Silent', 'Cosmic', 'Mystic', 'Serene', 'Vivid',
    'Lucid', 'Radiant', 'Mindful', 'Daring', 'Humble'
];

const NOUNS = [
    'Fox', 'Owl', 'Wolf', 'Bear', 'Hawk',
    'Dolphin', 'Phoenix', 'Panda', 'Lion', 'Eagle',
    'Raven', 'Tiger', 'Falcon', 'Deer', 'Lynx',
    'Otter', 'Crane', 'Heron', 'Sparrow', 'Sage'
];

/**
 * Generate a deterministic anonymous name for a user based on their ID.
 * Examples: "Curious Fox", "Wise Owl", "Bold Phoenix"
 */
export function getAnonymousName(userId: string): string {
    // Use different parts of the hash for adjective and noun
    const hash1 = userId.split('').reduce((acc, char, i) => acc + char.charCodeAt(0) * (i + 1), 0);
    const hash2 = userId.split('').reduce((acc, char, i) => acc + char.charCodeAt(0) * (i + 2), 0);

    const adjective = ADJECTIVES[hash1 % ADJECTIVES.length];
    const noun = NOUNS[hash2 % NOUNS.length];

    return `${adjective} ${noun}`;
}

/**
 * Create a new string (shared insight) with AI-generated embedding and hashtags
 * Automatically clusters into threads based on tag/embedding matching
 */
export async function createString(
    title: string,
    content: string,
    roomId?: string
): Promise<{ success: boolean; error?: string; data?: StringData }> {
    try {
        logger.debug('Creating string:', { title, content, roomId });

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            logger.error('createString: User not authenticated');
            return { success: false, error: 'User not authenticated' };
        }

        logger.debug('Creating string for user:', user.id);

        // Generate embedding and extract hashtags in parallel
        const fullContent = `${title}\n${content}`;
        let embedding: number[] | null = null;
        let hashtags: string[] = [];

        try {
            [embedding, hashtags] = await Promise.all([
                generateEmbedding(fullContent),
                extractHashtags(content)
            ]);
            logger.debug('Generated embedding and hashtags:', { hashtagsCount: hashtags.length });
        } catch (embeddingError) {
            console.warn('Failed to generate embedding/hashtags, proceeding without:', embeddingError);
        }

        // Find or create a thread for this string
        const threadRoomId = await findOrCreateThreadForString(hashtags, embedding, user.id);

        const { data, error } = await supabase
            .from('strings')
            .insert({
                user_id: user.id,
                title,
                content,
                room_id: roomId || null,
                embedding,
                hashtags,
                thread_room_id: threadRoomId,
            })
            .select()
            .single();

        if (error) {
            console.error('Error creating string:', error);
            return { success: false, error: error.message };
        }

        // If new thread was created, update its string_count
        if (threadRoomId) {
            await supabase.rpc('increment_thread_string_count', { thread_id: threadRoomId });
        }

        logger.debug('String created successfully:', data);
        return { success: true, data };
    } catch (error: any) {
        console.error('Error creating string:', error);
        return { success: false, error: error.message };
    }
}

/**
 * Fetch all strings for the feed (with author info)
 */
export async function fetchAllStrings(limit = 50): Promise<StringData[]> {
    try {
        logger.debug('Fetching all strings...');

        const { data, error } = await supabase
            .from('strings')
            .select(`
                *,
                profiles:user_id (
                    full_name,
                    avatar_url
                )
            `)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('Error fetching strings:', error);
            return [];
        }

        logger.debug('Fetched strings:', data);
        return data || [];
    } catch (error) {
        console.error('Error fetching strings:', error);
        return [];
    }
}

/**
 * Fetch strings by a specific user
 */
export async function fetchUserStrings(userId: string, limit = 50): Promise<StringData[]> {
    try {
        const { data, error } = await supabase
            .from('strings')
            .select(`
                *,
                profiles:user_id (
                    full_name,
                    avatar_url
                )
            `)
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('Error fetching user strings:', error);
            return [];
        }

        return data || [];
    } catch (error) {
        console.error('Error fetching user strings:', error);
        return [];
    }
}

/**
 * Delete a string (only owner can delete)
 */
export async function deleteString(stringId: string): Promise<{ success: boolean; error?: string }> {
    try {
        const { error } = await supabase
            .from('strings')
            .delete()
            .eq('id', stringId);

        if (error) {
            console.error('Error deleting string:', error);
            return { success: false, error: error.message };
        }

        return { success: true };
    } catch (error: any) {
        console.error('Error deleting string:', error);
        return { success: false, error: error.message };
    }
}

/**
 * Subscribe to real-time string updates for synchronous feed
 */
export function subscribeToStrings(
    onInsert: (newString: StringData) => void,
    onDelete?: (deletedId: string) => void
) {
    const channel = supabase
        .channel('strings-feed')
        .on(
            'postgres_changes',
            {
                event: 'INSERT',
                schema: 'public',
                table: 'strings',
            },
            async (payload) => {
                // Fetch the full string with profile info
                const { data } = await supabase
                    .from('strings')
                    .select(`
                        *,
                        profiles:user_id (
                            full_name,
                            avatar_url
                        )
                    `)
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
                table: 'strings',
            },
            (payload) => {
                if (onDelete && payload.old.id) {
                    onDelete(payload.old.id);
                }
            }
        )
        .subscribe();

    // Return unsubscribe function
    return () => {
        supabase.removeChannel(channel);
    };
}

/**
 * Find strings similar to a given string using vector similarity
 */
export async function findSimilarStrings(stringId: string, threshold = 0.75, limit = 10) {
    const { data, error } = await supabase.rpc('match_strings', {
        query_string_id: stringId,
        match_threshold: threshold,
        match_count: limit
    });

    if (error) throw error;
    return data;
}

/**
 * Get strings grouped by hashtag (for thread preview)
 */
export async function getStringsByHashtag(hashtag: string, roomId?: string) {
    const { data, error } = await supabase.rpc('find_strings_by_hashtag', {
        target_hashtag: hashtag,
        room_id: roomId || null,
        result_limit: 50
    });

    if (error) throw error;
    return data;
}

/**
 * Get unclustered strings for batch processing
 */
export async function getUnclusteredStrings(roomId?: string) {
    let query = supabase
        .from('strings')
        .select('id, title, content, hashtags, embedding')
        .is('thread_room_id', null)
        .not('embedding', 'is', null);

    if (roomId) {
        query = query.eq('room_id', roomId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

/**
 * Fetch strings that match any of the provided tags
 * Uses PostgreSQL array overlap - NO AI API calls needed
 * Results are anonymous (no profile info included)
 */
export async function fetchStringsByTags(
    tags: string[],
    excludeUserId?: string,
    limit = 20
): Promise<StringData[]> {
    try {
        if (!tags || tags.length === 0) {
            logger.debug('fetchStringsByTags: No tags provided');
            return [];
        }

        logger.debug('Fetching strings by tags:', tags);

        let query = supabase
            .from('strings')
            .select('id, title, content, hashtags, created_at, user_id, room_id, thread_room_id')
            .overlaps('hashtags', tags) // PostgreSQL array overlap operator
            .order('created_at', { ascending: false })
            .limit(limit);

        // Exclude current user's own strings
        if (excludeUserId) {
            query = query.neq('user_id', excludeUserId);
        }

        const { data, error } = await query;

        if (error) {
            logger.error('Error fetching strings by tags:', error);
            return [];
        }

        logger.debug(`Found ${data?.length || 0} matching strings`);
        return data || [];
    } catch (error) {
        logger.error('Error in fetchStringsByTags:', error);
        return [];
    }
}

/**
 * Count how many users have "related" to a string
 * (For future implementation of relate count display)
 */
export async function getStringRelateCount(stringId: string): Promise<number> {
    try {
        const { count, error } = await supabase
            .from('string_relates')
            .select('*', { count: 'exact', head: true })
            .eq('string_id', stringId);

        if (error) {
            // Table might not exist yet - return 0
            logger.debug('string_relates table may not exist:', error.message);
            return 0;
        }

        return count || 0;
    } catch {
        return 0;
    }
}

/**
 * Record that a user relates to a string
 */
export async function relateToString(
    userId: string,
    stringId: string
): Promise<{ success: boolean; error?: string }> {
    try {
        const { error } = await supabase
            .from('string_relates')
            .upsert({
                user_id: userId,
                string_id: stringId,
                related_at: new Date().toISOString()
            }, {
                onConflict: 'user_id,string_id'
            });

        if (error) {
            logger.error('Error relating to string:', error);
            return { success: false, error: error.message };
        }

        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

// ============================================================================
// THREAD CLUSTERING
// ============================================================================

const TAG_SIMILARITY_THRESHOLD = 0.5; // 50% tag overlap required
const EMBEDDING_SIMILARITY_THRESHOLD = 0.75; // Cosine similarity threshold for embeddings

/**
 * Calculate cosine similarity between two embedding vectors
 * Returns value between 0 (different) and 1 (identical)
 * Cost: $0 - uses pre-computed embeddings
 */
function cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length || a.length === 0) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
        dotProduct += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    if (denominator === 0) return 0;

    return dotProduct / denominator;
}

/**
 * Find an existing thread for this string or create one with another matching string.
 * Strategy: Stricter tag matching - requires multiple overlapping tags.
 * 
 * Matching criteria:
 * - Must have at least 2 overlapping tags, OR
 * - Must have 50%+ of the smaller tag set overlapping
 * 
 * @returns thread_room_id if found/created, null if no match
 */
export async function findOrCreateThreadForString(
    hashtags: string[],
    embedding: number[] | null,
    userId: string
): Promise<string | null> {
    try {
        console.log('[Clustering] Starting with:', { hashtags, userId, hasEmbedding: !!embedding });

        // Need at least 2 tags to enable clustering
        if (hashtags.length < 2 && !embedding) {
            console.log('[Clustering] Less than 2 hashtags, skipping clustering');
            return null;
        }

        // Step 1: Check if any existing thread has STRONG overlapping tags
        if (hashtags.length >= 2) {
            console.log('[Clustering] Step 1: Checking existing threads for strong match...');

            // Get all threads with any overlapping tags first
            const { data: candidateThreads, error: threadErr } = await supabase
                .from('thread_rooms')
                .select('id, primary_hashtags')
                .overlaps('primary_hashtags', hashtags)
                .limit(10);

            if (threadErr) console.error('[Clustering] Thread lookup error:', threadErr);

            if (candidateThreads && candidateThreads.length > 0) {
                // Find the thread with the BEST overlap (most matching tags)
                let bestMatch: { id: string; overlapCount: number } | null = null;

                for (const thread of candidateThreads) {
                    const threadTags = thread.primary_hashtags || [];
                    const overlapCount = hashtags.filter((tag: string) => threadTags.includes(tag)).length;
                    const minTagCount = Math.min(hashtags.length, threadTags.length);
                    const overlapRatio = overlapCount / minTagCount;

                    // Require at least 2 overlapping tags OR 50%+ overlap ratio
                    if (overlapCount >= 2 || overlapRatio >= 0.5) {
                        if (!bestMatch || overlapCount > bestMatch.overlapCount) {
                            bestMatch = { id: thread.id, overlapCount };
                        }
                    }
                }

                if (bestMatch) {
                    console.log('[Clustering] Found strongly matching thread:', bestMatch.id, 'with', bestMatch.overlapCount, 'overlapping tags');
                    return bestMatch.id;
                }
            }
            console.log('[Clustering] No existing thread with strong match');
        }

        // Step 2: Find a standalone string (no thread) with STRONG overlapping tags from ANOTHER user
        if (hashtags.length >= 2) {
            console.log('[Clustering] Step 2: Looking for matching standalone strings...');

            // Get candidates with any overlap (also fetch embedding for later fallback)
            const { data: candidateStrings, error: stringErr } = await supabase
                .from('strings')
                .select('id, title, hashtags, user_id, embedding')
                .is('thread_room_id', null)
                .neq('user_id', userId)
                .overlaps('hashtags', hashtags)
                .limit(20);

            if (stringErr) console.error('[Clustering] String lookup error:', stringErr);

            if (candidateStrings && candidateStrings.length > 0) {
                // Find the best match with strong overlap
                let bestMatch: { string: typeof candidateStrings[0]; overlapCount: number } | null = null;

                for (const str of candidateStrings) {
                    const strTags = str.hashtags || [];
                    const overlappingTags = hashtags.filter((tag: string) => strTags.includes(tag));
                    const overlapCount = overlappingTags.length;
                    const minTagCount = Math.min(hashtags.length, strTags.length);
                    const overlapRatio = overlapCount / minTagCount;

                    // Require at least 2 overlapping tags OR 50%+ overlap ratio
                    if (overlapCount >= 2 || (minTagCount >= 2 && overlapRatio >= 0.5)) {
                        if (!bestMatch || overlapCount > bestMatch.overlapCount) {
                            bestMatch = { string: str, overlapCount };
                        }
                    }
                }

                if (bestMatch) {
                    const match = bestMatch.string;
                    console.log('[Clustering] Found strong match:', match.id, 'with', bestMatch.overlapCount, 'overlapping tags');

                    // Find the overlapping tags for thread title
                    const matchTags = match.hashtags || [];
                    const overlappingTags = hashtags.filter((tag: string) => matchTags.includes(tag));
                    const combinedTags = [...new Set([...hashtags, ...matchTags])];

                    // Use the most common overlapping tag for title
                    const threadTitle = `Discussion: ${overlappingTags[0] || hashtags[0] || 'Shared Thoughts'}`;

                    const { data: newThread, error: threadError } = await supabase
                        .from('thread_rooms')
                        .insert({
                            title: threadTitle,
                            description: `Auto-created thread for people thinking alike (${overlappingTags.join(', ')})`,
                            primary_hashtags: combinedTags,
                            string_count: 2
                        })
                        .select('id')
                        .single();

                    if (threadError || !newThread) {
                        console.error('[Clustering] Failed to create thread:', threadError);
                        return null;
                    }

                    console.log('[Clustering] Thread created:', newThread.id);

                    // Link the other string to this new thread using RPC (bypasses RLS)
                    const { error: linkError } = await supabase.rpc('link_string_to_thread', {
                        p_string_id: match.id,
                        p_thread_room_id: newThread.id
                    });

                    if (linkError) {
                        console.error('[Clustering] Failed to link matched string:', linkError);
                    }

                    // Add both users to thread_memberships
                    await supabase.from('thread_memberships').upsert([
                        { thread_room_id: newThread.id, user_id: match.user_id, member_type: 'member' },
                        { thread_room_id: newThread.id, user_id: userId, member_type: 'member' }
                    ], { onConflict: 'thread_room_id,user_id' });

                    console.log('[Clustering] Thread setup complete:', newThread.id);
                    return newThread.id;
                }
            }
        }

        // Step 3: EMBEDDING FALLBACK - when tag matching fails, try semantic similarity
        // This catches semantically related strings with different tags (e.g., body-image topics)
        // Cost: $0 - uses pre-computed embeddings
        if (embedding && embedding.length > 0) {
            console.log('[Clustering] Step 3: Trying embedding similarity fallback...');

            // Get strings with embeddings from other users that aren't in threads yet
            const { data: candidateStrings, error: embeddingErr } = await supabase
                .from('strings')
                .select('id, title, hashtags, user_id, embedding')
                .is('thread_room_id', null)
                .neq('user_id', userId)
                .not('embedding', 'is', null)
                .limit(50);

            if (embeddingErr) console.error('[Clustering] Embedding lookup error:', embeddingErr);

            if (candidateStrings && candidateStrings.length > 0) {
                let bestMatch: { string: typeof candidateStrings[0]; similarity: number } | null = null;

                for (const str of candidateStrings) {
                    if (!str.embedding || str.embedding.length === 0) continue;

                    const similarity = cosineSimilarity(embedding, str.embedding);

                    if (similarity >= EMBEDDING_SIMILARITY_THRESHOLD) {
                        if (!bestMatch || similarity > bestMatch.similarity) {
                            bestMatch = { string: str, similarity };
                        }
                    }
                }

                if (bestMatch) {
                    const match = bestMatch.string;
                    console.log('[Clustering] Found semantically similar string:', match.id, 'similarity:', bestMatch.similarity.toFixed(3));

                    // Use combined tags for the thread
                    const matchTags = match.hashtags || [];
                    const combinedTags = [...new Set([...hashtags, ...matchTags])];
                    const overlappingTags = hashtags.filter((tag: string) => matchTags.includes(tag));

                    const threadTitle = overlappingTags.length > 0
                        ? `Discussion: ${overlappingTags[0]}`
                        : `Discussion: ${hashtags[0] || 'Similar Experiences'}`;

                    const { data: newThread, error: threadError } = await supabase
                        .from('thread_rooms')
                        .insert({
                            title: threadTitle,
                            description: 'Auto-created thread for people with similar experiences',
                            primary_hashtags: combinedTags,
                            string_count: 2
                        })
                        .select('id')
                        .single();

                    if (threadError || !newThread) {
                        console.error('[Clustering] Failed to create thread:', threadError);
                        return null;
                    }

                    console.log('[Clustering] Thread created via embedding:', newThread.id);

                    // Link the matched string to this new thread using RPC (bypasses RLS)
                    const { error: linkError } = await supabase.rpc('link_string_to_thread', {
                        p_string_id: match.id,
                        p_thread_room_id: newThread.id
                    });

                    if (linkError) {
                        console.error('[Clustering] Failed to link matched string:', linkError);
                    }

                    await supabase.from('thread_memberships').upsert([
                        { thread_room_id: newThread.id, user_id: match.user_id, member_type: 'member' },
                        { thread_room_id: newThread.id, user_id: userId, member_type: 'member' }
                    ], { onConflict: 'thread_room_id,user_id' });

                    console.log('[Clustering] Thread setup complete:', newThread.id);
                    return newThread.id;
                }
            }
            console.log('[Clustering] No embedding matches found above threshold', EMBEDDING_SIMILARITY_THRESHOLD);
        }

        console.log('[Clustering] No match found, string stays standalone');
        return null;

    } catch (error) {
        console.error('[Clustering] Error:', error);
        return null;
    }
}


/**
 * Fetch threads ranked by how many tags overlap with user's session tags.
 * More overlapping tags = higher rank.
 * 
 * @param sessionTags - Tags from user's current conversation session
 * @param limit - Max threads to return
 */
export async function fetchThreadsRankedByTags(
    sessionTags: string[],
    limit: number = 20
): Promise<{ id: string; title: string; description: string; string_count: number; primary_hashtags: string[]; match_score: number }[]> {
    try {
        if (sessionTags.length === 0) {
            // No session tags, return by recency
            const { data } = await supabase
                .from('thread_rooms')
                .select('id, title, description, string_count, primary_hashtags')
                .order('created_at', { ascending: false })
                .limit(limit);

            return (data || []).map(t => ({ ...t, match_score: 0 }));
        }

        // Fetch all threads (we'll rank client-side for now)
        // TODO: Move to SQL function for performance at scale
        const { data: threads } = await supabase
            .from('thread_rooms')
            .select('id, title, description, string_count, primary_hashtags')
            .limit(100);

        if (!threads) return [];

        // Calculate match score for each thread
        const ranked = threads.map(thread => {
            const threadTags = thread.primary_hashtags || [];
            const overlap = threadTags.filter((tag: string) => sessionTags.includes(tag));
            return {
                ...thread,
                match_score: overlap.length
            };
        });

        // Sort by match_score (desc), then by string_count (desc)
        ranked.sort((a, b) => {
            if (b.match_score !== a.match_score) return b.match_score - a.match_score;
            return (b.string_count || 0) - (a.string_count || 0);
        });

        return ranked.slice(0, limit);

    } catch (error) {
        logger.error('[Threading] Error fetching ranked threads:', error);
        return [];
    }
}
