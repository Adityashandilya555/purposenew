/**
 * Multi-Voice AI Tests
 * 
 * Test suite for the multi-voice conversation system.
 * 
 * To run these tests, install vitest:
 *   npm install -D vitest
 *   npm run test
 * 
 * Or run directly:
 *   npx vitest run src/lib/__tests__/multiVoiceAI.test.ts
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    validateMultiVoiceResponse,
    safeValidateMultiVoiceResponse,
    isValidPersonaId,
    hasRepeatedInterjectors,
    filterRepeatedInterjectors,
    MultiVoiceValidationError
} from '../multiVoiceValidation';
import type { MultiVoiceResponse, PersonaPerspective } from '../../types/multiVoice';

// ============================================================================
// Test: Validation Utilities
// ============================================================================

describe('isValidPersonaId', () => {
    it('should return true for valid persona IDs', () => {
        expect(isValidPersonaId('kai')).toBe(true);
        expect(isValidPersonaId('priya')).toBe(true);
        expect(isValidPersonaId('marcus')).toBe(true);
        expect(isValidPersonaId('aisha')).toBe(true);
        expect(isValidPersonaId('javi')).toBe(true);
        expect(isValidPersonaId('nadia')).toBe(true);
        expect(isValidPersonaId('sage')).toBe(true);
        expect(isValidPersonaId('zain')).toBe(true);
        expect(isValidPersonaId('luna')).toBe(true);
        expect(isValidPersonaId('dev')).toBe(true);
    });

    it('should return false for invalid persona IDs', () => {
        expect(isValidPersonaId('invalid')).toBe(false);
        expect(isValidPersonaId('')).toBe(false);
        expect(isValidPersonaId('career_compass')).toBe(false); // Old ID format
    });
});

// ============================================================================
// Test 1: Primary Response Only (no interjections needed)
// ============================================================================

describe('validateMultiVoiceResponse - Primary response only', () => {
    it('should validate a response with only primary response and no interjections', () => {
        const response = {
            primaryResponse: {
                personaId: 'priya',
                personaName: 'Priya',
                message: 'That\'s a great question about your career path.'
            },
            interjections: [],
            kaiGuidance: null,
            stringMoment: null,
            nextPersonaSuggestion: null
        };

        const validated = validateMultiVoiceResponse(response);

        expect(validated.primaryResponse.personaId).toBe('priya');
        expect(validated.primaryResponse.message).toBeTruthy();
        expect(validated.interjections).toHaveLength(0);
    });

    it('should work with minimal required fields', () => {
        const response = {
            primaryResponse: {
                personaId: 'kai',
                personaName: 'Kai',
                message: 'Welcome! What brings you here today?'
            }
        };

        const validated = validateMultiVoiceResponse(response);

        expect(validated.primaryResponse.personaId).toBe('kai');
        expect(validated.interjections).toHaveLength(0);
        expect(validated.kaiGuidance).toBeNull();
    });
});

// ============================================================================
// Test 2: Single Interjection
// ============================================================================

describe('validateMultiVoiceResponse - Single interjection', () => {
    it('should validate a response with one interjection', () => {
        const response = {
            primaryResponse: {
                personaId: 'priya',
                personaName: 'Priya',
                message: 'Career decisions can be stressful.'
            },
            interjections: [
                {
                    personaId: 'sage',
                    personaName: 'Sage',
                    message: 'I hear some anxiety in what you\'re sharing.',
                    relevanceReason: 'Detected emotional stress',
                    weight: 'interjection'
                }
            ]
        };

        const validated = validateMultiVoiceResponse(response);

        expect(validated.interjections).toHaveLength(1);
        expect(validated.interjections[0].personaId).toBe('sage');
        expect(validated.interjections[0].relevanceReason).toBe('Detected emotional stress');
    });
});

// ============================================================================
// Test 3: Two Interjections Max
// ============================================================================

describe('validateMultiVoiceResponse - Two interjections max', () => {
    it('should limit interjections to 2 maximum', () => {
        const response = {
            primaryResponse: {
                personaId: 'kai',
                personaName: 'Kai',
                message: 'This touches on many areas.'
            },
            interjections: [
                { personaId: 'priya', personaName: 'Priya', message: 'Career aspect...' },
                { personaId: 'sage', personaName: 'Sage', message: 'Emotional aspect...' },
                { personaId: 'nadia', personaName: 'Nadia', message: 'Financial aspect...' },
                { personaId: 'zain', personaName: 'Zain', message: 'Business aspect...' }
            ]
        };

        const validated = validateMultiVoiceResponse(response);

        expect(validated.interjections).toHaveLength(2);
        expect(validated.interjections[0].personaId).toBe('priya');
        expect(validated.interjections[1].personaId).toBe('sage');
        // Third and fourth should be dropped
    });

    it('should keep exactly 2 when given exactly 2', () => {
        const response = {
            primaryResponse: {
                personaId: 'kai',
                personaName: 'Kai',
                message: 'Let me bring in some perspectives.'
            },
            interjections: [
                { personaId: 'luna', personaName: 'Luna', message: 'Creative side...' },
                { personaId: 'dev', personaName: 'Dev', message: 'Technical side...' }
            ]
        };

        const validated = validateMultiVoiceResponse(response);

        expect(validated.interjections).toHaveLength(2);
    });
});

// ============================================================================
// Test 4: Kai Guidance When Stuck
// ============================================================================

describe('validateMultiVoiceResponse - Kai guidance', () => {
    it('should include kaiGuidance when provided', () => {
        const response = {
            primaryResponse: {
                personaId: 'sage',
                personaName: 'Sage',
                message: 'You seem to be circling the same point.'
            },
            interjections: [],
            kaiGuidance: 'We\'ve been on this topic for a while. Want to try a different angle, or should I bring in someone else?'
        };

        const validated = validateMultiVoiceResponse(response);

        expect(validated.kaiGuidance).toBeTruthy();
        expect(validated.kaiGuidance).toContain('different angle');
    });

    it('should normalize empty kaiGuidance to null', () => {
        const response = {
            primaryResponse: {
                personaId: 'priya',
                personaName: 'Priya',
                message: 'Keep going.'
            },
            kaiGuidance: '   ' // whitespace only
        };

        const validated = validateMultiVoiceResponse(response);

        expect(validated.kaiGuidance).toBeNull();
    });
});

// ============================================================================
// Test 5: String Moment Detection
// ============================================================================

describe('validateMultiVoiceResponse - String moment detection', () => {
    it('should validate a detected string moment with all fields', () => {
        const response = {
            primaryResponse: {
                personaId: 'priya',
                personaName: 'Priya',
                message: 'That\'s a powerful realization.'
            },
            interjections: [],
            stringMoment: {
                detected: true,
                ownerPersonaId: 'priya',
                triggerQuote: 'I\'ve been using "practical" as an excuse for not going after what I really want',
                suggestedTitle: 'Using "practical" as an excuse',
                tags: ['#career', '#fear-of-failure', '#first-time-admitting']
            }
        };

        const validated = validateMultiVoiceResponse(response);

        expect(validated.stringMoment).not.toBeNull();
        expect(validated.stringMoment!.detected).toBe(true);
        expect(validated.stringMoment!.ownerPersonaId).toBe('priya');
        expect(validated.stringMoment!.triggerQuote).toContain('practical');
        expect(validated.stringMoment!.suggestedTitle).toBeTruthy();
        expect(validated.stringMoment!.tags).toHaveLength(3);
    });

    it('should handle non-detected string moment', () => {
        const response = {
            primaryResponse: {
                personaId: 'kai',
                personaName: 'Kai',
                message: 'Tell me more.'
            },
            stringMoment: {
                detected: false
            }
        };

        const validated = validateMultiVoiceResponse(response);

        expect(validated.stringMoment).not.toBeNull();
        expect(validated.stringMoment!.detected).toBe(false);
        expect(validated.stringMoment!.triggerQuote).toBeNull();
    });
});

// ============================================================================
// Test 6: No Repetition of Interjectors
// ============================================================================

describe('hasRepeatedInterjectors', () => {
    it('should detect repeated interjectors', () => {
        const interjections: PersonaPerspective[] = [
            { personaId: 'nadia', personaName: 'Nadia', message: 'Test', relevanceReason: '', weight: 'interjection' },
            { personaId: 'sage', personaName: 'Sage', message: 'Test', relevanceReason: '', weight: 'interjection' }
        ];
        const lastInterjectors = ['nadia', 'priya'];

        expect(hasRepeatedInterjectors(interjections, lastInterjectors)).toBe(true);
    });

    it('should return false when no repetition', () => {
        const interjections: PersonaPerspective[] = [
            { personaId: 'luna', personaName: 'Luna', message: 'Test', relevanceReason: '', weight: 'interjection' }
        ];
        const lastInterjectors = ['nadia', 'priya'];

        expect(hasRepeatedInterjectors(interjections, lastInterjectors)).toBe(false);
    });
});

describe('filterRepeatedInterjectors', () => {
    it('should filter out repeated interjectors', () => {
        const interjections: PersonaPerspective[] = [
            { personaId: 'nadia', personaName: 'Nadia', message: 'Money...', relevanceReason: '', weight: 'interjection' },
            { personaId: 'priya', personaName: 'Priya', message: 'Career...', relevanceReason: '', weight: 'interjection' },
            { personaId: 'sage', personaName: 'Sage', message: 'Wellbeing...', relevanceReason: '', weight: 'interjection' }
        ];
        const lastInterjectors = ['nadia', 'priya'];

        const filtered = filterRepeatedInterjectors(interjections, lastInterjectors);

        expect(filtered).toHaveLength(1);
        expect(filtered[0].personaId).toBe('sage');
    });
});

// ============================================================================
// Test 7: JSON Parsing Resilience
// ============================================================================

describe('safeValidateMultiVoiceResponse - JSON parsing resilience', () => {
    it('should handle valid response', () => {
        const response = {
            primaryResponse: {
                personaId: 'kai',
                personaName: 'Kai',
                message: 'Hello!'
            },
            interjections: []
        };

        const result = safeValidateMultiVoiceResponse(response);

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.primaryResponse.personaId).toBe('kai');
        }
    });

    it('should return error for invalid response', () => {
        const result = safeValidateMultiVoiceResponse('not an object');

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error).toContain('must be an object');
        }
    });

    it('should return error for missing primary response', () => {
        const result = safeValidateMultiVoiceResponse({
            interjections: []
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error).toContain('primaryResponse');
        }
    });
});

// ============================================================================
// Test 8: Fallback on Error
// ============================================================================

describe('validateMultiVoiceResponse - Error handling', () => {
    it('should throw MultiVoiceValidationError for invalid input', () => {
        expect(() => validateMultiVoiceResponse(null)).toThrow(MultiVoiceValidationError);
        expect(() => validateMultiVoiceResponse(undefined)).toThrow(MultiVoiceValidationError);
        expect(() => validateMultiVoiceResponse('string')).toThrow(MultiVoiceValidationError);
    });

    it('should throw for invalid persona ID', () => {
        const response = {
            primaryResponse: {
                personaId: 'invalid_persona',
                personaName: 'Invalid',
                message: 'Test'
            }
        };

        expect(() => validateMultiVoiceResponse(response)).toThrow(MultiVoiceValidationError);
    });

    it('should throw for empty message', () => {
        const response = {
            primaryResponse: {
                personaId: 'kai',
                personaName: 'Kai',
                message: ''
            }
        };

        expect(() => validateMultiVoiceResponse(response)).toThrow(MultiVoiceValidationError);
    });

    it('should provide descriptive error with field info', () => {
        try {
            validateMultiVoiceResponse({
                primaryResponse: {
                    personaId: 'invalid',
                    personaName: 'Test',
                    message: 'Test'
                }
            });
        } catch (error) {
            expect(error).toBeInstanceOf(MultiVoiceValidationError);
            if (error instanceof MultiVoiceValidationError) {
                expect(error.field).toContain('personaId');
                expect(error.value).toBe('invalid');
            }
        }
    });
});

// ============================================================================
// Test: Next Persona Suggestion
// ============================================================================

describe('validateMultiVoiceResponse - Next persona suggestion', () => {
    it('should validate next persona suggestion', () => {
        const response = {
            primaryResponse: {
                personaId: 'priya',
                personaName: 'Priya',
                message: 'This is really interesting.'
            },
            interjections: [],
            nextPersonaSuggestion: {
                personaId: 'zain',
                reason: 'You mentioned wanting to build something'
            }
        };

        const validated = validateMultiVoiceResponse(response);

        expect(validated.nextPersonaSuggestion).not.toBeNull();
        expect(validated.nextPersonaSuggestion!.personaId).toBe('zain');
        expect(validated.nextPersonaSuggestion!.reason).toContain('build');
    });

    it('should handle invalid next persona suggestion gracefully', () => {
        const response = {
            primaryResponse: {
                personaId: 'kai',
                personaName: 'Kai',
                message: 'Test'
            },
            nextPersonaSuggestion: {
                personaId: 'invalid_id',
                reason: 'test'
            }
        };

        const validated = validateMultiVoiceResponse(response);

        expect(validated.nextPersonaSuggestion).toBeNull();
    });
});
