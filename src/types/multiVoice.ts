/**
 * Multi-Voice Conversation System Types
 * Defines the type structure for persona perspectives, responses, and conversation state
 */

/**
 * Represents a single persona's perspective in a conversation
 */
export type PersonaPerspective = {
    personaId: string;
    personaName: string;
    message: string; // Their perspective, 1-2 sentences max
    relevanceReason: string; // Why they're hopping in
    weight: 'primary' | 'interjection';
};

/**
 * String moment data with buildup phases and connection-focused framing
 */
export interface StringMoment {
    detected: boolean;
    readiness: 'not-ready' | 'seeding' | 'nurturing' | 'ready';
    ownerPersonaId: string | null;
    triggerQuote: string | null;
    suggestedTitle: string | null;
    connectionAngle: string | null;  // "Others who've felt X..." - required when detected=true
    tags: string[];
    inlineAcknowledgment: string | null;  // For seeding/nurturing - woven into response
}

/**
 * Forced handoff structure for persona transitions
 */
export type ForcedHandoff = {
    toPersonaId: string;
    transitionMessage: string;  // Current persona's farewell (1 sentence max)
    openingMessage: string;     // New persona's first message (contextual, useful)
};

/**
 * Complete multi-voice response structure
 */
export type MultiVoiceResponse = {
    primaryResponse: {
        personaId: string;
        personaName: string;
        message: string;
    };
    interjections: PersonaPerspective[]; // Max 2
    kaiGuidance: string | null; // Only when user seems stuck
    stringMoment: StringMoment | null;
    forcedHandoff: ForcedHandoff | null;
};

/**
 * Tracks the state of an ongoing conversation
 */
export type ConversationState = {
    primaryPersonaId: string; // Starts as 'kai'
    turnCount: number;
    gravitationHistory: {
        personaId: string;
        chosenAt: number;
    }[];
    lastInterjectors: string[]; // To avoid repetition
};
