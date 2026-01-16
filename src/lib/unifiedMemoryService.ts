/**
 * Unified Memory Service
 * 
 * Provides cross-room memory injection for personas.
 * Fetches relevant context from other conversations to maintain continuity.
 */

import { supabase } from './supabase';

// Persona metadata stub - original persona system has been removed
// This is kept for backward compatibility with legacy functions
const PERSONA_METADATA: Record<string, { name: string }> = {};

export interface MemoryContext {
    sessionId: string;       // Changed from roomId
    sessionTitle: string;    // Changed from roomName
    personaId: string | null;
    personaName: string | null;
    role: 'user' | 'assistant';
    content: string;
    createdAt: Date;
    // Backward compatibility aliases
    roomId?: string;
    roomName?: string;
}

export interface UnifiedMemory {
    recentInsights: MemoryContext[];
    relatedContext: MemoryContext[];
    topicsDiscussed: string[];
}

/**
 * Fetch cross-room memory for a user
 * Returns recent messages from other rooms that may be relevant to current conversation
 */
export async function fetchCrossRoomMemory(
    userId: string,
    currentRoomId: string,
    limit: number = 10
): Promise<MemoryContext[]> {
    try {
        const { data, error } = await supabase
            .rpc('get_cross_room_memory', {
                p_user_id: userId,
                p_current_room_id: currentRoomId,
                p_limit: limit
            });

        if (error) {
            console.warn('Cross-room memory fetch failed, using fallback:', error);
            return await fetchCrossRoomMemoryFallback(userId, currentRoomId, limit);
        }

        return (data || []).map((row: any) => ({
            roomId: row.room_id,
            roomName: row.room_name || 'Unknown Room',
            personaId: row.persona_id,
            personaName: row.persona_id ? PERSONA_METADATA[row.persona_id]?.name || null : null,
            role: row.role as 'user' | 'assistant',
            content: row.content,
            createdAt: new Date(row.created_at)
        }));
    } catch (error) {
        console.error('Error fetching cross-room memory:', error);
        return [];
    }
}

/**
 * Fallback query if RPC function doesn't exist yet
 * Now uses chat_messages table (unified architecture)
 */
async function fetchCrossRoomMemoryFallback(
    userId: string,
    currentSessionId: string,
    limit: number
): Promise<MemoryContext[]> {
    const { data, error } = await supabase
        .from('chat_messages')
        .select(`
            session_id,
            role,
            content,
            created_at,
            persona_id,
            chat_sessions!inner(title)
        `)
        .eq('user_id', userId)
        .neq('session_id', currentSessionId)
        .order('created_at', { ascending: false })
        .limit(limit);

    if (error) {
        console.error('Fallback memory fetch failed:', error);
        return [];
    }

    return (data || []).map((row: any) => ({
        sessionId: row.session_id,
        sessionTitle: row.chat_sessions?.title || 'Conversation',
        roomId: row.session_id,  // Backward compatibility
        roomName: row.chat_sessions?.title || 'Conversation',  // Backward compatibility
        personaId: row.persona_id,
        personaName: row.persona_id ? PERSONA_METADATA[row.persona_id]?.name || null : null,
        role: row.role as 'user' | 'assistant',
        content: row.content,
        createdAt: new Date(row.created_at)
    }));
}

/**
 * Fetch recent conversation from a specific session
 * Used when generating contextual handoff messages between personas
 */
export async function fetchRecentRoomContext(
    userId: string,
    fromSessionId: string,
    limit: number = 10
): Promise<MemoryContext[]> {
    try {
        const { data, error } = await supabase
            .from('chat_messages')
            .select(`
                session_id,
                role,
                content,
                created_at,
                persona_id,
                chat_sessions!inner(title)
            `)
            .eq('user_id', userId)
            .eq('session_id', fromSessionId)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('Failed to fetch session context:', error);
            return [];
        }

        // Reverse to get chronological order
        return (data || []).reverse().map((row: any) => ({
            sessionId: row.session_id,
            sessionTitle: row.chat_sessions?.title || 'Conversation',
            roomId: row.session_id,  // Backward compatibility
            roomName: row.chat_sessions?.title || 'Conversation',  // Backward compatibility
            personaId: row.persona_id,
            personaName: row.persona_id ? PERSONA_METADATA[row.persona_id]?.name || null : null,
            role: row.role as 'user' | 'assistant',
            content: row.content,
            createdAt: new Date(row.created_at)
        }));
    } catch (error) {
        console.error('Error fetching session context:', error);
        return [];
    }
}

/**
 * Build memory injection text for persona prompts
 * This creates a context summary that can be injected into the persona system prompt
 */
export function buildMemoryInjection(memories: MemoryContext[]): string {
    if (memories.length === 0) {
        return '';
    }

    // Group by persona
    const byPersona: Record<string, MemoryContext[]> = {};
    memories.forEach(m => {
        const key = m.personaName || 'other conversations';
        if (!byPersona[key]) byPersona[key] = [];
        byPersona[key].push(m);
    });

    let injection = `## CROSS-ROOM CONTEXT (from user's other conversations)

The user has discussed related topics in other rooms. Use this context to provide continuity, but don't reference it unless relevant.

`;

    for (const [personaName, contexts] of Object.entries(byPersona)) {
        injection += `### From ${personaName}:\n`;

        // Only include user messages as they represent what the user was exploring
        const userMessages = contexts.filter(c => c.role === 'user').slice(0, 3);
        userMessages.forEach(m => {
            const snippet = m.content.slice(0, 200) + (m.content.length > 200 ? '...' : '');
            injection += `- "${snippet}"\n`;
        });
        injection += '\n';
    }

    injection += `Remember: Reference this context ONLY if it directly relates to what the user is currently asking. Otherwise, focus on the current conversation.\n`;

    return injection;
}

/**
 * Detect if current message relates to topics from other rooms
 * Returns persona suggestions if topic overlap is detected
 */
export function detectTopicOverlap(
    currentMessage: string,
    memories: MemoryContext[]
): { hasOverlap: boolean; relevantPersonas: string[] } {
    const currentLower = currentMessage.toLowerCase();
    const relevantPersonas: Set<string> = new Set();

    memories.forEach(m => {
        // Check if any words from memory appear in current message
        const memoryWords = m.content.toLowerCase().split(/\s+/).filter(w => w.length > 4);
        const overlap = memoryWords.filter(w => currentLower.includes(w));

        if (overlap.length >= 2 && m.personaId) {
            relevantPersonas.add(m.personaId);
        }
    });

    return {
        hasOverlap: relevantPersonas.size > 0,
        relevantPersonas: Array.from(relevantPersonas)
    };
}

/**
 * Get unified memory context for a user's current conversation
 */
export async function getUnifiedMemory(
    userId: string,
    currentRoomId: string,
    currentPersonaId: string | null
): Promise<UnifiedMemory> {
    const memories = await fetchCrossRoomMemory(userId, currentRoomId, 15);

    // Filter out messages from the same persona (not "cross" context)
    const crossPersonaMemories = currentPersonaId
        ? memories.filter(m => m.personaId !== currentPersonaId)
        : memories;

    // Extract topics from user messages
    const topicsSet: Set<string> = new Set();
    crossPersonaMemories
        .filter(m => m.role === 'user')
        .forEach(m => {
            // Simple topic extraction - could be enhanced with NLP
            const words = m.content.toLowerCase().split(/\s+/);
            words.forEach(w => {
                if (w.length > 5 && !['about', 'think', 'would', 'could', 'should', 'really'].includes(w)) {
                    topicsSet.add(w);
                }
            });
        });

    return {
        recentInsights: crossPersonaMemories.slice(0, 5),
        relatedContext: crossPersonaMemories.slice(5, 10),
        topicsDiscussed: Array.from(topicsSet).slice(0, 10)
    };
}

/**
 * Fetch ALL user conversations across ALL sessions (not just cross-session)
 * This provides complete conversation history for unified persona context
 */
export async function fetchAllUserConversation(
    userId: string,
    limit: number = 50
): Promise<MemoryContext[]> {
    try {
        const { data, error } = await supabase
            .from('chat_messages')
            .select(`
                session_id,
                role,
                content,
                created_at,
                persona_id,
                chat_sessions!inner(title)
            `)
            .eq('user_id', userId)
            .order('created_at', { ascending: true }) // Chronological order
            .limit(limit);

        if (error) {
            console.error('Failed to fetch all user conversation:', error);
            return [];
        }

        return (data || []).map((row: any) => ({
            sessionId: row.session_id,
            sessionTitle: row.chat_sessions?.title || 'Conversation',
            roomId: row.session_id,  // Backward compatibility
            roomName: row.chat_sessions?.title || 'Conversation',  // Backward compatibility
            personaId: row.persona_id,
            personaName: row.persona_id ? PERSONA_METADATA[row.persona_id]?.name || null : null,
            role: row.role as 'user' | 'assistant',
            content: row.content,
            createdAt: new Date(row.created_at)
        }));
    } catch (error) {
        console.error('Error fetching all user conversation:', error);
        return [];
    }
}

/**
 * Build FULL conversation context for persona prompts
 * This includes the complete history across all rooms, formatted as a running conversation
 */
export function buildFullConversationContext(memories: MemoryContext[]): string {
    if (memories.length === 0) {
        return '';
    }

    let context = `## COMPLETE CONVERSATION HISTORY

You have access to the user's ENTIRE conversation history across all personas. You MUST be aware of this context, but remember:
- You can ONLY respond to topics within YOUR domain
- If the user asks about something outside your domain, acknowledge the context briefly but suggest switching to the appropriate persona

### Conversation Timeline:
`;

    // Group consecutive messages by persona for readable formatting
    let lastPersona: string | null = null;

    memories.forEach(m => {
        const personaLabel = m.personaName || 'Gatekeeper';

        // Add persona header when conversation switches
        if (personaLabel !== lastPersona) {
            context += `\n**[With ${personaLabel}]**\n`;
            lastPersona = personaLabel;
        }

        const roleLabel = m.role === 'user' ? 'User' : personaLabel;
        const snippet = m.content.slice(0, 300) + (m.content.length > 300 ? '...' : '');
        context += `${roleLabel}: "${snippet}"\n`;
    });

    context += `
---
IMPORTANT: The above is the user's complete journey. Use this to understand their situation holistically. However, you MUST stay within your domain expertise. If they're asking about topics that belong to another persona, acknowledge what you know but direct them to switch personas.
`;

    return context;
}

// ============================================================================
// EVENT SESSION MEMORY (for 3-persona handoffs)
// ============================================================================

/**
 * Fetch event session context for handoffs between personas
 */
export async function fetchEventSessionContext(
    sessionId: string,
    upToPersonaOrder: number
): Promise<MemoryContext[]> {
    try {
        const { data, error } = await supabase
            .from('event_session_messages')
            .select('*')
            .eq('session_id', sessionId)
            .lte('persona_order', upToPersonaOrder)
            .order('created_at', { ascending: true });

        if (error) {
            console.error('Error fetching event session context:', error);
            return [];
        }

        return (data || []).map(msg => ({
            sessionId: msg.session_id,
            sessionTitle: `Persona ${msg.persona_order}`,
            personaId: `event_persona_${msg.persona_order}`,
            personaName: `Persona ${msg.persona_order}`,
            role: msg.role as 'user' | 'assistant',
            content: msg.content,
            createdAt: new Date(msg.created_at)
        }));
    } catch (error) {
        console.error('Error in fetchEventSessionContext:', error);
        return [];
    }
}

/**
 * Build handoff context for next persona in event flow
 */
export function buildEventHandoffContext(
    messages: MemoryContext[],
    currentPersonaName: string,
    nextPersonaName: string,
    extractedParams: Record<string, any>
): string {
    let context = `## HANDOFF FROM ${currentPersonaName}

${currentPersonaName} learned the following about the user:
`;

    if (Object.keys(extractedParams).length > 0) {
        Object.entries(extractedParams).forEach(([key, value]) => {
            context += `- ${key.replace(/_/g, ' ')}: ${value}\n`;
        });
    } else {
        context += '(Nothing explicitly extracted yet)\n';
    }

    context += `
### Conversation so far:
`;

    messages.forEach(m => {
        const roleLabel = m.role === 'user' ? 'User' : m.personaName || 'Persona';
        const snippet = m.content.slice(0, 200) + (m.content.length > 200 ? '...' : '');
        context += `${roleLabel}: "${snippet}"\n`;
    });

    context += `
---
Now continue as ${nextPersonaName}. Acknowledge what ${currentPersonaName} discovered, then focus on YOUR objectives. Make the transition feel natural, like you were listening in.
`;

    return context;
}
