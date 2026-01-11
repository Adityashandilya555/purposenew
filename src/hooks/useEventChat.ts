/**
 * useEventChat Hook
 * 
 * Manages event mode conversations with 3-persona handoffs.
 * Separate from regular chat to keep concerns isolated.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import {
    StartupEvent,
    EventPersona,
    EventSession,
    EventSessionMessage,
    startEventSession,
    updateEventSession,
    completeEventSession,
    getSessionMessages,
    addSessionMessage,
    getEventParamSchema,
    deleteEventSession
} from '../lib/eventService';
import {
    generateEventPersonaResponse,
    generateHandoffMessage,
    generatePersonaOpening,
    generateParamsEmbedding
} from '../lib/eventAIService';
import { fetchEventSessionContext, buildEventHandoffContext } from '../lib/unifiedMemoryService';
import { assignToCustomRoom } from '../lib/eventGroupingService';
import { supabase } from '../lib/supabase';

export interface EventChatMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    personaOrder?: number;
    personaName?: string;
    timestamp: Date;
}

interface UseEventChatReturn {
    messages: EventChatMessage[];
    isLoading: boolean;
    currentPersona: EventPersona | null;
    currentPersonaOrder: number;
    extractedParams: Record<string, any>;
    session: EventSession | null;
    isComplete: boolean;
    assignedRoomId: string | null;
    threadRoomId: string | null;
    isSoloRoom: boolean;

    // Actions
    initSession: () => Promise<void>;
    sendMessage: (content: string) => Promise<void>;
    resetSession: () => void;
}

export function useEventChat(
    event: StartupEvent | null,
    personas: EventPersona[],
    userId: string
): UseEventChatReturn {
    const [session, setSession] = useState<EventSession | null>(null);
    const [messages, setMessages] = useState<EventChatMessage[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [currentPersonaOrder, setCurrentPersonaOrder] = useState(1);
    const [extractedParams, setExtractedParams] = useState<Record<string, any>>({});
    const [isComplete, setIsComplete] = useState(false);
    const [assignedRoomId, setAssignedRoomId] = useState<string | null>(null);
    const [threadRoomId, setThreadRoomId] = useState<string | null>(null);
    const [isSoloRoom, setIsSoloRoom] = useState(false);

    const messageIdCounter = useRef(0);

    const currentPersona = personas.find(p => p.display_order === currentPersonaOrder) || null;

    const generateMessageId = () => {
        messageIdCounter.current += 1;
        return `event-msg-${Date.now()}-${messageIdCounter.current}`;
    };

    /**
     * Initialize or resume session
     */
    const initSession = useCallback(async () => {
        if (!event || !userId) return;

        setIsLoading(true);

        try {
            // Start or resume session
            const eventSession = await startEventSession(event.id);
            if (!eventSession) throw new Error('Failed to start session');

            setSession(eventSession);
            setCurrentPersonaOrder(eventSession.current_persona_order);
            setExtractedParams(eventSession.extracted_params || {});

            if (eventSession.status === 'completed') {
                setIsComplete(true);
                // Load existing messages
                const existingMessages = await getSessionMessages(eventSession.id);
                setMessages(existingMessages.map(m => ({
                    id: m.id,
                    role: m.role,
                    content: m.content,
                    personaOrder: m.persona_order,
                    personaName: personas.find(p => p.display_order === m.persona_order)?.name,
                    timestamp: new Date(m.created_at)
                })));
            } else {
                // Load existing messages if any
                const existingMessages = await getSessionMessages(eventSession.id);

                if (existingMessages.length > 0) {
                    setMessages(existingMessages.map(m => ({
                        id: m.id,
                        role: m.role,
                        content: m.content,
                        personaOrder: m.persona_order,
                        personaName: personas.find(p => p.display_order === m.persona_order)?.name,
                        timestamp: new Date(m.created_at)
                    })));
                } else {
                    // Generate opening from first persona
                    const firstPersona = personas.find(p => p.display_order === 1);
                    if (firstPersona) {
                        const opening = generatePersonaOpening(firstPersona, null, {});

                        const openingMessage: EventChatMessage = {
                            id: generateMessageId(),
                            role: 'assistant',
                            content: opening,
                            personaOrder: 1,
                            personaName: firstPersona.name,
                            timestamp: new Date()
                        };

                        setMessages([openingMessage]);

                        await addSessionMessage(
                            eventSession.id,
                            1,
                            'assistant',
                            opening,
                            {}
                        );
                    }
                }
            }
        } catch (error) {
            console.error('Error initializing event session:', error);
        } finally {
            setIsLoading(false);
        }
    }, [event, userId, personas]);

    /**
     * Send a message in the event conversation
     */
    const sendMessage = useCallback(async (content: string) => {
        if (!session || !currentPersona || isComplete) return;

        setIsLoading(true);

        try {
            // Add user message
            const userMessage: EventChatMessage = {
                id: generateMessageId(),
                role: 'user',
                content,
                personaOrder: currentPersonaOrder,
                timestamp: new Date()
            };
            setMessages(prev => [...prev, userMessage]);

            await addSessionMessage(
                session.id,
                currentPersonaOrder,
                'user',
                content,
                {}
            );

            // Get existing messages for context
            const sessionMessages = await getSessionMessages(session.id);

            // Generate response
            const response = await generateEventPersonaResponse(
                currentPersona,
                personas,
                sessionMessages,
                extractedParams
            );

            // Update extracted params
            const newParams = { ...extractedParams, ...response.extractedParams };
            setExtractedParams(newParams);

            // Add assistant response
            const assistantMessage: EventChatMessage = {
                id: generateMessageId(),
                role: 'assistant',
                content: response.response,
                personaOrder: currentPersonaOrder,
                personaName: currentPersona.name,
                timestamp: new Date()
            };
            setMessages(prev => [...prev, assistantMessage]);

            await addSessionMessage(
                session.id,
                currentPersonaOrder,
                'assistant',
                response.response,
                response.extractedParams
            );

            // Check for handoff or completion
            if (response.shouldHandoff) {
                if (currentPersonaOrder < 3) {
                    // Handoff to next persona
                    const nextOrder = currentPersonaOrder + 1;
                    const nextPersona = personas.find(p => p.display_order === nextOrder);

                    if (nextPersona) {
                        // Add handoff message
                        const handoffContent = response.handoffMessage ||
                            generateHandoffMessage(currentPersona, nextPersona, newParams);

                        const handoffMessage: EventChatMessage = {
                            id: generateMessageId(),
                            role: 'system',
                            content: handoffContent,
                            timestamp: new Date()
                        };
                        setMessages(prev => [...prev, handoffMessage]);

                        // Generate next persona opening
                        const opening = generatePersonaOpening(nextPersona, currentPersona, newParams);

                        const openingMessage: EventChatMessage = {
                            id: generateMessageId(),
                            role: 'assistant',
                            content: opening,
                            personaOrder: nextOrder,
                            personaName: nextPersona.name,
                            timestamp: new Date()
                        };
                        setMessages(prev => [...prev, openingMessage]);

                        await addSessionMessage(
                            session.id,
                            nextOrder,
                            'assistant',
                            opening,
                            {}
                        );

                        // Update state
                        setCurrentPersonaOrder(nextOrder);
                        await updateEventSession(session.id, {
                            current_persona_order: nextOrder,
                            extracted_params: newParams
                        });
                    }
                } else {
                    // All personas complete - finish session
                    await completeSession(newParams);
                }
            } else {
                // Just update params
                await updateEventSession(session.id, {
                    extracted_params: newParams
                });
            }

        } catch (error) {
            console.error('Error sending message:', error);
        } finally {
            setIsLoading(false);
        }
    }, [session, currentPersona, currentPersonaOrder, extractedParams, personas, isComplete]);

    /**
     * Complete the session
     */
    const completeSession = async (finalParams: Record<string, any>) => {
        if (!session || !event) return;

        try {
            // Generate embedding from params
            const embedding = await generateParamsEmbedding(finalParams);

            // Complete session in DB with embedding
            await completeEventSession(session.id, finalParams, embedding);

            // Store thread room ID
            const eventThreadRoomId = event.thread_room_id;
            setThreadRoomId(eventThreadRoomId);

            // Assign to custom room if event has thread room
            let roomId: string | null = null;
            let isSolo = false;

            if (eventThreadRoomId) {
                // Need to refetch session with embedding for room assignment
                const { data: updatedSession } = await supabase
                    .from('event_sessions')
                    .select('*')
                    .eq('id', session.id)
                    .single();

                if (updatedSession) {
                    const room = await assignToCustomRoom(
                        updatedSession,
                        eventThreadRoomId,
                        event.id
                    );

                    if (room) {
                        roomId = room.id;
                        // Check if user is alone in the room (solo edge case)
                        const { getRoomMembers } = await import('../lib/eventGroupingService');
                        const members = await getRoomMembers(room.id);
                        isSolo = members.length === 1;
                    }
                }
            }

            setAssignedRoomId(roomId);
            setIsSoloRoom(isSolo);
            setIsComplete(true);

            // Add completion message
            const completionMessage: EventChatMessage = {
                id: generateMessageId(),
                role: 'system',
                content: isSolo
                    ? "You're special! We'll find someone with similar experiences for you. For now, join the open discussion."
                    : "Thanks for sharing! You're now being connected with others who feel the same way...",
                timestamp: new Date()
            };
            setMessages(prev => [...prev, completionMessage]);

        } catch (error) {
            console.error('Error completing session:', error);
        }
    };

    /**
     * Reset session - deletes from DB and clears local state
     */
    const resetSession = useCallback(async () => {
        // Delete from database first
        if (session?.id) {
            await deleteEventSession(session.id);
        }

        // Clear local state
        setSession(null);
        setMessages([]);
        setCurrentPersonaOrder(1);
        setExtractedParams({});
        setIsComplete(false);
        setAssignedRoomId(null);
        setThreadRoomId(null);
        setIsSoloRoom(false);
    }, [session?.id]);

    return {
        messages,
        isLoading,
        currentPersona,
        currentPersonaOrder,
        extractedParams,
        session,
        isComplete,
        assignedRoomId,
        threadRoomId,
        isSoloRoom,
        initSession,
        sendMessage,
        resetSession
    };
}
