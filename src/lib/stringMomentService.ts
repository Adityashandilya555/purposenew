/**
 * String Moment Service
 * 
 * Creates Strings from detected "fracture moments" in conversations.
 * Auto-clusters into threads based on:
 * 1. Tag overlap (free - uses AI-detected tags from conversation)
 * 2. Embedding similarity (near-free - improves semantic matching)
 * 
 * NO extra AI calls for tag extraction - uses tags already detected in conversation.
 */

import { supabase } from './supabase';
import { generateEmbedding } from './embeddingService';
import { logger } from './logger';
import { getPersonaName } from './personaConfigs';
import { findOrCreateThreadForString } from './stringsService';

/**
 * Data structure for a detected string moment
 */
export interface StringMomentData {
    ownerPersonaId: string;
    ownerPersonaName: string;
    triggerQuote: string;
    suggestedTitle: string;
    tags: string[]; // Tags from AI - already detected during conversation, no extra cost
    conversationContext: string;
    createdAt: Date;
}

/**
 * User edits applied to a string moment before creation
 */
export interface StringMomentEdits {
    title?: string;
    tags?: string[];
    additionalThought?: string;
}

/**
 * Result of string creation
 */
export interface CreateStringResult {
    stringId: string | null;
    threadRoomId: string | null;
    success: boolean;
    error?: string;
}

/**
 * Create a String from a detected moment
 * 
 * Flow:
 * 1. Use AI-detected tags (from stringMoment.tags) - $0 extra cost
 * 2. Generate embedding for semantic matching - ~$0.00001
 * 3. Find or create thread via tag/embedding match
 * 4. Save string with thread_room_id
 */
export async function createStringFromMoment(
    userId: string,
    momentData: StringMomentData,
    userEdits: StringMomentEdits = {}
): Promise<CreateStringResult> {
    try {
        console.log('[stringMomentService] === CREATING STRING ===');
        console.log('[stringMomentService] Tags from AI:', momentData.tags);
        console.log('[stringMomentService] UserId:', userId);

        // 1. Merge user edits with AI suggestions
        const title = userEdits.title || momentData.suggestedTitle;
        const content = userEdits.additionalThought
            ? `${momentData.triggerQuote}\n\n---\n\n${userEdits.additionalThought}`
            : momentData.triggerQuote;

        // 2. Use tags from AI (already detected - no extra API call)
        //    User can edit these via userEdits.tags
        const hashtags = (userEdits.tags || momentData.tags)
            .map(t => t.replace('#', '').toLowerCase())
            .slice(0, 10);

        // Validate
        if (!title || title.length < 3) {
            return { stringId: null, threadRoomId: null, success: false, error: 'Title too short' };
        }
        if (!content || content.length < 10) {
            return { stringId: null, threadRoomId: null, success: false, error: 'Content too short' };
        }

        // 3. Generate embedding for semantic matching (optional, ~$0.00001)
        let embedding: number[] | null = null;
        try {
            embedding = await generateEmbedding(`${title}\n${content}`);
        } catch (err) {
            logger.warn('[stringMomentService] Embedding failed, continuing with tags only');
        }

        // 4. Find or create thread based on tags + embedding
        const threadRoomId = await findOrCreateThreadForString(hashtags, embedding, userId);
        logger.debug('[stringMomentService] Thread result:', { threadRoomId });

        // 5. Insert string
        const { data, error } = await supabase
            .from('strings')
            .insert({
                user_id: userId,
                title,
                content,
                hashtags,
                embedding,
                thread_room_id: threadRoomId,
            })
            .select('id')
            .single();

        if (error) {
            logger.error('[stringMomentService] Insert failed:', error);
            return { stringId: null, threadRoomId: null, success: false, error: error.message };
        }

        // 6. If thread was created/joined, add user to membership
        if (threadRoomId) {
            await supabase.from('thread_memberships').upsert({
                thread_room_id: threadRoomId,
                user_id: userId,
                member_type: 'member'
            }, { onConflict: 'thread_room_id,user_id' });
        }

        logger.debug('[stringMomentService] Success:', { stringId: data.id, threadRoomId });
        return { stringId: data.id, threadRoomId, success: true };

    } catch (error) {
        logger.error('[stringMomentService] Error:', error);
        return {
            stringId: null,
            threadRoomId: null,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
        };
    }
}

/**
 * Format a string moment for preview
 */
export function formatStringPreview(momentData: StringMomentData): string {
    return [
        `## "${momentData.suggestedTitle}"`,
        '',
        `> ${momentData.triggerQuote}`,
        '',
        momentData.tags.length > 0 ? `Tags: ${momentData.tags.join(' ')}` : '',
        '',
        `_Captured while talking with ${momentData.ownerPersonaName}_`
    ].filter(Boolean).join('\n');
}

/**
 * Build StringMomentData from AI response
 */
export function buildStringMomentData(
    stringMoment: {
        ownerPersonaId: string | null;
        triggerQuote: string | null;
        suggestedTitle: string | null;
        tags: string[];
    },
    fallbackPersonaId: string,
    conversationMessages: Array<{ role: string; content: string }>
): StringMomentData {
    const ownerPersonaId = stringMoment.ownerPersonaId || fallbackPersonaId;

    return {
        ownerPersonaId,
        ownerPersonaName: getPersonaName(ownerPersonaId),
        triggerQuote: stringMoment.triggerQuote || '',
        suggestedTitle: stringMoment.suggestedTitle || 'A moment of clarity',
        tags: stringMoment.tags || [],
        conversationContext: JSON.stringify(conversationMessages.slice(-5)),
        createdAt: new Date()
    };
}

/**
 * Validate string moment has enough content
 */
export function isValidStringMoment(momentData: Partial<StringMomentData>): boolean {
    return !!(
        momentData.triggerQuote &&
        momentData.triggerQuote.length >= 10 &&
        momentData.suggestedTitle &&
        momentData.suggestedTitle.length >= 3
    );
}
