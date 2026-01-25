/**
 * useChat Hook
 * Manages chat state with SSE streaming support
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { Persona, Message } from '../types/persona';
import {
    fetchChatHistory,
    streamChat,
    streamChatTest,
    clearChatHistory,
    type StreamEvent,
} from '../services/api';

interface UseChatResult {
    messages: Message[];
    loading: boolean;
    streaming: boolean;
    error: string | null;
    sendMessage: (content: string) => void;
    clearHistory: () => Promise<void>;
    loadMore: () => Promise<void>;
    hasMore: boolean;
}

interface UseChatOptions {
    useMock?: boolean;
    onToolCall?: (toolName: string, toolInput: Record<string, unknown>) => void;
}

export function useChat(
    persona: Persona | null,
    options: UseChatOptions = {}
): UseChatResult {
    const { useMock = true, onToolCall } = options;

    const [messages, setMessages] = useState<Message[]>([]);
    const [loading, setLoading] = useState(false);
    const [streaming, setStreaming] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(false);

    const abortControllerRef = useRef<AbortController | null>(null);
    const streamingMessageRef = useRef<string>('');

    // Load chat history when persona changes
    useEffect(() => {
        if (!persona) {
            setMessages([]);
            return;
        }

        const loadHistory = async () => {
            // Skip history loading when using mock or when testing without auth
            // The test endpoints don't require authentication
            if (useMock) {
                setMessages([]);
                return;
            }

            setLoading(true);
            try {
                const history = await fetchChatHistory(persona.id);
                setMessages(history.messages);
                setHasMore(history.has_more);
            } catch (err) {
                console.error('Failed to load chat history:', err);
                // Don't show error for 401 - just start fresh (no auth available)
                const errorMessage = err instanceof Error ? err.message : '';
                if (!errorMessage.includes('401') &&
                    !errorMessage.includes('Unauthorized') &&
                    !errorMessage.includes('Telegram authentication required')) {
                    setError(errorMessage || 'Failed to load history');
                }
                setMessages([]);
            } finally {
                setLoading(false);
            }
        };

        loadHistory();
    }, [persona?.id, useMock]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            abortControllerRef.current?.abort();
        };
    }, []);

    const sendMessage = useCallback(
        (content: string) => {
            if (!persona || !content.trim() || streaming) return;

            setError(null);
            setStreaming(true);
            streamingMessageRef.current = '';

            // Add user message immediately (optimistic update)
            const userMessage: Message = {
                id: `temp-user-${Date.now()}`,
                conversation_id: '',
                role: 'user',
                content: content.trim(),
                created_at: new Date().toISOString(),
            };
            setMessages((prev) => [...prev, userMessage]);

            // Add placeholder for assistant message
            const assistantPlaceholderId = `temp-assistant-${Date.now()}`;
            const assistantMessage: Message = {
                id: assistantPlaceholderId,
                conversation_id: '',
                role: 'persona',
                content: '',
                created_at: new Date().toISOString(),
            };
            setMessages((prev) => [...prev, assistantMessage]);

            const handleEvent = (event: StreamEvent) => {
                switch (event.type) {
                    case 'token':
                        if (event.content) {
                            streamingMessageRef.current += event.content;
                            setMessages((prev) =>
                                prev.map((msg) =>
                                    msg.id === assistantPlaceholderId
                                        ? { ...msg, content: streamingMessageRef.current }
                                        : msg
                                )
                            );
                        }
                        break;

                    case 'tool_call':
                        if (event.tool_name && onToolCall) {
                            onToolCall(event.tool_name, event.tool_input || {});
                        }
                        break;

                    case 'complete':
                        if (event.message) {
                            // Replace placeholder with real message
                            setMessages((prev) =>
                                prev.map((msg) =>
                                    msg.id === assistantPlaceholderId ? event.message! : msg
                                )
                            );
                        }
                        setStreaming(false);
                        break;

                    case 'error':
                        setError(event.error || 'Stream error');
                        setStreaming(false);
                        // Remove placeholder on error
                        setMessages((prev) =>
                            prev.filter((msg) => msg.id !== assistantPlaceholderId)
                        );
                        break;
                }
            };

            const handleError = (err: Error) => {
                console.error('Stream error:', err);
                setError(err.message);
                setStreaming(false);
                // Remove placeholder on error
                setMessages((prev) =>
                    prev.filter((msg) => msg.id !== assistantPlaceholderId)
                );
            };

            // Start streaming - always use test endpoint for now (no Telegram auth required)
            // In production with real Telegram, use: useMock ? streamChatTest : streamChat
            abortControllerRef.current = streamChatTest(
                persona.id,
                content.trim(),
                handleEvent,
                handleError
            );
        },
        [persona, streaming, useMock, onToolCall]
    );

    const clearHistory = useCallback(async () => {
        if (!persona) return;

        try {
            if (!useMock) {
                await clearChatHistory(persona.id);
            }
            setMessages([]);
            setError(null);
        } catch (err) {
            console.error('Failed to clear history:', err);
            setError(err instanceof Error ? err.message : 'Failed to clear history');
        }
    }, [persona, useMock]);

    const loadMore = useCallback(async () => {
        if (!persona || !hasMore || loading || useMock) return;

        setLoading(true);
        try {
            const history = await fetchChatHistory(persona.id, 50, messages.length);
            setMessages((prev) => [...history.messages, ...prev]);
            setHasMore(history.has_more);
        } catch (err) {
            console.error('Failed to load more messages:', err);
        } finally {
            setLoading(false);
        }
    }, [persona, hasMore, loading, messages.length, useMock]);

    return {
        messages,
        loading,
        streaming,
        error,
        sendMessage,
        clearHistory,
        loadMore,
        hasMore,
    };
}

export default useChat;
