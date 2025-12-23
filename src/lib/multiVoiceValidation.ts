/**
 * Multi-Voice Response Validation
 * 
 * Validates and normalizes MultiVoiceResponse objects to ensure type safety
 * and data integrity throughout the system.
 */

import { MultiVoiceResponse, PersonaPerspective, StringMoment } from '../types/multiVoice';
import {
    MULTIVOICE_CONFIG,
    isValidPersonaId
} from './constants/multiVoice';

// Re-export for backwards compatibility
export { isValidPersonaId };

const MAX_INTERJECTIONS = MULTIVOICE_CONFIG.MAX_INTERJECTIONS;

/**
 * Validation error with context
 */
export class MultiVoiceValidationError extends Error {
    field: string;
    value: unknown;

    constructor(message: string, field: string, value: unknown) {
        super(message);
        this.name = 'MultiVoiceValidationError';
        this.field = field;
        this.value = value;
    }
}

// Helper for internal use
function isValidPersonaIdCheck(id: string): boolean {
    return isValidPersonaId(id);
}

/**
 * Validate primary response structure
 */
function validatePrimaryResponse(
    response: unknown
): { personaId: string; personaName: string; message: string } {
    if (!response || typeof response !== 'object') {
        throw new MultiVoiceValidationError(
            'primaryResponse must be an object',
            'primaryResponse',
            response
        );
    }

    const r = response as Record<string, unknown>;

    if (typeof r.personaId !== 'string' || r.personaId.trim() === '') {
        throw new MultiVoiceValidationError(
            'primaryResponse.personaId must be a non-empty string',
            'primaryResponse.personaId',
            r.personaId
        );
    }

    if (!isValidPersonaId(r.personaId)) {
        throw new MultiVoiceValidationError(
            `primaryResponse.personaId '${r.personaId}' is not a valid persona`,
            'primaryResponse.personaId',
            r.personaId
        );
    }

    if (typeof r.personaName !== 'string' || r.personaName.trim() === '') {
        throw new MultiVoiceValidationError(
            'primaryResponse.personaName must be a non-empty string',
            'primaryResponse.personaName',
            r.personaName
        );
    }

    if (typeof r.message !== 'string' || r.message.trim() === '') {
        throw new MultiVoiceValidationError(
            'primaryResponse.message must be a non-empty string',
            'primaryResponse.message',
            r.message
        );
    }

    return {
        personaId: r.personaId,
        personaName: r.personaName,
        message: r.message
    };
}

/**
 * Validate a single interjection
 */
function validateInterjection(interjection: unknown, index: number): PersonaPerspective {
    if (!interjection || typeof interjection !== 'object') {
        throw new MultiVoiceValidationError(
            `interjections[${index}] must be an object`,
            `interjections[${index}]`,
            interjection
        );
    }

    const i = interjection as Record<string, unknown>;

    if (typeof i.personaId !== 'string' || i.personaId.trim() === '') {
        throw new MultiVoiceValidationError(
            `interjections[${index}].personaId must be a non-empty string`,
            `interjections[${index}].personaId`,
            i.personaId
        );
    }

    if (!isValidPersonaId(i.personaId)) {
        throw new MultiVoiceValidationError(
            `interjections[${index}].personaId '${i.personaId}' is not a valid persona`,
            `interjections[${index}].personaId`,
            i.personaId
        );
    }

    if (typeof i.personaName !== 'string' || i.personaName.trim() === '') {
        throw new MultiVoiceValidationError(
            `interjections[${index}].personaName must be a non-empty string`,
            `interjections[${index}].personaName`,
            i.personaName
        );
    }

    if (typeof i.message !== 'string' || i.message.trim() === '') {
        throw new MultiVoiceValidationError(
            `interjections[${index}].message must be a non-empty string`,
            `interjections[${index}].message`,
            i.message
        );
    }

    return {
        personaId: i.personaId,
        personaName: i.personaName,
        message: i.message,
        relevanceReason: typeof i.relevanceReason === 'string' ? i.relevanceReason : '',
        weight: i.weight === 'primary' ? 'primary' : 'interjection'
    };
}

/**
 * Validate interjections array
 */
function validateInterjections(interjections: unknown): PersonaPerspective[] {
    if (!Array.isArray(interjections)) {
        throw new MultiVoiceValidationError(
            'interjections must be an array',
            'interjections',
            interjections
        );
    }

    // Limit to max interjections
    const limited = interjections.slice(0, MAX_INTERJECTIONS);

    return limited.map((int, idx) => validateInterjection(int, idx));
}

/**
 * Validate string moment
 */
function validateStringMoment(stringMoment: unknown): StringMoment | null {
    if (stringMoment === null || stringMoment === undefined) {
        return null;
    }

    if (typeof stringMoment !== 'object') {
        return null;
    }

    const sm = stringMoment as Record<string, unknown>;

    return {
        detected: Boolean(sm.detected),
        ownerPersonaId: typeof sm.ownerPersonaId === 'string' ? sm.ownerPersonaId : null,
        triggerQuote: typeof sm.triggerQuote === 'string' ? sm.triggerQuote : null,
        suggestedTitle: typeof sm.suggestedTitle === 'string' ? sm.suggestedTitle : null,
        tags: Array.isArray(sm.tags) ? sm.tags.filter(t => typeof t === 'string') : []
    };
}

/**
 * Validate next persona suggestion
 */
function validateNextPersonaSuggestion(
    suggestion: unknown
): { personaId: string; reason: string } | null {
    if (suggestion === null || suggestion === undefined) {
        return null;
    }

    if (typeof suggestion !== 'object') {
        return null;
    }

    const s = suggestion as Record<string, unknown>;

    if (typeof s.personaId !== 'string' || s.personaId.trim() === '') {
        return null;
    }

    if (!isValidPersonaId(s.personaId)) {
        return null;
    }

    return {
        personaId: s.personaId,
        reason: typeof s.reason === 'string' ? s.reason : ''
    };
}

/**
 * Validate and normalize a MultiVoiceResponse
 * 
 * @param response - The unknown response to validate
 * @throws MultiVoiceValidationError if validation fails
 * @returns A validated and normalized MultiVoiceResponse
 */
export function validateMultiVoiceResponse(response: unknown): MultiVoiceResponse {
    if (!response || typeof response !== 'object') {
        throw new MultiVoiceValidationError(
            'Response must be an object',
            'response',
            response
        );
    }

    const r = response as Record<string, unknown>;

    // Validate required fields
    const primaryResponse = validatePrimaryResponse(r.primaryResponse);
    const interjections = validateInterjections(r.interjections ?? []);

    // Validate optional fields
    const kaiGuidance = typeof r.kaiGuidance === 'string' && r.kaiGuidance.trim() !== ''
        ? r.kaiGuidance
        : null;
    const stringMoment = validateStringMoment(r.stringMoment);
    const nextPersonaSuggestion = validateNextPersonaSuggestion(r.nextPersonaSuggestion);

    return {
        primaryResponse,
        interjections,
        kaiGuidance,
        stringMoment,
        nextPersonaSuggestion
    };
}

/**
 * Safely validate a response, returning null on failure instead of throwing
 */
export function safeValidateMultiVoiceResponse(
    response: unknown
): { success: true; data: MultiVoiceResponse } | { success: false; error: string } {
    try {
        const validated = validateMultiVoiceResponse(response);
        return { success: true, data: validated };
    } catch (error) {
        if (error instanceof MultiVoiceValidationError) {
            return {
                success: false,
                error: `${error.message} (field: ${error.field})`
            };
        }
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown validation error'
        };
    }
}

/**
 * Check if interjectors repeat from last turn
 */
export function hasRepeatedInterjectors(
    interjections: PersonaPerspective[],
    lastInterjectors: string[]
): boolean {
    return interjections.some(int => lastInterjectors.includes(int.personaId));
}

/**
 * Filter out repeated interjectors
 */
export function filterRepeatedInterjectors(
    interjections: PersonaPerspective[],
    lastInterjectors: string[]
): PersonaPerspective[] {
    return interjections.filter(int => !lastInterjectors.includes(int.personaId));
}
