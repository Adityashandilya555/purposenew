/**
import { logger } from './lib/logger';
 * Event Grouping Service
 * 
 * Handles similarity-based grouping of users into custom rooms.
 * Uses schema-driven comparison that adapts to each event's parameters.
 */

import { supabase } from './supabase';
import { EventSession, EventParamSchema, getEventParamSchema } from './eventService';
import { generateEmbedding } from './embeddingService';

// ============================================================================
// TYPES
// ============================================================================

export interface ThreadCustomRoom {
    id: string;
    thread_room_id: string;
    event_id: string | null;
    max_members: number;
    member_count: number;
    created_at: string;
}

export interface ThreadCustomRoomMember {
    id: string;
    custom_room_id: string;
    user_id: string;
    session_id: string | null;
    similarity_score: number;
    joined_at: string;
}

// ============================================================================
// EMBEDDING CACHE
// ============================================================================

// Cache embeddings to avoid repeated API calls
const embeddingCache = new Map<string, number[]>();

async function getEmbedding(text: string): Promise<number[]> {
    if (!text) return [];

    const cacheKey = text.substring(0, 100); // Use first 100 chars as key
    if (embeddingCache.has(cacheKey)) {
        return embeddingCache.get(cacheKey)!;
    }

    const embedding = await generateEmbedding(text);
    embeddingCache.set(cacheKey, embedding);
    return embedding;
}

// ============================================================================
// SIMILARITY CALCULATION
// ============================================================================

/**
 * Calculate cosine similarity between two vectors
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
    return denominator === 0 ? 0 : dotProduct / denominator;
}

/**
 * Compute similarity between two sessions based on param schema
 * Schema-driven: adapts to each event's parameters
 */
export async function computeSimilarity(
    sessionA: EventSession,
    sessionB: EventSession,
    schema: EventParamSchema[]
): Promise<number> {
    let score = 0;
    let totalWeight = 0;

    for (const param of schema) {
        const a = sessionA.extracted_params[param.param_key];
        const b = sessionB.extracted_params[param.param_key];

        if (!a || !b) continue;

        let similarity = 0;

        switch (param.param_type) {
            case 'categorical':
                // Exact match = 1, otherwise check for partial match
                if (String(a).toLowerCase() === String(b).toLowerCase()) {
                    similarity = 1;
                } else {
                    // Check if values share common words
                    const wordsA = String(a).toLowerCase().split(/\s+/);
                    const wordsB = String(b).toLowerCase().split(/\s+/);
                    const overlap = wordsA.filter(w => wordsB.includes(w)).length;
                    similarity = overlap > 0 ? 0.5 : 0;
                }
                break;

            case 'freetext':
                // Use embedding similarity
                const embA = await getEmbedding(String(a));
                const embB = await getEmbedding(String(b));
                similarity = cosineSimilarity(embA, embB);
                break;

            case 'scale':
                // Normalize distance
                const maxRange = param.scale_max || 5;
                similarity = 1 - Math.abs(Number(a) - Number(b)) / (maxRange - 1);
                break;
        }

        score += similarity * param.param_weight;
        totalWeight += param.param_weight;
    }

    return totalWeight > 0 ? score / totalWeight : 0;
}

/**
 * Compute similarity using embeddings directly (faster for large batches)
 */
export function computeEmbeddingSimilarity(
    embeddingA: number[] | null,
    embeddingB: number[] | null
): number {
    if (!embeddingA || !embeddingB) return 0;
    return cosineSimilarity(embeddingA, embeddingB);
}

// ============================================================================
// ROOM OPERATIONS
// ============================================================================

/**
 * Get all custom rooms for a thread
 */
export async function getThreadCustomRooms(
    threadRoomId: string
): Promise<ThreadCustomRoom[]> {
    const { data, error } = await supabase
        .from('thread_custom_rooms')
        .select('*')
        .eq('thread_room_id', threadRoomId)
        .order('created_at', { ascending: true });

    if (error) {
        console.error('Error fetching custom rooms:', error);
        return [];
    }

    return data || [];
}

/**
 * Get members of a custom room
 */
export async function getRoomMembers(
    customRoomId: string
): Promise<ThreadCustomRoomMember[]> {
    const { data, error } = await supabase
        .from('thread_custom_room_members')
        .select('*')
        .eq('custom_room_id', customRoomId);

    if (error) {
        console.error('Error fetching room members:', error);
        return [];
    }

    return data || [];
}

/**
 * Get rooms a user is a member of
 */
export async function getUserRooms(userId: string): Promise<ThreadCustomRoom[]> {
    const { data, error } = await supabase
        .from('thread_custom_room_members')
        .select('custom_room:thread_custom_rooms(*)')
        .eq('user_id', userId);

    if (error) {
        console.error('Error fetching user rooms:', error);
        return [];
    }

    return data?.map(d => d.custom_room as unknown as ThreadCustomRoom) || [];
}

/**
 * Create a new custom room
 */
export async function createCustomRoom(
    threadRoomId: string,
    eventId?: string
): Promise<ThreadCustomRoom | null> {
    const { data, error } = await supabase
        .from('thread_custom_rooms')
        .insert({
            thread_room_id: threadRoomId,
            event_id: eventId
        })
        .select()
        .single();

    if (error) {
        console.error('Error creating custom room:', error);
        return null;
    }

    return data;
}

/**
 * Add a member to a custom room
 */
export async function addMemberToRoom(
    customRoomId: string,
    userId: string,
    sessionId?: string,
    similarityScore: number = 0
): Promise<boolean> {
    const { error } = await supabase
        .from('thread_custom_room_members')
        .insert({
            custom_room_id: customRoomId,
            user_id: userId,
            session_id: sessionId,
            similarity_score: similarityScore
        });

    if (error) {
        console.error('Error adding member to room:', error);
        return false;
    }

    return true;
}

/**
 * Remove a member from a custom room
 */
export async function removeMemberFromRoom(
    customRoomId: string,
    userId: string
): Promise<boolean> {
    const { error } = await supabase
        .from('thread_custom_room_members')
        .delete()
        .eq('custom_room_id', customRoomId)
        .eq('user_id', userId);

    if (error) {
        console.error('Error removing member from room:', error);
        return false;
    }

    return true;
}

// ============================================================================
// MAIN GROUPING ALGORITHM
// ============================================================================

/**
 * Assign a user to the best custom room based on similarity
 */
export async function assignToCustomRoom(
    session: EventSession,
    threadRoomId: string,
    eventId: string
): Promise<ThreadCustomRoom | null> {
    try {
        // Get param schema for similarity calculation
        const schema = await getEventParamSchema(eventId);

        // Get all non-full rooms for this thread
        const rooms = await getThreadCustomRooms(threadRoomId);
        const availableRooms = rooms.filter(r => r.member_count < r.max_members);

        let bestRoom: ThreadCustomRoom | null = null;
        let bestScore = 0;

        // Find the room with highest average similarity to existing members
        for (const room of availableRooms) {
            const members = await getRoomMembers(room.id);

            if (members.length === 0) {
                // Empty room - potential candidate but prefer rooms with members
                if (!bestRoom) {
                    bestRoom = room;
                    bestScore = 0.1; // Low score for empty rooms
                }
                continue;
            }

            // Calculate average similarity to room members
            let totalSimilarity = 0;
            let count = 0;

            for (const member of members) {
                if (!member.session_id) continue;

                // Get member's session
                const { data: memberSession } = await supabase
                    .from('event_sessions')
                    .select('*')
                    .eq('id', member.session_id)
                    .single();

                if (!memberSession) continue;

                // Use embedding similarity if available (faster)
                if (session.embedding && memberSession.embedding) {
                    totalSimilarity += computeEmbeddingSimilarity(
                        session.embedding,
                        memberSession.embedding
                    );
                } else {
                    // Fall back to schema-driven similarity
                    totalSimilarity += await computeSimilarity(session, memberSession, schema);
                }
                count++;
            }

            const avgSimilarity = count > 0 ? totalSimilarity / count : 0;

            if (avgSimilarity > bestScore) {
                bestScore = avgSimilarity;
                bestRoom = room;
            }
        }

        // Create new room if no good match found
        const SIMILARITY_THRESHOLD = 0.5;
        if (!bestRoom || bestScore < SIMILARITY_THRESHOLD) {
            bestRoom = await createCustomRoom(threadRoomId, eventId);
        }

        if (!bestRoom) {
            console.error('Failed to find or create room');
            return null;
        }

        // Add user to room
        await addMemberToRoom(
            bestRoom.id,
            session.user_id,
            session.id,
            bestScore
        );

        return bestRoom;

    } catch (error) {
        console.error('Error assigning to custom room:', error);
        return null;
    }
}

/**
 * Rebalance rooms if some get too small or too large
 */
export async function rebalanceRooms(threadRoomId: string): Promise<void> {
    // TODO: Implement room rebalancing logic
    // For now, we rely on natural assignment
    logger.debug('Room rebalancing not yet implemented for thread:', threadRoomId);
}
