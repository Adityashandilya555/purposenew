/**
 * Multi-Voice System Configuration Constants
 * 
 * Centralized configuration for the multi-voice AI conversation system.
 * Import from here instead of using magic numbers throughout the codebase.
 */

/**
 * Main configuration object for the multi-voice system
 */
export const MULTIVOICE_CONFIG = {
    /** Maximum number of persona interjections per response */
    MAX_INTERJECTIONS: 2,

    /** Number of turns before the same persona can interject again */
    INTERJECTION_COOLDOWN: 3,

    /** Conversation phase definitions */
    PHASES: {
        OPENING: { maxTurn: 2, name: 'opening' as const },
        DIGGING: { maxTurn: 4, name: 'digging' as const },
        MIRROR: { maxTurn: 6, name: 'mirror' as const },
        INTEGRATION: { maxTurn: Infinity, name: 'integration' as const }
    },

    /** String moment detection configuration */
    STRING_DETECTION: {
        /** Minimum conversation turns before string detection triggers */
        MIN_TURNS_FOR_DETECTION: 3,

        /** Confidence thresholds by conversation stage */
        CONFIDENCE_THRESHOLDS: {
            early: 0.95,   // turns 1-2: Almost never trigger
            mid: 0.85,     // turns 3-4: Rare, only if clear signal
            late: 0.75,    // turns 5-6: More likely, defenses dropping
            mature: 0.70   // turns 7+: Most common, authentic conversation
        }
    },

    /** Cache TTL for cross-room context in milliseconds */
    CONTEXT_CACHE_TTL: 60000, // 1 minute

    /** Maximum messages to include in AI context */
    MAX_HISTORY_MESSAGES: 50,

    /** Maximum gravitational pulls to track */
    MAX_GRAVITATION_HISTORY: 20,

    /** Maximum last interjectors to remember for cooldown */
    MAX_LAST_INTERJECTORS: 4
} as const;

/**
 * Get the current conversation phase based on turn count
 */
export function getPhaseForTurn(turnCount: number): 'opening' | 'digging' | 'mirror' | 'integration' {
    const { PHASES } = MULTIVOICE_CONFIG;

    if (turnCount <= PHASES.OPENING.maxTurn) return PHASES.OPENING.name;
    if (turnCount <= PHASES.DIGGING.maxTurn) return PHASES.DIGGING.name;
    if (turnCount <= PHASES.MIRROR.maxTurn) return PHASES.MIRROR.name;
    return PHASES.INTEGRATION.name;
}

/**
 * Get string detection confidence threshold for current turn
 */
export function getConfidenceThreshold(turnCount: number): number {
    const { CONFIDENCE_THRESHOLDS } = MULTIVOICE_CONFIG.STRING_DETECTION;

    if (turnCount <= 2) return CONFIDENCE_THRESHOLDS.early;
    if (turnCount <= 4) return CONFIDENCE_THRESHOLDS.mid;
    if (turnCount <= 6) return CONFIDENCE_THRESHOLDS.late;
    return CONFIDENCE_THRESHOLDS.mature;
}

/**
 * Check if string detection should be attempted at current turn
 */
export function shouldAttemptStringDetection(turnCount: number): boolean {
    return turnCount >= MULTIVOICE_CONFIG.STRING_DETECTION.MIN_TURNS_FOR_DETECTION;
}

/**
 * Valid persona IDs in the system
 */
export const VALID_PERSONA_IDS = [
    'kai',    // Gatekeeper
    'priya',  // Career
    'marcus', // Academic
    'aisha',  // Relationships
    'javi',   // Fitness/Body
    'nadia',  // Money/Finance
    'sage',   // Mental Health
    'zain',   // Startup/Business
    'luna',   // Creative
    'dev'     // Technical
] as const;

export type PersonaId = typeof VALID_PERSONA_IDS[number];

/**
 * Check if a string is a valid persona ID
 */
export function isValidPersonaId(id: string): id is PersonaId {
    return VALID_PERSONA_IDS.includes(id as PersonaId);
}
