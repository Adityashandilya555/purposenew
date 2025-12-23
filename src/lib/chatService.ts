/**
 * Chat Service
 * 
 * Manages chat sessions and messages with per-session persona unlocks.
 * Replaces the old purpose_rooms + room_messages approach.
 */

import { supabase } from './supabase';

export interface ChatSession {
    id: string;
    user_id: string;
    title: string;
    is_saved: boolean;
    is_active: boolean;
    unlocked_personas: string[];
    created_at: string;
    updated_at: string;
}

export interface ChatMessage {
    id: string;
    session_id: string;
    user_id: string;
    role: 'user' | 'assistant';
    content: string;
    persona_id: string | null;
    created_at: string;
}

/**
 * Get or create the user's active chat session
 */
export async function getOrCreateActiveSession(userId: string): Promise<ChatSession | null> {
    try {
        // First, try to get existing active session
        const { data: existing, error: fetchError } = await supabase
            .from('chat_sessions')
            .select('*')
            .eq('user_id', userId)
            .eq('is_active', true)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (fetchError) {
            console.error('Error fetching active session:', fetchError);
            return null;
        }

        if (existing) {
            return existing as ChatSession;
        }

        // No active session, create one
        const { data: newSession, error: createError } = await supabase
            .from('chat_sessions')
            .insert({
                user_id: userId,
                title: 'New Chat',
                is_active: true,
                unlocked_personas: ['kai']
            })
            .select()
            .single();

        if (createError) {
            console.error('Error creating session:', createError);
            return null;
        }

        return newSession as ChatSession;
    } catch (error) {
        console.error('Error in getOrCreateActiveSession:', error);
        return null;
    }
}

/**
 * Save a message to the session
 */
export async function saveMessage(
    sessionId: string,
    userId: string,
    role: 'user' | 'assistant',
    content: string,
    personaId?: string
): Promise<ChatMessage | null> {
    try {
        const { data, error } = await supabase
            .from('chat_messages')
            .insert({
                session_id: sessionId,
                user_id: userId,
                role,
                content,
                persona_id: personaId || null
            })
            .select()
            .single();

        if (error) {
            console.error('Error saving message:', error);
            return null;
        }

        // Update session's updated_at
        await supabase
            .from('chat_sessions')
            .update({ updated_at: new Date().toISOString() })
            .eq('id', sessionId);

        return data as ChatMessage;
    } catch (error) {
        console.error('Error in saveMessage:', error);
        return null;
    }
}

/**
 * Fetch messages for a session
 */
export async function fetchMessages(sessionId: string): Promise<ChatMessage[]> {
    try {
        const { data, error } = await supabase
            .from('chat_messages')
            .select('*')
            .eq('session_id', sessionId)
            .order('created_at', { ascending: true });

        if (error) {
            console.error('Error fetching messages:', error);
            return [];
        }

        return (data || []) as ChatMessage[];
    } catch (error) {
        console.error('Error in fetchMessages:', error);
        return [];
    }
}

/**
 * Clear the session - deletes messages and resets personas
 * If session is saved, just clears messages but keeps session
 * If not saved, deletes the whole session
 */
export async function clearSession(sessionId: string, userId: string): Promise<boolean> {
    try {
        // Delete the session (CASCADE will delete messages too)
        const { error } = await supabase
            .from('chat_sessions')
            .delete()
            .eq('id', sessionId)
            .eq('user_id', userId);

        if (error) {
            console.error('Error clearing session:', error);
            return false;
        }

        return true;
    } catch (error) {
        console.error('Error in clearSession:', error);
        return false;
    }
}

/**
 * Mark a session as saved
 */
export async function saveSessionForLater(sessionId: string, title?: string): Promise<boolean> {
    try {
        const updates: Record<string, unknown> = {
            is_saved: true,
            is_active: false  // Saved sessions are no longer active
        };

        if (title) {
            updates.title = title;
        }

        const { error } = await supabase
            .from('chat_sessions')
            .update(updates)
            .eq('id', sessionId);

        if (error) {
            console.error('Error saving session:', error);
            return false;
        }

        return true;
    } catch (error) {
        console.error('Error in saveSessionForLater:', error);
        return false;
    }
}

/**
 * Get saved sessions for a user
 */
export async function getSavedSessions(userId: string): Promise<ChatSession[]> {
    try {
        const { data, error } = await supabase
            .from('chat_sessions')
            .select('*')
            .eq('user_id', userId)
            .eq('is_saved', true)
            .order('updated_at', { ascending: false });

        if (error) {
            console.error('Error fetching saved sessions:', error);
            return [];
        }

        return (data || []) as ChatSession[];
    } catch (error) {
        console.error('Error in getSavedSessions:', error);
        return [];
    }
}

/**
 * Unlock a persona in the current session
 */
export async function unlockPersona(sessionId: string, personaId: string): Promise<boolean> {
    try {
        // Get current unlocked personas
        const { data: session, error: fetchError } = await supabase
            .from('chat_sessions')
            .select('unlocked_personas')
            .eq('id', sessionId)
            .single();

        if (fetchError || !session) {
            console.error('Error fetching session for unlock:', fetchError);
            return false;
        }

        const currentPersonas = session.unlocked_personas || ['kai'];

        // Don't add if already unlocked
        if (currentPersonas.includes(personaId)) {
            return true;
        }

        // Add new persona
        const updatedPersonas = [...currentPersonas, personaId];

        const { error: updateError } = await supabase
            .from('chat_sessions')
            .update({ unlocked_personas: updatedPersonas })
            .eq('id', sessionId);

        if (updateError) {
            console.error('Error unlocking persona:', updateError);
            return false;
        }

        return true;
    } catch (error) {
        console.error('Error in unlockPersona:', error);
        return false;
    }
}

/**
 * Get unlocked personas for a session
 */
export async function getUnlockedPersonas(sessionId: string): Promise<string[]> {
    try {
        const { data, error } = await supabase
            .from('chat_sessions')
            .select('unlocked_personas')
            .eq('id', sessionId)
            .single();

        if (error || !data) {
            return ['kai']; // Default
        }

        return data.unlocked_personas || ['kai'];
    } catch (error) {
        console.error('Error in getUnlockedPersonas:', error);
        return ['kai'];
    }
}

/**
 * Restore a saved session as active
 */
export async function restoreSession(sessionId: string, userId: string): Promise<boolean> {
    try {
        // First, deactivate any current active sessions
        await supabase
            .from('chat_sessions')
            .update({ is_active: false })
            .eq('user_id', userId)
            .eq('is_active', true);

        // Activate the restored session
        const { error } = await supabase
            .from('chat_sessions')
            .update({ is_active: true })
            .eq('id', sessionId);

        if (error) {
            console.error('Error restoring session:', error);
            return false;
        }

        return true;
    } catch (error) {
        console.error('Error in restoreSession:', error);
        return false;
    }
}
