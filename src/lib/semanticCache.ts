/**
 * Semantic Cache
 * 
 * Caches greeting responses for quick retrieval.
 */

interface CacheEntry {
    response: string;
    timestamp: number;
}

// In-memory cache for greetings (per persona)
const greetingCache: Map<string, CacheEntry> = new Map();

// Cache TTL: 1 hour
const CACHE_TTL = 60 * 60 * 1000;

/**
 * Check if the current message is a greeting pattern
 */
export function isGreetingPattern(
    messages: Array<{ role: string; content: string }>,
    turnCount: number
): boolean {
    // Only first turn could be a greeting
    if (turnCount > 0 || messages.length > 1) {
        return false;
    }

    const lastMessage = messages[messages.length - 1];
    if (!lastMessage || lastMessage.role !== 'user') {
        return false;
    }

    const content = lastMessage.content.toLowerCase().trim();
    const greetingPatterns = [
        /^(hi|hello|hey|howdy|greetings|yo|sup)[\s!.,]*$/i,
        /^(hi|hello|hey)\s+(there|everyone|all)[\s!.,]*$/i,
        /^good\s+(morning|afternoon|evening|day)[\s!.,]*$/i,
        /^what'?s?\s+up[\s!?.,]*$/i,
    ];

    return greetingPatterns.some(pattern => pattern.test(content));
}

/**
 * Get cached greeting response for a persona
 */
export function getCachedGreeting(personaId: string): string | null {
    const entry = greetingCache.get(personaId);
    if (!entry) {
        return null;
    }

    // Check if cache is still valid
    if (Date.now() - entry.timestamp > CACHE_TTL) {
        greetingCache.delete(personaId);
        return null;
    }

    return entry.response;
}

/**
 * Cache a greeting response for a persona
 */
export function cacheGreeting(personaId: string, response: string): void {
    greetingCache.set(personaId, {
        response,
        timestamp: Date.now()
    });
}

/**
 * Clear all greeting caches
 */
export function clearGreetingCache(): void {
    greetingCache.clear();
}
