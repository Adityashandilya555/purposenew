/**
 * useGatekeeperFlow Hook
 * 
 * Provides Kai's initial greeting for new conversations.
 * Simplified version - uses session storage to cache greetings.
 */

import { useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { PERSONA_CONFIGS } from '../lib/personaConfigs';

// Session storage keys for greeting persistence
const SESSION_KEY_GREETED = 'purpose_gatekeeper_greeted';
const SESSION_KEY_GREETING = 'purpose_gatekeeper_greeting';

interface GatekeeperState {
    isLoading: boolean;
    initialGreeting: string | null;
    hasBeenGreeted: boolean;
}

/**
 * Get initial greeting for first-time users
 */
function getInitialGreeting(): string {
    const kaiConfig = PERSONA_CONFIGS['kai'];
    const greeting = `Hey. I'm Kai.

I'm the first person you'll talk to here. My job isn't to fix everything—it's to figure out what's actually going on and get you to someone who can help.

Tell me what's happening. Real version, not the polished one.`;

    return greeting;
}

/**
 * Check if user has recent session history
 * Now uses chat_messages table (unified architecture)
 */
async function checkUserHistory(userId: string): Promise<{
    hasHistory: boolean;
    lastPersonaId: string | null;
    lastPersonaName: string | null;
}> {
    try {
        // Check for recent messages in any session
        const { data: messages } = await supabase
            .from('chat_messages')
            .select('session_id, persona_id, created_at')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(1);

        if (!messages || messages.length === 0) {
            return { hasHistory: false, lastPersonaId: null, lastPersonaName: null };
        }

        // Get the message's persona directly (no need for room lookup)
        const lastPersonaId = messages[0].persona_id;
        if (lastPersonaId && lastPersonaId !== 'kai') {
            const personaConfig = PERSONA_CONFIGS[lastPersonaId];
            return {
                hasHistory: true,
                lastPersonaId: lastPersonaId,
                lastPersonaName: personaConfig?.name || lastPersonaId
            };
        }

        return { hasHistory: false, lastPersonaId: null, lastPersonaName: null };
    } catch {
        return { hasHistory: false, lastPersonaId: null, lastPersonaName: null };
    }
}


export function useGatekeeperFlow(roomId: string, userId: string) {
    const [state, setState] = useState<GatekeeperState>({
        isLoading: false,
        initialGreeting: null,
        hasBeenGreeted: false
    });

    /**
     * Initialize with greeting
     * Checks user history and shows appropriate greeting
     */
    const initializeWithGreeting = useCallback(async () => {
        if (state.hasBeenGreeted) return;

        // Check session storage first to avoid redundant API calls
        try {
            const sessionGreeted = sessionStorage.getItem(SESSION_KEY_GREETED);
            const cachedGreeting = sessionStorage.getItem(SESSION_KEY_GREETING);

            if (sessionGreeted === 'true' && cachedGreeting) {
                setState({
                    isLoading: false,
                    initialGreeting: cachedGreeting,
                    hasBeenGreeted: true
                });
                return;
            }
        } catch {
            // Session storage not available (e.g., private browsing)
        }

        setState(prev => ({ ...prev, isLoading: true }));

        try {
            // Check if user has recent persona room history
            const history = await checkUserHistory(userId);

            let greeting: string;

            if (history.hasHistory && history.lastPersonaId && history.lastPersonaName) {
                // Returning user - simple acknowledgment
                greeting = `You're back. Last time you were talking with ${history.lastPersonaName}. 

Want to pick up where you left off, or is there something new on your mind?`;
            } else {
                // New user - show initial greeting
                greeting = getInitialGreeting();
            }

            // Persist to session storage
            try {
                sessionStorage.setItem(SESSION_KEY_GREETED, 'true');
                sessionStorage.setItem(SESSION_KEY_GREETING, greeting);
            } catch {
                // Ignore storage errors
            }

            setState({
                isLoading: false,
                initialGreeting: greeting,
                hasBeenGreeted: true
            });
        } catch (error) {
            console.error('Failed to initialize greeting:', error);
            // Fallback to default greeting
            const fallbackGreeting = getInitialGreeting();
            setState({
                isLoading: false,
                initialGreeting: fallbackGreeting,
                hasBeenGreeted: true
            });
        }
    }, [userId, state.hasBeenGreeted]);

    /**
     * Reset gatekeeper (for new conversations or room changes)
     */
    const reset = useCallback(() => {
        // Clear session storage
        try {
            sessionStorage.removeItem(SESSION_KEY_GREETED);
            sessionStorage.removeItem(SESSION_KEY_GREETING);
        } catch {
            // Ignore storage errors
        }

        setState({
            isLoading: false,
            initialGreeting: null,
            hasBeenGreeted: false
        });
    }, []);

    return {
        // State
        isLoading: state.isLoading,
        initialGreeting: state.initialGreeting,
        hasBeenGreeted: state.hasBeenGreeted,

        // Actions
        initializeWithGreeting,
        reset
    };
}
