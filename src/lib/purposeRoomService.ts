/**
 * Purpose Room Service
 * 
 * Handles room operations: saving rooms, cleanup on logout, and message persistence.
 */

import { supabase } from './supabase';
import { ChatMessage } from './gemini';
import { logger } from './logger';

/**
 * Save a room to prevent it from being deleted on logout
 */
export async function saveRoom(roomId: string, userId: string): Promise<boolean> {
    const { data, error } = await supabase
        .rpc('save_purpose_room', {
            room_uuid: roomId,
            user_uuid: userId
        });

    if (error) {
        console.error('Error saving room:', error);
        return false;
    }

    return data === true;
}

/**
 * Perform cleanup on user logout:
 * - Clear messages from default room for this user
 * - Delete all unsaved rooms (and their messages)
 * - Clear unlocked personas (reset to only Kai)
 * - Clear session storage for fresh greeting on next login
 */
export async function logoutCleanup(userId: string): Promise<void> {
    // Clear session storage for greeting state
    try {
        sessionStorage.removeItem('purpose_gatekeeper_greeted');
        sessionStorage.removeItem('purpose_gatekeeper_greeting');
    } catch (e) {
        console.warn('Could not clear session storage:', e);
    }

    // Note: Persona unlocks are now per-session via chat_sessions.unlocked_personas
    // Clearing the session handles this automatically - no separate table needed

    const { error } = await supabase
        .rpc('user_logout_cleanup', {
            user_uuid: userId
        });

    if (error) {
        console.error('Error during logout cleanup:', error);
    }
}

/**
 * Save a chat message to the database
 * @param personaId - Optional persona ID for tracking which persona sent/received the message
 */
export async function saveMessage(
    roomId: string,
    userId: string,
    role: 'user' | 'assistant',
    content: string,
    personaId?: string | null
): Promise<string | null> {
    const messageData: any = {
        room_id: roomId,
        user_id: userId,
        role,
        content
    };

    // Add persona_id if provided (column may not exist in older DBs)
    if (personaId) {
        messageData.persona_id = personaId;
    }

    const { data, error } = await supabase
        .from('room_messages')
        .insert(messageData)
        .select('id')
        .single();

    if (error) {
        console.error('Error saving message:', error);
        return null;
    }

    return data.id;
}

/**
 * Fetch all messages for a room (for the current user in default room, or all in personal rooms)
 */
export async function fetchRoomMessages(roomId: string): Promise<ChatMessage[]> {
    const { data, error } = await supabase
        .from('room_messages')
        .select('role, content, persona_id')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true });

    if (error) {
        console.error('Error fetching room messages:', error);
        return [];
    }

    return data.map(msg => ({
        role: msg.role as 'user' | 'assistant',
        content: msg.content,
        personaId: msg.persona_id || 'kai'
    }));
}

/**
 * Update a room's saved status directly (for optimistic UI updates after save)
 */
export async function markRoomAsSaved(roomId: string): Promise<boolean> {
    const { error } = await supabase
        .from('purpose_rooms')
        .update({ is_saved: true })
        .eq('id', roomId);

    if (error) {
        console.error('Error marking room as saved:', error);
        return false;
    }

    return true;
}

/**
 * Clear all messages for a user in a specific room
 */
export async function clearRoomMessages(roomId: string, userId: string): Promise<boolean> {
    logger.debug('Clearing messages for room:', roomId, 'user:', userId);

    const { data, error, count } = await supabase
        .from('room_messages')
        .delete()
        .eq('room_id', roomId)
        .eq('user_id', userId)
        .select();

    if (error) {
        console.error('Error clearing room messages:', error);
        return false;
    }

    logger.debug('Deleted messages count:', data?.length ?? 0);
    return true;
}
