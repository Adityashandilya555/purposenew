/**
 * Conversation Compressor
 * 
 * Compresses long conversation histories while preserving key user quotes.
 */

export interface ConversationMessage {
    role: 'user' | 'assistant';
    content: string;
}

export interface CompressedConversation {
    summary: string;
    keyUserQuotes: string[];
    recentMessages: ConversationMessage[];
}

/**
 * Check if history should be compressed
 */
export function shouldCompressHistory(
    messages: ConversationMessage[],
    threshold: number = 10
): boolean {
    return messages.length > threshold;
}

/**
 * Extract key quotes from user messages
 */
function extractKeyQuotes(messages: ConversationMessage[], maxQuotes: number = 5): string[] {
    const userMessages = messages.filter(m => m.role === 'user');
    const quotes: string[] = [];

    for (const msg of userMessages) {
        // Look for emotionally significant phrases
        const content = msg.content;

        // Check for first-person statements that reveal intent/emotion
        const firstPersonMatch = content.match(/I\s+(feel|think|want|need|believe|struggle|love|hate|fear)[^.!?]*[.!?]/gi);
        if (firstPersonMatch) {
            quotes.push(...firstPersonMatch.slice(0, 2));
        }

        // Check for questions that reveal what user is seeking
        const questionMatch = content.match(/(?:How|Why|What|Should|Can)[^?]*\?/gi);
        if (questionMatch && quotes.length < maxQuotes) {
            quotes.push(questionMatch[0]);
        }
    }

    return quotes.slice(0, maxQuotes);
}

/**
 * Compress conversation history
 */
export function compressConversationHistory(
    messages: ConversationMessage[],
    keepRecent: number = 6
): CompressedConversation {
    if (messages.length <= keepRecent) {
        return {
            summary: '',
            keyUserQuotes: [],
            recentMessages: messages
        };
    }

    const olderMessages = messages.slice(0, -keepRecent);
    const recentMessages = messages.slice(-keepRecent);

    // Extract key quotes from older messages
    const keyUserQuotes = extractKeyQuotes(olderMessages);

    // Build a summary of the older conversation
    const topics = new Set<string>();
    for (const msg of olderMessages) {
        // Simple topic extraction - look for key nouns
        const words = msg.content.toLowerCase().split(/\s+/);
        for (const word of words) {
            if (word.length > 5 && !['about', 'would', 'could', 'should', 'because'].includes(word)) {
                topics.add(word);
            }
        }
    }

    const summary = `Earlier in conversation: User discussed ${Array.from(topics).slice(0, 5).join(', ')}. ${olderMessages.length} messages compressed.`;

    return {
        summary,
        keyUserQuotes,
        recentMessages
    };
}

/**
 * Format compressed history for prompt
 */
export function formatCompressedHistoryForPrompt(
    compressed: CompressedConversation
): { summary: string; messages: ConversationMessage[] } {
    let summaryPart = '';

    if (compressed.summary) {
        summaryPart += `[CONVERSATION CONTEXT]\n${compressed.summary}\n`;
    }

    if (compressed.keyUserQuotes.length > 0) {
        summaryPart += `\n[KEY USER QUOTES]\n${compressed.keyUserQuotes.map(q => `- "${q}"`).join('\n')}\n`;
    }

    return {
        summary: summaryPart,
        messages: compressed.recentMessages
    };
}
