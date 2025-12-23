/**
 * Multi-Voice AI Service
 * 
 * Generates multi-voice responses where a primary persona can channel
 * other personas' perspectives through interjections.
 * 
 * OPTIMIZATION: Uses semantic caching for greetings and conversation
 * compression with key quote extraction for long conversations.
 */

import { genAI, MODELS } from './ai/client';
import { getRelevantInterjectors, getPersonaName, PERSONA_CONFIGS } from './personaConfigs';
import { buildMultiVoicePrompt } from './multiVoicePrompt';
import { executeAIRequest } from './aiRequestManager';
import { ConversationState, MultiVoiceResponse, PersonaPerspective } from '../types/multiVoice';
import { logger } from './logger';
import {
    getCachedGreeting,
    cacheGreeting,
    isGreetingPattern
} from './semanticCache';
import {
    compressConversationHistory,
    formatCompressedHistoryForPrompt,
    shouldCompressHistory,
    type ConversationMessage as CompressorMessage
} from './conversationCompressor';

if (!genAI) {
    console.warn('Multi-voice AI will not work: AI client not configured.');
}

/**
 * Message type for conversation history
 */
export interface ConversationMessage {
    role: 'user' | 'assistant';
    content: string;
}

/**
 * Extract inline interjections from text content
 * Looks for patterns like "Aisha: message" or "**Aisha:** message" embedded in the response
 */
function extractInlineInterjections(
    content: string,
    primaryPersonaId: string
): { cleanedContent: string; interjections: PersonaPerspective[] } {
    const allPersonas = ['Kai', 'Priya', 'Marcus', 'Aisha', 'Javi', 'Nadia', 'Sage', 'Zain', 'Luna', 'Dev'];
    const primaryName = getPersonaName(primaryPersonaId);
    const interjections: PersonaPerspective[] = [];
    let cleanedContent = content;

    for (const name of allPersonas) {
        // Skip the primary persona - their content stays in the main message
        if (name.toLowerCase() === primaryName.toLowerCase()) continue;

        // Pattern 1: **Name:** message (at start of line or after newline)
        const boldPattern = new RegExp(`(?:^|\\n)\\*\\*${name}:\\*\\*\\s*([^\\n]+(?:\\n(?![A-Z][a-z]+:)[^\\n]+)*)`, 'gi');
        // Pattern 2: Name: message (at start of line or after newline)  
        const simplePattern = new RegExp(`(?:^|\\n)${name}:\\s*([^\\n]+(?:\\n(?![A-Z][a-z]+:)[^\\n]+)*)`, 'gi');
        // Pattern 3: *Name* · reason\nmessage
        const italicPattern = new RegExp(`(?:^|\\n)\\*${name}\\*\\s*·?\\s*([^\\n]+)`, 'gi');

        const patterns = [boldPattern, simplePattern, italicPattern];

        for (const pattern of patterns) {
            let match;
            while ((match = pattern.exec(content)) !== null) {
                const interjectionText = match[1]?.trim();
                if (interjectionText && interjectionText.length > 10) {
                    // Found an interjection - extract it
                    const personaId = name.toLowerCase();

                    // Avoid duplicates
                    if (!interjections.some(i => i.personaId === personaId)) {
                        interjections.push({
                            personaId,
                            personaName: name,
                            message: interjectionText,
                            relevanceReason: 'Related perspective',
                            weight: 'interjection'
                        });
                    }

                    // Remove this interjection from the main content
                    cleanedContent = cleanedContent.replace(match[0], '\n').trim();
                }
            }
        }
    }

    return { cleanedContent, interjections: interjections.slice(0, 2) }; // Max 2 interjections
}

/**
 * Create a fallback MultiVoiceResponse when parsing fails
 * Attempts to extract message from raw content if it looks like JSON
 * Also handles plain text format when AI returns markdown instead of JSON
 * Now also extracts inline interjections as proper structured data
 */
function createFallbackResponse(
    primaryPersonaId: string,
    content: string
): MultiVoiceResponse {
    const personaName = getPersonaName(primaryPersonaId);
    let message = content;
    let extractedInterjections: PersonaPerspective[] = [];

    // Check if content looks like JSON
    if (content.trim().startsWith('{')) {
        try {
            const json = JSON.parse(content);
            // Try to get the message from the expected structure
            if (json.primaryResponse?.message) {
                message = json.primaryResponse.message;
            } else if (typeof json.message === 'string') {
                message = json.message;
            }
        } catch {
            // If parsing fails, still try a regex approach
            const messageMatch = content.match(/"message"\s*:\s*"([^"]+(?:\\.[^"]*)*)"/);
            if (messageMatch && messageMatch[1]) {
                message = messageMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
            }
        }
    } else {
        // Plain text format - extract inline interjections first
        const extracted = extractInlineInterjections(content, primaryPersonaId);
        message = extracted.cleanedContent;
        extractedInterjections = extracted.interjections;

        // Clean up remaining formatting
        message = message
            // Remove any remaining **Name:** patterns
            .replace(/\*\*\w+:\*\*\s*/g, '')
            // Remove trailing "Now continuing with X" phrases
            .replace(/Now continuing with \w+\.?$/gi, '')
            .trim();
    }

    // Final cleanup: strip any remaining persona prefix from the message
    message = stripPersonaPrefixFromText(message, personaName);

    return {
        primaryResponse: {
            personaId: primaryPersonaId,
            personaName: personaName,
            message: message
        },
        interjections: extractedInterjections,
        kaiGuidance: null,
        stringMoment: null,
        forcedHandoff: null
    };
}

/**
 * Strip persona name prefix from any text (standalone helper)
 */
function stripPersonaPrefixFromText(text: string, personaName: string): string {
    // All known persona names for stripping
    const allPersonas = ['Kai', 'Priya', 'Marcus', 'Aisha', 'Javi', 'Nadia', 'Sage', 'Zain', 'Luna', 'Dev'];

    let cleaned = text;
    for (const name of allPersonas) {
        // Remove patterns like "Name:", "**Name:**", "Name ·", etc.
        cleaned = cleaned
            .replace(new RegExp(`^\\*\\*${name}:\\*\\*\\s*`, 'gi'), '')
            .replace(new RegExp(`^\\*${name}\\*:\\s*`, 'gi'), '')
            .replace(new RegExp(`^${name}:\\s*[""]?`, 'gi'), '')
            .replace(new RegExp(`^${name}\\s*·\\s*`, 'gi'), '')
            .replace(new RegExp(`\\n\\*\\*${name}:\\*\\*\\s*`, 'gi'), '\n')
            .replace(new RegExp(`\\n${name}:\\s*`, 'gi'), '\n');
    }
    return cleaned.trim();
}

/**
 * Extract JSON from a response that might have markdown code blocks
 */
function extractJSON(text: string): string {
    // Try to find JSON in code blocks first
    const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) {
        return codeBlockMatch[1].trim();
    }

    // Try to find raw JSON object
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
        return jsonMatch[0];
    }

    return text.trim();
}

/**
 * Validate that a parsed object has the required MultiVoiceResponse structure
 */
function validateMultiVoiceResponse(obj: unknown): obj is MultiVoiceResponse {
    if (!obj || typeof obj !== 'object') return false;

    const response = obj as Record<string, unknown>;

    // Check primaryResponse exists and has required fields
    if (!response.primaryResponse || typeof response.primaryResponse !== 'object') {
        return false;
    }

    const primary = response.primaryResponse as Record<string, unknown>;
    if (typeof primary.personaId !== 'string' ||
        typeof primary.personaName !== 'string' ||
        typeof primary.message !== 'string') {
        return false;
    }

    // interjections must be an array (can be empty)
    if (!Array.isArray(response.interjections)) {
        return false;
    }

    return true;
}

/**
 * Strip persona name prefixes from message content
 * AI sometimes adds "Zain:", "**Kai:**", etc. to the beginning
 */
function stripPersonaPrefix(message: string, personaName: string): string {
    // Remove patterns like "Zain:", "**Zain:**", "*Zain*:", "Zain -", "Zain: \"", etc.
    const patterns = [
        new RegExp(`^\\*\\*${personaName}:\\*\\*\\s*`, 'i'),  // **Zain:**
        new RegExp(`^\\*${personaName}\\*:\\s*`, 'i'),        // *Zain*:
        new RegExp(`^${personaName}:\\s*[""]?`, 'i'),         // Zain: or Zain: "
        new RegExp(`^${personaName}\\s*[-–—]\\s*`, 'i'),      // Zain - or Zain –
        new RegExp(`^[""]?${personaName}[""]?:\\s*`, 'i'),    // "Zain": or Zain:
    ];

    let cleaned = message;
    for (const pattern of patterns) {
        cleaned = cleaned.replace(pattern, '');
    }
    // Also remove trailing close quote if we stripped an opening quote
    if (cleaned.endsWith('"') && !cleaned.includes('"')) {
        cleaned = cleaned.slice(0, -1);
    }
    return cleaned.trim();
}

/**
 * Parse and validate the AI response into a MultiVoiceResponse
 */
export function parseMultiVoiceResponse(
    responseText: string,
    primaryPersonaId: string
): MultiVoiceResponse {
    try {
        const jsonStr = extractJSON(responseText);
        const parsed = JSON.parse(jsonStr);

        if (!validateMultiVoiceResponse(parsed)) {
            logger.warn('Invalid MultiVoiceResponse structure, using fallback');
            return createFallbackResponse(primaryPersonaId, responseText);
        }

        // Validate interjections have required fields and strip persona prefixes
        const validatedInterjections: PersonaPerspective[] = (parsed.interjections || [])
            .filter((inj: unknown): inj is PersonaPerspective => {
                if (!inj || typeof inj !== 'object') return false;
                const i = inj as Record<string, unknown>;
                return typeof i.personaId === 'string' &&
                    typeof i.personaName === 'string' &&
                    typeof i.message === 'string';
            })
            .map(inj => ({
                ...inj,
                message: stripPersonaPrefix(inj.message, inj.personaName)
            }))
            .slice(0, 3); // Max 3 interjections

        // Normalize the response, stripping any embedded persona names
        const normalized: MultiVoiceResponse = {
            primaryResponse: {
                personaId: parsed.primaryResponse.personaId,
                personaName: parsed.primaryResponse.personaName,
                message: stripPersonaPrefix(parsed.primaryResponse.message, parsed.primaryResponse.personaName)
            },
            interjections: validatedInterjections,
            kaiGuidance: typeof parsed.kaiGuidance === 'string' ? parsed.kaiGuidance : null,

            // Enhanced stringMoment parsing with new fields
            stringMoment: parsed.stringMoment && typeof parsed.stringMoment === 'object'
                ? {
                    detected: Boolean(parsed.stringMoment.detected),
                    readiness: parsed.stringMoment.readiness || 'not-ready',
                    ownerPersonaId: parsed.stringMoment.ownerPersonaId || null,
                    triggerQuote: parsed.stringMoment.triggerQuote || null,
                    suggestedTitle: parsed.stringMoment.suggestedTitle || null,
                    connectionAngle: parsed.stringMoment.connectionAngle || null,
                    tags: Array.isArray(parsed.stringMoment.tags) ? parsed.stringMoment.tags : [],
                    inlineAcknowledgment: parsed.stringMoment.inlineAcknowledgment || null
                }
                : null,

            // New forcedHandoff parsing (replaces nextPersonaSuggestion)
            forcedHandoff: parsed.forcedHandoff && typeof parsed.forcedHandoff === 'object'
                ? {
                    toPersonaId: parsed.forcedHandoff.toPersonaId || '',
                    transitionMessage: parsed.forcedHandoff.transitionMessage || '',
                    openingMessage: parsed.forcedHandoff.openingMessage || ''
                }
                : null
        };

        return normalized;

    } catch (error) {
        logger.error('Failed to parse multi-voice response', error);
        return createFallbackResponse(primaryPersonaId, responseText);
    }
}

/**
 * Format a MultiVoiceResponse for display in the UI
 */
export function formatMultiVoiceForDisplay(response: MultiVoiceResponse): string {
    let output = '';

    // Primary response
    output += `**${response.primaryResponse.personaName}:** ${response.primaryResponse.message}`;

    // Interjections
    for (const interjection of response.interjections) {
        output += `\n\n**${interjection.personaName}** · _${interjection.relevanceReason}_\n${interjection.message}`;
    }

    // Kai guidance (if user seems stuck)
    if (response.kaiGuidance) {
        output += `\n\n_${response.kaiGuidance}_`;
    }

    return output;
}

/**
 * Format a forced handoff for display
 */
export function formatForcedHandoff(
    fromPersonaName: string,
    transitionMessage: string,
    toPersonaName: string,
    openingMessage: string
): string {
    return `**${fromPersonaName}:** ${transitionMessage}\n\n---\n\n**${toPersonaName}:** ${openingMessage}`;
}

/**
 * Generate a multi-voice response from the AI
 * 
 * OPTIMIZATION: Uses greeting caching and conversation compression
 */
export async function generateMultiVoiceResponse(
    primaryPersonaId: string,
    messages: ConversationMessage[],
    conversationState: ConversationState,
    crossRoomContext?: string
): Promise<MultiVoiceResponse> {
    // ========================================================================
    // OPTIMIZATION 1: Check for cached greeting (DISABLED FOR DEMO)
    // ========================================================================
    // Caching disabled - can cause role order issues with Gemini API
    // TODO: Re-enable after fixing history prepending logic
    /*
    if (isGreetingPattern(messages, conversationState.turnCount)) {
        const cachedGreeting = getCachedGreeting(primaryPersonaId);
        if (cachedGreeting) {
            logger.debug(`Using cached greeting for ${primaryPersonaId}`);
            return parseMultiVoiceResponse(cachedGreeting, primaryPersonaId);
        }
    }
    */

    // ========================================================================
    // OPTIMIZATION 2: Compress long conversation histories
    // ========================================================================
    // Only compress VERY long conversations (20+ messages) to preserve context
    // Short/medium conversations keep full history for better AI understanding
    const COMPRESSION_THRESHOLD = 20; // Only compress after 20 messages
    let messagesToSend = messages;
    let compressionContext = '';

    if (shouldCompressHistory(messages, COMPRESSION_THRESHOLD)) {
        const compressed = compressConversationHistory(
            messages as CompressorMessage[]
        );
        const formatted = formatCompressedHistoryForPrompt(compressed);

        messagesToSend = formatted.messages as ConversationMessage[];
        compressionContext = formatted.summary;

        logger.debug(`Compressed ${messages.length} messages to ${messagesToSend.length} + summary with ${compressed.keyUserQuotes.length} key quotes`);
    }

    // Get the last user message for interjector detection
    const lastUserMessage = [...messages].reverse().find(m => m.role === 'user')?.content || '';

    // Find relevant interjectors based on the message
    const suggestedInterjectors = getRelevantInterjectors(
        lastUserMessage,
        primaryPersonaId,
        conversationState.lastInterjectors
    );

    // Build interjector hints for the prompt - STRONG language to ensure AI includes them
    const interjectorHints = suggestedInterjectors.length > 0
        ? `\n\n## REQUIRED INTERJECTIONS ⚠️
**YOU MUST include at least one interjection from the personas listed below.** Their perspectives are directly relevant to this message. Do NOT return an empty interjections array when hints are provided.

${suggestedInterjectors.map(id => `- **${getPersonaName(id)}**: ${PERSONA_CONFIGS[id]?.channelWhen || 'Relevant to current topic'} — INCLUDE their perspective as an interjection`).join('\n')}

Remember: Interjections add value by showing the user that other perspectives exist. Include 1-2 sentences from each suggested persona.`
        : '';

    // Combine compression context with cross-room context
    const fullContext = [
        compressionContext,
        crossRoomContext || '',
        interjectorHints
    ].filter(Boolean).join('\n\n');

    // Build the full system prompt
    const systemPrompt = buildMultiVoicePrompt(
        primaryPersonaId,
        conversationState.turnCount,
        conversationState,
        fullContext
    );

    // Format message history for Gemini (using potentially compressed messages)
    const formattedHistory = messagesToSend.map(m => ({
        role: m.role === 'user' ? 'user' as const : 'model' as const,
        parts: [{ text: m.content }]
    }));

    // CRITICAL FIX: Ensure history starts with 'user' role (Gemini API requirement)
    // Filter out any leading 'model' messages to prevent "First content should be with role 'user'" error
    let historyForChat = formattedHistory.slice(0, -1); // All but the last message
    while (historyForChat.length > 0 && historyForChat[0].role === 'model') {
        historyForChat = historyForChat.slice(1);
        logger.debug('Removed leading model message from history to fix role order');
    }

    // Generate cache key (no caching for conversations - each response should be unique)
    const cacheKey = null;
    // Caching disabled for demo
    // const isGreeting = isGreetingPattern(messages, conversationState.turnCount);

    try {
        const responseText = await executeAIRequest(
            cacheKey,
            async () => {
                if (!genAI) throw new Error('AI not configured: missing VITE_GEMINI_API_KEY');
                // Pass systemInstruction as string (SDK auto-converts to Content)
                // CRITICAL: responseMimeType forces Gemini to return valid JSON
                const model = genAI.getGenerativeModel({
                    model: MODELS.FLASH,
                    systemInstruction: systemPrompt,
                    generationConfig: {
                        temperature: 0.8,
                        topP: 0.95,
                        maxOutputTokens: 2048,
                        responseMimeType: 'application/json'
                    }
                });

                const chat = model.startChat({
                    history: historyForChat
                });

                // Get the last message to send
                const lastMessage = messagesToSend[messagesToSend.length - 1];
                if (!lastMessage || lastMessage.role !== 'user') {
                    throw new Error('Last message must be from user');
                }

                const result = await chat.sendMessage(lastMessage.content);
                const responseText = result.response.text();
                return responseText;
            }
        );

        // Greeting caching disabled for demo
        // TODO: Re-enable after fixing
        // if (isGreeting) {
        //     cacheGreeting(primaryPersonaId, responseText);
        //     logger.debug(`Cached greeting response for ${primaryPersonaId}`);
        // }

        const parsed = parseMultiVoiceResponse(responseText, primaryPersonaId);
        return parsed;

    } catch (error) {
        // Log detailed error for debugging (won't show prompt content)
        if (error instanceof Error) {
            logger.error('Failed to generate multi-voice response', `${error.name}: ${error.message.slice(0, 100)}`);
        } else {
            logger.error('Failed to generate multi-voice response', 'Unknown error type');
        }

        // Return a fallback response
        const personaName = getPersonaName(primaryPersonaId);
        return createFallbackResponse(
            primaryPersonaId,
            `I'm ${personaName}. I'm having trouble connecting right now, but I'm here. What's on your mind?`
        );
    }
}


/**
 * Update conversation state after a multi-voice response
 */
export function updateConversationState(
    currentState: ConversationState,
    response: MultiVoiceResponse
): ConversationState {
    // Track which personas interjected
    const newInterjectors = response.interjections.map(i => i.personaId);

    // Keep last 4 interjectors to avoid repetition
    const updatedLastInterjectors = [
        ...newInterjectors,
        ...currentState.lastInterjectors
    ].slice(0, 4);

    // Update gravitation history if primary changed
    const gravitationUpdate = response.primaryResponse.personaId !== currentState.primaryPersonaId
        ? [{ personaId: response.primaryResponse.personaId, chosenAt: Date.now() }]
        : [];

    return {
        primaryPersonaId: response.primaryResponse.personaId,
        turnCount: currentState.turnCount + 1,
        gravitationHistory: [
            ...gravitationUpdate,
            ...currentState.gravitationHistory
        ].slice(0, 20), // Keep last 20 gravitational pulls
        lastInterjectors: updatedLastInterjectors
    };
}

/**
 * Create an initial conversation state
 */
export function createInitialConversationState(primaryPersonaId: string = 'kai'): ConversationState {
    return {
        primaryPersonaId,
        turnCount: 0,
        gravitationHistory: [],
        lastInterjectors: []
    };
}

/**
 * Check if the response has a forced handoff to a new persona
 */
export function hasForcedHandoff(response: MultiVoiceResponse): boolean {
    return response.forcedHandoff !== null &&
        response.forcedHandoff.toPersonaId !== '' &&
        response.forcedHandoff.toPersonaId !== response.primaryResponse.personaId;
}

/**
 * Check if a string moment was detected
 */
export function hasStringMoment(response: MultiVoiceResponse): boolean {
    return response.stringMoment !== null && response.stringMoment.detected;
}
