/**
 * useUnifiedChat Hook
 * 
 * Manages unified conversation state with multi-voice persona system.
 * Key features:
 * - Single conversation thread with primary persona + interjections
 * - Gravitation: users can click to "continue with" any interjecting persona
 * - String moment detection for capturing insights
 * - Cross-room context for personalized responses
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { fetchAllUserConversation, buildFullConversationContext } from '../lib/unifiedMemoryService';
import {
    getOrCreateActiveSession,
    saveMessage as saveChatMessage,
    fetchMessages,
    clearSession,
    unlockPersona as unlockPersonaInSession,
    ChatSession
} from '../lib/chatService';
import { supabase } from '../lib/supabase';
import { getPersonaName } from '../lib/personaConfigs';

// New multi-voice system imports
import {
    MultiVoiceResponse,
    ConversationState,
    StringMoment
} from '../types/multiVoice';

import {
    generateMultiVoiceResponse,
    formatForcedHandoff,
    createInitialConversationState
} from '../lib/multiVoiceAI';

import {
    createStringFromMoment,
    buildStringMomentData,
    StringMomentData
} from '../lib/stringMomentService';

import { useSessionTags } from '../contexts/SessionTagsContext';

// Session storage keys for greeting state
const SESSION_KEY_GREETED = 'purpose_gatekeeper_greeted';
const SESSION_KEY_GREETING = 'purpose_gatekeeper_greeting';

// Cache TTL
const CONTEXT_CACHE_TTL = 60000; // 1 minute

// Message with persona tracking and multi-voice metadata
export interface UnifiedMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    personaId: string; // Primary persona for this message
    timestamp: Date;
    metadata?: {
        multiVoiceResponse?: MultiVoiceResponse;
        interjectorIds?: string[];
        hadKaiGuidance?: boolean;
        stringMomentDetected?: boolean;
        isGreeting?: boolean;
        isTransition?: boolean;
        isHandoff?: boolean;
        fromPersona?: string;
        toPersona?: string;
    };
}

// Legacy type for backwards compatibility
export interface PersonaHopSuggestion {
    personaId: string;
    personaName: string;
    reason: string;
    score: number;
    introMessage: string;
}

export function useUnifiedChat(roomId: string, userId: string) {
    // Core state
    const [messages, setMessages] = useState<UnifiedMessage[]>([]);
    const [activePersonaId, setActivePersonaId] = useState('kai');
    const [unlockedPersonas, setUnlockedPersonas] = useState<string[]>(['kai']);
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessages, setLoadingMessages] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Session-based chat state (replaces room-based approach)
    const [sessionId, setSessionId] = useState<string | null>(null);

    // Multi-voice conversation state
    const [conversationState, setConversationState] = useState<ConversationState>(
        createInitialConversationState('kai')
    );

    // String moment state (for showing creation modal)
    const [pendingStringMoment, setPendingStringMoment] = useState<StringMomentData | null>(null);
    const [showStringModal, setShowStringModal] = useState(false);

    // Track the last multi-voice response for UI rendering (interjections, gravitation buttons)
    const [lastMultiVoiceResponse, setLastMultiVoiceResponse] = useState<MultiVoiceResponse | null>(null);

    // Legacy state for backwards compatibility
    const [pendingHopSuggestion, setPendingHopSuggestion] = useState<PersonaHopSuggestion | null>(null);
    const [isAnalyzing] = useState(false);
    const [needsKaiIntervention, setNeedsKaiIntervention] = useState(false);
    const [detectedDomains, setDetectedDomains] = useState<string[]>([]);

    // Session tags - shared via context for string feed matching
    const { addTags: addSessionTags, clearTags: clearSessionTags } = useSessionTags();

    // Caching refs
    const contextCacheRef = useRef<{ context: string; timestamp: number } | null>(null);
    const turnCountRef = useRef(0);

    // Keep activePersonaId in sync with conversationState for backwards compatibility
    useEffect(() => {
        setActivePersonaId(conversationState.primaryPersonaId);
    }, [conversationState.primaryPersonaId]);

    /**
     * Load conversation on mount - uses session-based approach
     */
    useEffect(() => {
        const loadConversation = async () => {
            if (!userId) return;

            setLoadingMessages(true);
            try {
                // Get or create active session
                const session = await getOrCreateActiveSession(userId);
                if (!session) {
                    console.error('Failed to get/create session');
                    setLoadingMessages(false);
                    return;
                }

                setSessionId(session.id);

                // Set unlocked personas from session
                setUnlockedPersonas(session.unlocked_personas || ['kai']);

                // Fetch messages for this session
                const savedMessages = await fetchMessages(session.id);

                if (savedMessages.length > 0) {
                    // Convert to UnifiedMessage format with persona tracking
                    const formatted: UnifiedMessage[] = savedMessages.map((m, i) => ({
                        id: m.id || `loaded-${i}`,
                        role: m.role as 'user' | 'assistant',
                        content: m.content,
                        personaId: m.persona_id || 'kai',
                        timestamp: new Date(m.created_at)
                    }));

                    setMessages(formatted);
                    turnCountRef.current = Math.floor(savedMessages.length / 2);

                    // Update conversation state to reflect loaded turn count
                    setConversationState(prev => ({
                        ...prev,
                        turnCount: turnCountRef.current
                    }));
                }

            } catch (error) {
                console.error('Failed to load conversation:', error);
            } finally {
                setLoadingMessages(false);
            }
        };

        loadConversation();
    }, [roomId, userId]);

    /**
     * Get cached conversation context (for cross-room awareness)
     */
    const getConversationContext = useCallback(async (): Promise<string> => {
        const now = Date.now();

        // Use cache if valid
        if (contextCacheRef.current && now - contextCacheRef.current.timestamp < CONTEXT_CACHE_TTL) {
            return contextCacheRef.current.context;
        }

        // Fetch fresh context
        try {
            const allMemories = await fetchAllUserConversation(userId, 50);
            const context = buildFullConversationContext(allMemories);
            contextCacheRef.current = { context, timestamp: now };
            return context;
        } catch (error) {
            console.warn('Failed to fetch conversation context:', error);
            return '';
        }
    }, [userId]);

    /**
     * Send message using multi-voice system
     */
    const handleMessage = useCallback(async (content: string) => {
        if (!content.trim() || isLoading) return null;

        setIsLoading(true);
        setError(null);
        turnCountRef.current += 1;

        // Add user message (optimistic update)
        const userMessage: UnifiedMessage = {
            id: `user-${Date.now()}`,
            role: 'user',
            content,
            personaId: 'user',
            timestamp: new Date()
        };

        setMessages(prev => [...prev, userMessage]);

        // Save user message to DB (using session)
        if (sessionId) {
            await saveChatMessage(sessionId, userId, 'user', content, conversationState.primaryPersonaId);
        }

        try {
            // Get cached context for cross-room awareness
            const fullContext = await getConversationContext();

            // Build history for AI
            const history = messages.map(m => ({
                role: m.role as 'user' | 'assistant',
                content: m.content
            }));
            history.push({ role: 'user', content });

            // Generate multi-voice response
            const multiVoiceResponse = await generateMultiVoiceResponse(
                conversationState.primaryPersonaId,
                history,
                conversationState,
                fullContext
            );

            // HANDLE FORCED HANDOFF FIRST (takes priority)
            if (multiVoiceResponse.forcedHandoff) {
                const { toPersonaId, transitionMessage, openingMessage } = multiVoiceResponse.forcedHandoff;

                // Format as combined message
                const combinedContent = formatForcedHandoff(
                    multiVoiceResponse.primaryResponse.personaName,
                    transitionMessage,
                    getPersonaName(toPersonaId),
                    openingMessage
                );

                // Create assistant message
                const assistantMessage: UnifiedMessage = {
                    id: `assistant-${Date.now()}`,
                    role: 'assistant',
                    content: combinedContent,
                    personaId: toPersonaId,  // Mark as new persona's message
                    timestamp: new Date(),
                    metadata: {
                        multiVoiceResponse,
                        isHandoff: true,
                        fromPersona: multiVoiceResponse.primaryResponse.personaId,
                        toPersona: toPersonaId
                    }
                };

                // Update local state
                setMessages(prev => [...prev, assistantMessage]);

                // Save to database (using session)
                if (sessionId) {
                    await saveChatMessage(
                        sessionId,
                        userId,
                        'assistant',
                        combinedContent,
                        toPersonaId
                    );
                }

                // Switch to new persona
                setConversationState(prev => ({
                    ...prev,
                    primaryPersonaId: toPersonaId,
                    turnCount: prev.turnCount + 1,
                    gravitationHistory: [
                        ...prev.gravitationHistory,
                        { personaId: toPersonaId, chosenAt: prev.turnCount }
                    ],
                    lastInterjectors: [prev.primaryPersonaId]  // Previous persona can now interject
                }));

                // Store response for UI
                setLastMultiVoiceResponse(multiVoiceResponse);

                // Unlock new persona if needed
                if (!unlockedPersonas.includes(toPersonaId)) {
                    await unlockPersona(toPersonaId);
                }

            } else {
                // NORMAL FLOW (no forced handoff)
                // Store only the primary message text - interjections are in metadata
                const primaryContent = multiVoiceResponse.primaryResponse.message;

                const assistantMessage: UnifiedMessage = {
                    id: `assistant-${Date.now()}`,
                    role: 'assistant',
                    content: primaryContent,
                    personaId: multiVoiceResponse.primaryResponse.personaId,
                    timestamp: new Date(),
                    metadata: {
                        multiVoiceResponse,
                        interjectorIds: multiVoiceResponse.interjections.map(i => i.personaId),
                        hadKaiGuidance: !!multiVoiceResponse.kaiGuidance,
                        stringMomentDetected: multiVoiceResponse.stringMoment?.detected ?? false
                    }
                };

                // Update local state
                setMessages(prev => [...prev, assistantMessage]);

                // Save to database (using session)
                if (sessionId) {
                    await saveChatMessage(
                        sessionId,
                        userId,
                        'assistant',
                        primaryContent,
                        multiVoiceResponse.primaryResponse.personaId
                    );
                }

                // Update conversation state
                setConversationState(prev => ({
                    ...prev,
                    turnCount: prev.turnCount + 1,
                    lastInterjectors: multiVoiceResponse.interjections.map(i => i.personaId)
                }));

                // Store response for UI
                setLastMultiVoiceResponse(multiVoiceResponse);
            }

            // Unlock the primary responder if they're not already unlocked
            const primaryResponder = multiVoiceResponse.primaryResponse.personaId;
            if (primaryResponder !== 'kai' && !unlockedPersonas.includes(primaryResponder)) {
                await unlockPersona(primaryResponder);
            }

            // Unlock any interjecting personas
            for (const interjection of multiVoiceResponse.interjections) {
                if (!unlockedPersonas.includes(interjection.personaId)) {
                    await unlockPersona(interjection.personaId);
                }
            }

            // HANDLE STRING MOMENT (check readiness, not just detected)
            if (multiVoiceResponse.stringMoment) {
                const { detected, readiness, triggerQuote, connectionAngle, tags } = multiVoiceResponse.stringMoment;

                // DEBUG: Log string moment data
                console.log('[useUnifiedChat] StringMoment check:', {
                    detected,
                    readiness,
                    triggerQuote: triggerQuote?.slice(0, 50),
                    connectionAngle: connectionAngle?.slice(0, 50),
                    tags
                });

                // Collect tags for session-based matching (used in string feed)
                if (tags && tags.length > 0) {
                    addSessionTags(tags);
                }

                // Only show modal when FULLY READY
                if (detected && readiness === 'ready') {
                    console.log('[useUnifiedChat] String moment READY - showing modal!');
                    handleStringMomentInternal(multiVoiceResponse.stringMoment);
                }
                // For 'seeding' and 'nurturing' phases:
                // The inlineAcknowledgment is already woven into primaryResponse.message
                // No modal needed - it happens naturally in conversation
            } else {
                console.log('[useUnifiedChat] No stringMoment in response');
            }

            return { message: multiVoiceResponse.primaryResponse.message };

        } catch (err) {
            console.error('[useUnifiedChat] Error in handleMessage:', err);
            setError(err instanceof Error ? err.message : 'Failed to send message');

            // Add fallback error message
            const errorMessage: UnifiedMessage = {
                id: `error-${Date.now()}`,
                role: 'assistant',
                content: "I'm having trouble responding right now. Please try again.",
                personaId: conversationState.primaryPersonaId,
                timestamp: new Date()
            };
            setMessages(prev => [...prev, errorMessage]);

            return null;
        } finally {
            setIsLoading(false);
        }
    }, [conversationState, messages, roomId, userId, isLoading, getConversationContext, unlockedPersonas]);

    /**
     * Handle gravitation: user clicks to continue with a specific persona
     */
    const handleGravitation = useCallback((newPrimaryPersonaId: string) => {
        console.log(`[useUnifiedChat] Gravitating from ${conversationState.primaryPersonaId} to ${newPrimaryPersonaId}`);

        // Update conversation state
        setConversationState(prev => ({
            ...prev,
            primaryPersonaId: newPrimaryPersonaId,
            gravitationHistory: [
                ...prev.gravitationHistory,
                {
                    personaId: newPrimaryPersonaId,
                    chosenAt: prev.turnCount
                }
            ],
            // Reset lastInterjectors when switching (allows previous primary to interject)
            lastInterjectors: [prev.primaryPersonaId]
        }));

        // Clear any pending hop suggestions
        setPendingHopSuggestion(null);

        // Add a system message indicating the switch
        const transitionMessage: UnifiedMessage = {
            id: `transition-${Date.now()}`,
            role: 'system',
            content: `_Now continuing with ${getPersonaName(newPrimaryPersonaId)}_`,
            personaId: newPrimaryPersonaId,
            timestamp: new Date(),
            metadata: { isTransition: true }
        };

        setMessages(prev => [...prev, transitionMessage]);

        // Unlock the persona if not already unlocked
        if (!unlockedPersonas.includes(newPrimaryPersonaId)) {
            unlockPersona(newPrimaryPersonaId);
        }

    }, [conversationState.primaryPersonaId, conversationState.turnCount, unlockedPersonas]);

    /**
     * Internal handler for string moment detection
     */
    const handleStringMomentInternal = useCallback((stringMoment: StringMoment) => {
        console.log('[useUnifiedChat] String moment detected:', stringMoment);

        // Get recent messages for context
        const recentMessages = messages.slice(-5).map(m => ({
            role: m.role,
            content: m.content
        }));

        // Build full StringMomentData from the detection
        const momentData = buildStringMomentData(
            stringMoment,
            conversationState.primaryPersonaId,
            recentMessages
        );

        setPendingStringMoment(momentData);
        setShowStringModal(true);
    }, [messages, conversationState.primaryPersonaId]);

    /**
     * Dismiss string moment modal
     */
    const dismissStringMoment = useCallback(() => {
        setPendingStringMoment(null);
        setShowStringModal(false);
    }, []);

    /**
     * Confirm string creation (called from modal)
     */
    const confirmStringCreation = useCallback(async (
        edits: { title?: string; tags?: string[]; additionalThought?: string }
    ) => {
        if (!pendingStringMoment || !userId) return;

        try {
            const result = await createStringFromMoment(
                userId,
                pendingStringMoment,
                edits
            );

            if (result.success) {
                console.log('[useUnifiedChat] String created:', result.stringId);
            } else {
                console.error('[useUnifiedChat] Failed to create string:', result.error);
            }

        } catch (err) {
            console.error('[useUnifiedChat] Failed to create string:', err);
        } finally {
            dismissStringMoment();
        }
    }, [pendingStringMoment, userId, dismissStringMoment]);

    /**
     * Switch to a different persona (legacy function, now uses handleGravitation)
     */
    const switchToPersona = useCallback((personaId: string) => {
        handleGravitation(personaId);
        return true;
    }, [handleGravitation]);

    /**
     * Unlock a persona (adds to sidebar, stored in session)
     */
    const unlockPersona = useCallback(async (personaId: string) => {
        if (unlockedPersonas.includes(personaId)) return;

        // Update local state
        setUnlockedPersonas(prev => [...prev, personaId]);

        // Persist to session
        if (sessionId) {
            await unlockPersonaInSession(sessionId, personaId);
        }
    }, [sessionId, unlockedPersonas]);

    /**
     * Accept persona hop suggestion (legacy function for backwards compat)
     */
    const acceptHopSuggestion = useCallback(async () => {
        if (!pendingHopSuggestion) return;

        const { personaId, introMessage } = pendingHopSuggestion;

        // Use gravitation to switch
        handleGravitation(personaId);

        // Add the persona's intro message
        const introMsg: UnifiedMessage = {
            id: `hop-intro-${Date.now()}`,
            role: 'assistant',
            content: introMessage,
            personaId: personaId,
            timestamp: new Date()
        };

        setMessages(prev => [...prev, introMsg]);
        if (sessionId) {
            await saveChatMessage(sessionId, userId, 'assistant', introMessage, personaId);
        }

        setPendingHopSuggestion(null);
    }, [pendingHopSuggestion, handleGravitation, roomId, userId]);

    /**
     * Dismiss hop suggestion
     */
    const dismissHopSuggestion = useCallback(() => {
        setPendingHopSuggestion(null);
    }, []);

    /**
     * Handle Kai intervention for multi-domain (legacy)
     */
    const handleKaiDomainChoice = useCallback((chosenPersonaId: string) => {
        setNeedsKaiIntervention(false);
        setDetectedDomains([]);

        if (chosenPersonaId !== activePersonaId) {
            handleGravitation(chosenPersonaId);
        }
    }, [activePersonaId, handleGravitation]);

    /**
     * Clear conversation and reset to fresh state
     */
    const clearConversation = useCallback(async () => {
        console.log('[useUnifiedChat] clearConversation called');

        if (!roomId || !userId) {
            console.warn('[useUnifiedChat] Cannot clear: missing roomId or userId');
            return;
        }

        try {
            // Clear session (this deletes all messages and resets personas)
            if (sessionId) {
                const success = await clearSession(sessionId, userId);
                console.log('[useUnifiedChat] clearSession result:', success);
            }

            // Reset all local state FIRST before creating new session
            setMessages([]);
            setActivePersonaId('kai');
            setUnlockedPersonas(['kai']);
            setConversationState(createInitialConversationState('kai'));
            setLastMultiVoiceResponse(null);
            setPendingHopSuggestion(null);
            setPendingStringMoment(null);
            setShowStringModal(false);
            setNeedsKaiIntervention(false);
            setDetectedDomains([]);
            setError(null);
            turnCountRef.current = 0;
            contextCacheRef.current = null;

            // Clear session tags (for string matching)
            clearSessionTags();

            // Clear session storage so greeting shows again
            try {
                sessionStorage.removeItem(SESSION_KEY_GREETED);
                sessionStorage.removeItem(SESSION_KEY_GREETING);
            } catch (e) {
                console.warn('Could not clear session storage:', e);
            }

            // IMPORTANT: Create a new fresh session immediately
            // This prevents stale data from reappearing when navigating back
            const newSession = await getOrCreateActiveSession(userId);
            if (newSession) {
                console.log('[useUnifiedChat] Created fresh session:', newSession.id);
                setSessionId(newSession.id);
                setUnlockedPersonas(newSession.unlocked_personas || ['kai']);
            } else {
                console.warn('[useUnifiedChat] Failed to create new session after clear');
                setSessionId(null);
            }

        } catch (error) {
            console.error('[useUnifiedChat] Error clearing conversation:', error);
        }
    }, [roomId, userId, sessionId, clearSessionTags]);


    /**
     * Reset state (for major changes)
     */
    const reset = useCallback(() => {
        setMessages([]);
        setActivePersonaId('kai');
        setUnlockedPersonas(['kai']);
        setIsLoading(false);
        setConversationState(createInitialConversationState('kai'));
        setLastMultiVoiceResponse(null);
        setPendingHopSuggestion(null);
        setPendingStringMoment(null);
        setShowStringModal(false);
        setNeedsKaiIntervention(false);
        setDetectedDomains([]);
        setError(null);
        turnCountRef.current = 0;
        contextCacheRef.current = null;
    }, []);

    return {
        // Core state
        messages,
        activePersonaId,
        unlockedPersonas,
        isLoading,
        loadingMessages,
        error,

        // Multi-voice state
        conversationState,
        lastMultiVoiceResponse,

        // String moment state
        pendingStringMoment,
        showStringModal,

        // Legacy state (backwards compatibility)
        pendingHopSuggestion,
        isAnalyzing,
        needsKaiIntervention,
        detectedDomains,

        // Core actions
        handleMessage,
        handleGravitation,
        switchToPersona,
        unlockPersona,

        // String moment actions
        handleStringMoment: handleStringMomentInternal,
        dismissStringMoment,
        confirmStringCreation,

        // Legacy actions (backwards compatibility)
        acceptHopSuggestion,
        dismissHopSuggestion,
        handleKaiDomainChoice,

        // Utility
        clearConversation,
        reset,
        getPersonaName
    };
}
