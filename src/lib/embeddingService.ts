/**
 * Embedding Service
 * 
 * Handles AI embedding generation and hashtag extraction using Gemini API.
 * Uses text-embedding-004 for 768-dimensional embeddings.
 * Free tier: 1,500 requests/day
 * 
 * OPTIMIZATION: Includes batch embedding support to reduce API overhead
 */

import { genAI } from './ai/client';
import { logger } from './logger';

// ============================================================================
// BATCH EMBEDDING QUEUE
// ============================================================================

interface EmbeddingQueueItem {
    content: string;
    resolve: (value: number[]) => void;
    reject: (error: Error) => void;
}

const embeddingQueue: EmbeddingQueueItem[] = [];
let batchTimeout: ReturnType<typeof setTimeout> | null = null;
const BATCH_DELAY_MS = 50; // Collect requests for 50ms then batch

/**
 * Generate embedding with batching support
 * Collects requests for BATCH_DELAY_MS before processing together
 */
export async function generateEmbeddingBatched(content: string): Promise<number[]> {
    return new Promise((resolve, reject) => {
        embeddingQueue.push({ content, resolve, reject });

        if (!batchTimeout) {
            batchTimeout = setTimeout(processEmbeddingBatch, BATCH_DELAY_MS);
        }
    });
}

/**
 * Process all queued embedding requests
 */
async function processEmbeddingBatch(): Promise<void> {
    batchTimeout = null;
    const batch = embeddingQueue.splice(0);

    if (batch.length === 0) return;

    logger.debug(`Processing embedding batch of ${batch.length} items`);

    // Process all at once using Promise.allSettled
    const results = await Promise.all(
        batch.map(async (item) => {
            try {
                const result = await generateEmbedding(item.content);
                return { success: true as const, result };
            } catch (error) {
                return { success: false as const, error: error as Error };
            }
        })
    );

    // Resolve/reject each promise
    results.forEach((result, i) => {
        if (result.success) {
            batch[i].resolve(result.result);
        } else {
            batch[i].reject(result.error);
        }
    });

    logger.debug(`Embedding batch completed`);
}

// ============================================================================
// CORE EMBEDDING FUNCTIONS
// ============================================================================

/**
 * Generate embedding for text content using Gemini
 * Uses text-embedding-004 model (768 dimensions)
 * Free tier: 1,500 requests/day
 */
export async function generateEmbedding(content: string): Promise<number[]> {
    if (!genAI) {
        throw new Error('Embedding service not configured: missing API key');
    }
    try {
        const model = genAI.getGenerativeModel({ model: "text-embedding-004" });
        const result = await model.embedContent(content);
        return result.embedding.values;
    } catch (error) {
        console.error("Error generating embedding:", error);
        throw error;
    }
}

/**
 * Extract relevant hashtags from content using Gemini
 */
export async function extractHashtags(content: string): Promise<string[]> {
    if (!genAI) {
        console.warn('Hashtag extraction skipped: embedding service not configured');
        return [];
    }
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });

        const prompt = `Extract 2-5 relevant topic hashtags from this text. 
Return ONLY a JSON array of lowercase hashtags without the # symbol.
Example output: ["entrepreneurship", "work-life-balance", "burnout"]

Text: "${content}"

JSON array:`;

        const result = await model.generateContent(prompt);
        const response = result.response.text().trim();

        // Parse JSON array from response
        const jsonMatch = response.match(/\[.*\]/s);
        if (jsonMatch) {
            const hashtags = JSON.parse(jsonMatch[0]);
            return hashtags.map((tag: string) =>
                tag.toLowerCase().replace(/[^a-z0-9-]/g, '')
            ).filter((tag: string) => tag.length > 0);
        }

        return [];
    } catch (error) {
        console.error("Error extracting hashtags:", error);
        return [];
    }
}

/**
 * Generate a thread title based on sample strings
 */
export async function generateThreadTitle(sampleContents: string[]): Promise<string> {
    if (!genAI) {
        console.warn('Thread title generation skipped: embedding service not configured');
        return "Community Discussion";
    }
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });

        const prompt = `These user posts discuss similar topics:

${sampleContents.slice(0, 3).map((c, i) => `${i + 1}. "${c.slice(0, 200)}..."`).join('\n')}

Generate a concise, engaging thread title (5-8 words) that captures the common theme.
Return ONLY the title, no quotes or explanation.`;

        const result = await model.generateContent(prompt);
        return result.response.text().trim().replace(/^["']|["']$/g, '');
    } catch (error) {
        console.error("Error generating thread title:", error);
        return "Community Discussion";
    }
}
