/**
 * Multi-Voice Logging Utility
 * 
 * Structured logging for the multi-voice AI system.
 * All logs are prefixed with [MultiVoice] for easy filtering.
 * 
 * Usage:
 *   import { logMultiVoiceRequest, logMultiVoiceResponse } from './multiVoiceLogger';
 *   
 * Filter in console:
 *   [MultiVoice] - catches all multi-voice logs
 *   [MultiVoice:Request] - request-specific
 *   [MultiVoice:Response] - response-specific
 *   [MultiVoice:Gravitation] - persona switches
 *   [MultiVoice:StringMoment] - captured insights
 */

import { MultiVoiceResponse, StringMoment, ConversationState } from '../types/multiVoice';

const isDev = import.meta.env.DEV;

/**
 * Base logging function with structured prefix
 */
function log(category: string, message: string, data?: Record<string, unknown>): void {
    if (!isDev) return; // Only log in development

    const timestamp = new Date().toISOString().slice(11, 23);
    const prefix = `[MultiVoice:${category}]`;

    if (data) {
        console.log(`${timestamp} ${prefix} ${message}`, data);
    } else {
        console.log(`${timestamp} ${prefix} ${message}`);
    }
}

/**
 * Log a multi-voice request (before AI call)
 */
export function logMultiVoiceRequest(
    primaryPersonaId: string,
    turnCount: number,
    messagePreview?: string
): void {
    log('Request', `Generating response for ${primaryPersonaId} (turn ${turnCount})`, {
        primaryPersonaId,
        turnCount,
        messagePreview: messagePreview?.slice(0, 50) + (messagePreview && messagePreview.length > 50 ? '...' : '')
    });
}

/**
 * Log a multi-voice response (after AI call)
 */
export function logMultiVoiceResponse(response: MultiVoiceResponse): void {
    const interjectorIds = response.interjections.map(i => i.personaId);

    log('Response', `Primary: ${response.primaryResponse.personaId}, Interjections: [${interjectorIds.join(', ')}]`, {
        primaryPersonaId: response.primaryResponse.personaId,
        interjectionCount: response.interjections.length,
        interjectorIds,
        hasKaiGuidance: !!response.kaiGuidance,
        hasStringMoment: !!response.stringMoment?.detected,
        hasNextSuggestion: !!response.nextPersonaSuggestion
    });
}

/**
 * Log a gravitation event (persona switch)
 */
export function logGravitation(
    fromPersonaId: string,
    toPersonaId: string,
    reason?: string
): void {
    log('Gravitation', `${fromPersonaId} → ${toPersonaId}`, {
        from: fromPersonaId,
        to: toPersonaId,
        reason: reason || 'user-initiated'
    });
}

/**
 * Log a detected string moment
 */
export function logStringMoment(moment: StringMoment): void {
    if (!moment.detected) return;

    log('StringMoment', `Detected by ${moment.ownerPersonaId}: "${moment.suggestedTitle}"`, {
        ownerPersonaId: moment.ownerPersonaId,
        suggestedTitle: moment.suggestedTitle,
        triggerQuotePreview: moment.triggerQuote?.slice(0, 50) + '...',
        tags: moment.tags
    });
}

/**
 * Log a conversation state update
 */
export function logStateUpdate(state: ConversationState): void {
    log('State', `Turn ${state.turnCount}, Primary: ${state.primaryPersonaId}`, {
        primaryPersonaId: state.primaryPersonaId,
        turnCount: state.turnCount,
        gravitationCount: state.gravitationHistory.length,
        lastInterjectors: state.lastInterjectors
    });
}

/**
 * Log an error in the multi-voice system
 */
export function logMultiVoiceError(
    operation: string,
    error: unknown
): void {
    const errorMessage = error instanceof Error ? error.message : String(error);

    console.error(`[MultiVoice:Error] ${operation}: ${errorMessage}`, {
        operation,
        error: errorMessage,
        stack: error instanceof Error ? error.stack : undefined
    });
}

/**
 * Log a string creation event
 */
export function logStringCreation(
    stringId: string,
    title: string,
    personaId: string
): void {
    log('StringCreated', `"${title}" (${stringId.slice(0, 8)}...)`, {
        stringId,
        title,
        originPersona: personaId
    });
}

/**
 * Log interjector selection for debugging
 */
export function logInterjectorSelection(
    suggested: string[],
    filtered: string[],
    lastInterjectors: string[]
): void {
    log('Interjectors', `Suggested: [${suggested.join(', ')}], After filter: [${filtered.join(', ')}]`, {
        suggested,
        filtered,
        excluded: lastInterjectors
    });
}
