/**
 * AI Request Manager
 * 
 * Manages AI API requests with rate limiting, retries, and error handling.
 */

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;
const RATE_LIMIT_DELAY_MS = 500;

// Simple in-memory request queue
let lastRequestTime = 0;

// Simple in-memory cache
const responseCache: Map<string, { response: string; timestamp: number }> = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Execute an AI request with rate limiting, caching, and retries
 * 
 * @param cacheKey - Optional cache key (null to skip caching)
 * @param requestFn - The async function that makes the AI request
 * @param options - Optional retry configuration
 */
export async function executeAIRequest<T>(
    cacheKey: string | null,
    requestFn: () => Promise<T>,
    options?: {
        maxRetries?: number;
        retryDelay?: number;
    }
): Promise<T> {
    // Check cache first
    if (cacheKey) {
        const cached = responseCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
            return cached.response as T;
        }
    }

    const maxRetries = options?.maxRetries ?? MAX_RETRIES;
    const retryDelay = options?.retryDelay ?? RETRY_DELAY_MS;

    // Simple rate limiting - ensure minimum delay between requests
    const now = Date.now();
    const timeSinceLastRequest = now - lastRequestTime;
    if (timeSinceLastRequest < RATE_LIMIT_DELAY_MS) {
        await new Promise(resolve => setTimeout(resolve, RATE_LIMIT_DELAY_MS - timeSinceLastRequest));
    }

    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            lastRequestTime = Date.now();
            const result = await requestFn();

            // Cache the result if cacheKey provided
            if (cacheKey && typeof result === 'string') {
                responseCache.set(cacheKey, { response: result, timestamp: Date.now() });
            }

            return result;
        } catch (error) {
            lastError = error as Error;
            console.warn(`AI request failed (attempt ${attempt + 1}/${maxRetries}):`, error);

            // Don't retry on non-retryable errors
            if (isNonRetryableError(error)) {
                throw error;
            }

            // Wait before retrying
            if (attempt < maxRetries - 1) {
                await new Promise(resolve => setTimeout(resolve, retryDelay * (attempt + 1)));
            }
        }
    }

    throw lastError || new Error('AI request failed after max retries');
}

/**
 * Check if an error should not be retried
 */
function isNonRetryableError(error: unknown): boolean {
    if (error instanceof Error) {
        const message = error.message.toLowerCase();
        // Don't retry on API key errors, safety blocks, etc.
        return (
            message.includes('api key') ||
            message.includes('invalid') ||
            message.includes('safety') ||
            message.includes('blocked')
        );
    }
    return false;
}

/**
 * Clear the response cache
 */
export function clearAICache(): void {
    responseCache.clear();
}
