/**
 * useChat Hook
 * Manages chat state with SSE streaming support
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { Persona, Message } from '../types/persona';
import {
    fetchChatHistory,
    fetchChatHistoryTest,
    streamChat,
    streamChatTest,
    clearChatHistory,
    clearChatHistoryTest,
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
        async (content: string) => {
            if (!persona || !content.trim() || loading || streaming) return;

            // Add user message immediately
            const userMessage: Message = {
                id: Date.now().toString(),
                role: 'user',
                content,
                created_at: new Date().toISOString(),
                conversation_id: 'temp',
            };

            setMessages((prev) => [...prev, userMessage]);
            setStreaming(true);
            setError(null);

            // Add temp assistant message for streaming
            const tempId = `temp-assistant-${Date.now()}`;
            setMessages((prev) => [
                ...prev,
                {
                    id: tempId,
                    role: 'persona',
                    content: '', // Start empty for streaming
                    created_at: new Date().toISOString(),
                    conversation_id: 'temp',
                },
            ]);

            // Callback for stream events
            const handleEvent = (event: StreamEvent) => {
                if (event.type === 'token') {
                    setMessages((prev) =>
                        prev.map((msg) =>
                            msg.id === tempId
                                ? { ...msg, content: msg.content + (event.content || '') }
                                : msg
                        )
                    );
                } else if (event.type === 'tool_call') {
                    // Could show tool call indicator here
                    console.log('Tool called:', event.tool_name, event.tool_input);
                    if (event.tool_name && onToolCall) {
                        onToolCall(event.tool_name, event.tool_input || {});
                    }
                } else if (event.type === 'tool_result') {
                    // Could show tool result here
                    console.log('Tool result:', event.tool_name, event.content);
                } else if (event.type === 'complete') {
                    // When streaming completes, finalize the message
                    setMessages((prev) =>
                        prev.map((msg) => {
                            if (msg.id === tempId) {
                                // If server sends a complete message object, use it
                                if (event.message) {
                                    return event.message;
                                }
                                // Otherwise, keep the accumulated content and generate a proper ID
                                // Use the content from the complete event if available, otherwise keep what we have
                                const finalContent = event.content || msg.content;
                                return {
                                    ...msg,
                                    id: `msg-${Date.now()}`, // Replace temp ID with a permanent one
                                    content: finalContent,
                                };
                            }
                            return msg;
                        })
                    );
                    setStreaming(false);
                    // Refresh history to ensure sync? Not strictly needed if state is managed well
                } else if (event.type === 'error') {
                    setError(event.error || 'Unknown streaming error');
                    setStreaming(false);
                }
            };

            const handleError = (err: Error) => {
                console.error('Stream error:', err);
                setError(err.message);
                setStreaming(false);
                // Remove temp message on error if it's empty
                setMessages((prev) => {
                    const last = prev[prev.length - 1];
                    if (last.id === tempId && !last.content) {
                        return prev.slice(0, -1);
                    }
                    return prev;
                });
            };

            // Determine which endpoint to use
            // 1. If useMock is true -> Use test endpoint
            // 2. If valid Telegram auth is present -> Use real endpoint
            // 3. If no Telegram auth (browser dev) -> Fallback to test endpoint

            let hasTelegramAuth = false;
            try {
                // Check if we can get initData
                // We need to import this or just try-catch logic here if we don't want to import sdk
                // But looking at imports, we don't import sdk here yet.
                // Let's rely on window object or similar if we want to avoid new import, 
                // OR better: Assume if we are in Telegram, api.ts handles it.
                // But we need to choose the function.

                // Let's modify the condition:
                // If we use streamChat (real), it might fail with 401. 
                // BUT we can't catch the 401 easily inside the abort controller flow before it happens.

                // Safest: Check window.Telegram.WebApp.initData
                const initData = window.Telegram?.WebApp?.initData;
                hasTelegramAuth = !!initData;
            } catch (e) {
                hasTelegramAuth = false;
            }

            const shouldUseTest = useMock || !hasTelegramAuth;
            const streamFn = shouldUseTest ? streamChatTest : streamChat;

            abortControllerRef.current = streamFn(
                persona.id,
                content.trim(),
                handleEvent,
                handleError
            );
        },
        [persona, loading, streaming, onToolCall]
    );

    const clearHistory = useCallback(async () => {
        if (!persona?.id) return;

        // Always clear local messages first for immediate UI feedback
        setMessages([]);
        setError(null);

        // Then try to clear from backend
        try {
            // Use test endpoint when in mock mode, regular endpoint otherwise
            if (useMock) {
                await clearChatHistoryTest(persona.id);
            } else {
                await clearChatHistory(persona.id);
            }
        } catch (err) {
            // Log but don't show error to user - local clear succeeded
            console.warn('Failed to clear history from backend (local clear succeeded):', err);
        }
    }, [persona?.id, useMock]);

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
