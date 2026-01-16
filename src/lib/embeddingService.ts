/**
 * Embedding Service
 * 
 * Handles AI embedding generation and hashtag extraction.
 * NOTE: Gemini AI has been removed - functions return placeholders/stubs.
 */

import { logger } from './logger';

// ============================================================================
// STUB IMPLEMENTATIONS - Gemini AI has been removed
// ============================================================================

/**
 * Generate embedding with batching support
 * Returns empty array since AI has been removed
 */
export async function generateEmbeddingBatched(_content: string): Promise<number[]> {
    logger.debug('Embedding generation skipped - AI has been removed');
    return [];
}

/**
 * Generate embedding for text content
 * Returns empty array since AI has been removed
 */
export async function generateEmbedding(_content: string): Promise<number[]> {
    logger.debug('Embedding generation skipped - AI has been removed');
    return [];
}

/**
 * Extract relevant hashtags from content
 * Uses simple keyword extraction since AI has been removed
 */
export async function extractHashtags(content: string): Promise<string[]> {
    // Simple fallback: extract words that look like hashtags
    const words = content.toLowerCase().split(/\s+/);
    const hashtags = words
        .filter(word => word.length > 3 && word.length < 20)
        .filter(word => /^[a-z][a-z0-9-]+$/.test(word))
        .slice(0, 5);
    return [...new Set(hashtags)];
}

/**
 * Generate a thread title based on sample strings
 * Returns placeholder since AI has been removed
 */
export async function generateThreadTitle(_sampleContents: string[]): Promise<string> {
    return "Community Discussion";
}
