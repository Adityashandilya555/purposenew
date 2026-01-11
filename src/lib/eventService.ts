/**
 * Event Service
 * 
 * Handles CRUD operations for startup events, personas, and sessions.
 * Prompts are stored as data in DB (Convo-Lang style), not hardcoded.
 */

import { supabase } from './supabase';
import { logger } from './logger';

// ============================================================================
// TYPES
// ============================================================================

// Conversation style types
export type ConversationStyle = 'reflective' | 'provocative' | 'supportive';

// Questionnaire with metadata for matching
export interface EventQuestionnaire {
    question: string;
    weight: 'high' | 'medium' | 'low';
    type: 'freetext' | 'categorical' | 'scale';
    param_key: string;  // auto-generated snake_case
}

// Group formation configuration
export interface EventGroupConfig {
    min_size: number;
    max_size: number;
    similarity_threshold: number;
}

export interface StartupEvent {
    id: string;
    event_name: string;
    event_theme: string;

    // Series positioning
    day_number: number;        // 1-7
    total_days: number;        // 3-7

    // Conversation configuration
    style: ConversationStyle;
    target_duration_minutes: number;  // 3-7

    // Questionnaires with metadata
    questionnaires: EventQuestionnaire[];

    // Group formation settings
    group_config: EventGroupConfig;

    // Status fields
    is_active: boolean;
    status: 'draft' | 'active' | 'ended';
    thread_room_id: string | null;
    created_at: string;
    updated_at: string;
}

export interface EventPersona {
    id: string;
    event_id: string;
    display_order: number;
    name: string;
    avatar_url: string | null;
    style_description: string | null;
    system_prompt: string;
    extraction_schema: Record<string, any> | null;
    handoff_template: string | null;
    opening_message: string | null;
    objectives: string[];
    created_at: string;
}

export interface EventParamSchema {
    id: string;
    event_id: string;
    param_key: string;
    param_type: 'categorical' | 'freetext' | 'scale';
    param_weight: number;
    possible_values: string[] | null;
    scale_max: number;
    display_order: number;
}

export interface EventSession {
    id: string;
    user_id: string;
    event_id: string;
    current_persona_order: number;
    objectives_met: string[];
    extracted_params: Record<string, any>;
    embedding: number[] | null;
    status: 'in_progress' | 'completed';
    started_at: string;
    completed_at: string | null;
}

export interface EventSessionMessage {
    id: string;
    session_id: string;
    persona_order: number;
    role: 'user' | 'assistant';
    content: string;
    extracted_params: Record<string, any>;
    created_at: string;
}

// ============================================================================
// EVENT OPERATIONS
// ============================================================================

/**
 * Get the currently active event OR the most recent ended event
 */
export async function getActiveEvent(): Promise<StartupEvent | null> {
    // First try to find an active event
    const { data: activeData, error: activeError } = await supabase
        .from('startup_events')
        .select('*')
        .eq('is_active', true)
        .single();

    if (!activeError && activeData) {
        return activeData;
    }

    // If no active event, check for a recently ended event
    const { data: endedData, error: endedError } = await supabase
        .from('startup_events')
        .select('*')
        .eq('status', 'ended')
        .order('updated_at', { ascending: false })
        .limit(1)
        .single();

    if (!endedError && endedData) {
        return endedData;
    }

    logger.debug('No active or ended event found');
    return null;
}

/**
 * Get all events (for admin)
 */
export async function getAllEvents(): Promise<StartupEvent[]> {
    const { data, error } = await supabase
        .from('startup_events')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching events:', error);
        return [];
    }

    return data || [];
}

/**
 * Create a new event
 */
export async function createEvent(
    eventConfig: {
        event_name: string;
        event_theme: string;
        day_number?: number;
        total_days?: number;
        style?: ConversationStyle;
        target_duration_minutes?: number;
        questionnaires?: EventQuestionnaire[];
        group_config?: EventGroupConfig;
    }
): Promise<StartupEvent | null> {
    const {
        event_name,
        event_theme,
        day_number = 1,
        total_days = 5,
        style = 'reflective',
        target_duration_minutes = 5,
        questionnaires = [],
        group_config = { min_size: 3, max_size: 6, similarity_threshold: 0.5 }
    } = eventConfig;

    const { data, error } = await supabase
        .from('startup_events')
        .insert({
            event_name,
            event_theme,
            day_number,
            total_days,
            style,
            target_duration_minutes,
            questionnaires,
            group_config
        })
        .select()
        .single();

    if (error) {
        console.error('Error creating event:', error);
        return null;
    }

    return data;
}

/**
 * Update an event
 */
export async function updateEvent(
    eventId: string,
    updates: Partial<StartupEvent>
): Promise<boolean> {
    const { error } = await supabase
        .from('startup_events')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', eventId);

    if (error) {
        console.error('Error updating event:', error);
        return false;
    }

    return true;
}

/**
 * Activate an event (deactivates all others)
 * Creates a thread room for the event with AI-generated summary
 */
export async function activateEvent(eventId: string): Promise<boolean> {
    // Deactivate all events first
    await supabase
        .from('startup_events')
        .update({ is_active: false, status: 'draft' })
        .neq('id', eventId);

    // Fetch the event to get its details for thread creation
    const { data: event } = await supabase
        .from('startup_events')
        .select('*')
        .eq('id', eventId)
        .single();

    if (!event) {
        console.error('Event not found:', eventId);
        return false;
    }

    let threadRoomId = event.thread_room_id;

    // Create thread room if doesn't exist
    if (!threadRoomId) {
        // Extract hashtags from questionnaires for color scheme
        const hashtags = extractHashtagsFromEvent(event.questionnaires || []);

        // Create the thread room
        const { data: newThread, error: threadError } = await supabase
            .from('thread_rooms')
            .insert({
                title: event.event_name,
                description: event.event_theme,
                primary_hashtags: hashtags,
                string_count: 0
            })
            .select('id')
            .single();

        if (threadError || !newThread) {
            console.error('Error creating thread room:', threadError);
        } else {
            threadRoomId = newThread.id;

            // Generate and save AI summary for the thread
            try {
                const { generateEventThreadSummary } = await import('./gemini');
                const { saveAISummary } = await import('./threadAIService');

                const summary = await generateEventThreadSummary(
                    event.event_name,
                    event.event_theme,
                    event.questionnaires || []
                );

                await saveAISummary(threadRoomId, summary, 0, []);
                logger.debug('Event thread AI summary generated');
            } catch (aiError) {
                console.warn('Could not generate AI summary:', aiError);
                // Continue without AI summary - not critical
            }
        }
    }

    // Activate the event with thread_room_id
    const { error } = await supabase
        .from('startup_events')
        .update({
            is_active: true,
            status: 'active',
            thread_room_id: threadRoomId,
            updated_at: new Date().toISOString()
        })
        .eq('id', eventId);

    if (error) {
        console.error('Error activating event:', error);
        return false;
    }

    return true;
}

/**
 * Extract hashtags from event questionnaires for thread color scheme
 * Handles both old format (string[]) and new format (EventQuestionnaire[])
 */
function extractHashtagsFromEvent(questionnaires: EventQuestionnaire[] | string[]): string[] {
    // Extract meaningful keywords from questionnaires
    const keywords: string[] = [];

    questionnaires.forEach((q: EventQuestionnaire | string) => {
        // Handle both old string format and new object format
        const questionText = typeof q === 'string' ? q : q.question;

        if (!questionText) return;

        // Extract words that could be hashtags (4+ chars, no special chars)
        const words = questionText.toLowerCase()
            .replace(/[^a-z\s]/g, '')
            .split(/\s+/)
            .filter(w => w.length >= 4 && !['what', 'your', 'have', 'been', 'with', 'that', 'this', 'from', 'they', 'about', 'would', 'could', 'should', 'does', 'when', 'where', 'which', 'there', 'their'].includes(w));

        keywords.push(...words);
    });

    // Return unique keywords as hashtags (max 5)
    return [...new Set(keywords)].slice(0, 5);
}


/**
 * End an event (keeps thread, marks as ended)
 */
export async function endEvent(eventId: string): Promise<boolean> {
    const { error } = await supabase
        .from('startup_events')
        .update({
            is_active: false,
            status: 'ended',
            updated_at: new Date().toISOString()
        })
        .eq('id', eventId);

    if (error) {
        console.error('Error ending event:', error);
        return false;
    }

    return true;
}

/**
 * Delete an event permanently (cascades to personas, sessions, etc.)
 */
export async function deleteEvent(eventId: string): Promise<boolean> {
    const { error } = await supabase
        .from('startup_events')
        .delete()
        .eq('id', eventId);

    if (error) {
        console.error('Error deleting event:', error);
        return false;
    }

    return true;
}

/**
 * Get an ended event by ID (for viewing threads)
 */
export async function getEndedEvent(eventId: string): Promise<StartupEvent | null> {
    const { data, error } = await supabase
        .from('startup_events')
        .select('*')
        .eq('id', eventId)
        .eq('status', 'ended')
        .single();

    if (error) {
        logger.debug('No ended event found:', error.message);
        return null;
    }

    return data;
}


// ============================================================================
// PERSONA OPERATIONS
// ============================================================================

/**
 * Get personas for an event (ordered by display_order)
 */
export async function getEventPersonas(eventId: string): Promise<EventPersona[]> {
    const { data, error } = await supabase
        .from('event_personas')
        .select('*')
        .eq('event_id', eventId)
        .order('display_order', { ascending: true });

    if (error) {
        console.error('Error fetching personas:', error);
        return [];
    }

    return data || [];
}

/**
 * Save personas for an event (upsert)
 */
export async function saveEventPersonas(
    eventId: string,
    personas: Omit<EventPersona, 'id' | 'event_id' | 'created_at'>[]
): Promise<boolean> {
    // Delete existing personas first
    await supabase
        .from('event_personas')
        .delete()
        .eq('event_id', eventId);

    // Insert new personas
    const { error } = await supabase
        .from('event_personas')
        .insert(
            personas.map((p, index) => ({
                ...p,
                event_id: eventId,
                display_order: index + 1
            }))
        );

    if (error) {
        console.error('Error saving personas:', error);
        return false;
    }

    return true;
}

/**
 * Update a single persona's avatar
 */
export async function updatePersonaAvatar(
    personaId: string,
    avatarUrl: string
): Promise<boolean> {
    const { error } = await supabase
        .from('event_personas')
        .update({ avatar_url: avatarUrl })
        .eq('id', personaId);

    if (error) {
        console.error('Error updating persona avatar:', error);
        return false;
    }

    return true;
}

// ============================================================================
// PARAM SCHEMA OPERATIONS
// ============================================================================

/**
 * Get param schema for an event
 */
export async function getEventParamSchema(eventId: string): Promise<EventParamSchema[]> {
    const { data, error } = await supabase
        .from('event_param_schema')
        .select('*')
        .eq('event_id', eventId)
        .order('display_order', { ascending: true });

    if (error) {
        console.error('Error fetching param schema:', error);
        return [];
    }

    return data || [];
}

/**
 * Save param schema for an event
 */
export async function saveEventParamSchema(
    eventId: string,
    schema: Omit<EventParamSchema, 'id' | 'event_id'>[]
): Promise<boolean> {
    // Delete existing schema first
    await supabase
        .from('event_param_schema')
        .delete()
        .eq('event_id', eventId);

    // Insert new schema
    const { error } = await supabase
        .from('event_param_schema')
        .insert(
            schema.map(s => ({
                event_id: eventId,
                ...s
            }))
        );

    if (error) {
        console.error('Error saving param schema:', error);
        return false;
    }

    return true;
}

// ============================================================================
// SESSION OPERATIONS
// ============================================================================

/**
 * Start or resume an event session
 */
export async function startEventSession(eventId: string): Promise<EventSession | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    // Check for existing session
    const { data: existing } = await supabase
        .from('event_sessions')
        .select('*')
        .eq('user_id', user.id)
        .eq('event_id', eventId)
        .single();

    if (existing) {
        return existing;
    }

    // Create new session
    const { data, error } = await supabase
        .from('event_sessions')
        .insert({
            user_id: user.id,
            event_id: eventId
        })
        .select()
        .single();

    if (error) {
        console.error('Error creating session:', error);
        return null;
    }

    return data;
}

/**
 * Update session progress
 */
export async function updateEventSession(
    sessionId: string,
    updates: Partial<EventSession>
): Promise<boolean> {
    const { error } = await supabase
        .from('event_sessions')
        .update(updates)
        .eq('id', sessionId);

    if (error) {
        console.error('Error updating session:', error);
        return false;
    }

    return true;
}

/**
 * Complete a session
 */
export async function completeEventSession(
    sessionId: string,
    extractedParams: Record<string, any>,
    embedding: number[]
): Promise<boolean> {
    const { error } = await supabase
        .from('event_sessions')
        .update({
            status: 'completed',
            extracted_params: extractedParams,
            embedding,
            completed_at: new Date().toISOString()
        })
        .eq('id', sessionId);

    if (error) {
        console.error('Error completing session:', error);
        return false;
    }

    return true;
}

/**
 * Get session messages
 */
export async function getSessionMessages(sessionId: string): Promise<EventSessionMessage[]> {
    const { data, error } = await supabase
        .from('event_session_messages')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true });

    if (error) {
        console.error('Error fetching session messages:', error);
        return [];
    }

    return data || [];
}

/**
 * Add a message to session
 */
export async function addSessionMessage(
    sessionId: string,
    personaOrder: number,
    role: 'user' | 'assistant',
    content: string,
    extractedParams: Record<string, any> = {}
): Promise<EventSessionMessage | null> {
    const { data, error } = await supabase
        .from('event_session_messages')
        .insert({
            session_id: sessionId,
            persona_order: personaOrder,
            role,
            content,
            extracted_params: extractedParams
        })
        .select()
        .single();

    if (error) {
        console.error('Error adding session message:', error);
        return null;
    }

    return data;
}

/**
 * Delete/reset an event session - clears messages and resets progress
 */
export async function deleteEventSession(sessionId: string): Promise<boolean> {
    try {
        // First delete all messages for this session
        const { error: msgError } = await supabase
            .from('event_session_messages')
            .delete()
            .eq('session_id', sessionId);

        if (msgError) {
            console.error('Error deleting session messages:', msgError);
            return false;
        }

        // Then delete the session itself
        const { error: sessionError } = await supabase
            .from('event_sessions')
            .delete()
            .eq('id', sessionId);

        if (sessionError) {
            console.error('Error deleting session:', sessionError);
            return false;
        }

        return true;
    } catch (error) {
        console.error('Error in deleteEventSession:', error);
        return false;
    }
}
