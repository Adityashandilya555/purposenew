/**
 * PersonaChat.tsx
 * 
 * Full-page chat interface for conversations with a persona.
 * Uses useChat hook for SSE streaming and message management.
 */

import { useRef, useEffect, useState } from 'react';
import { ChatHeader } from './ChatHeader';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { TypingIndicator } from './TypingIndicator';
import { useChat } from '../../hooks/useChat';
import type { Persona } from '../../services/api';
import '../../styles/persona-chat.css';

interface PersonaChatProps {
    persona: Persona;
    onBack: () => void;
    useMock?: boolean;
}

// ... imports remain the same

export function PersonaChat({ persona, onBack, useMock = true }: PersonaChatProps) {
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Use the chat hook for message management
    const {
        messages,
        loading,
        streaming,
        error,
        sendMessage,
        clearHistory,
    } = useChat(persona, { useMock });

    // Local state to force a "thinking" phase
    const [isThinking, setIsThinking] = useState(false);
    const [minTimePassed, setMinTimePassed] = useState(false);
    const thinkingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Watch for streaming start to trigger thinking phase
    useEffect(() => {
        if (streaming) {
            // Only start thinking if we haven't already started (or redundant check)
            // and if we don't have partial content yet (new stream)
            // The `hasResponseContent` check is not directly used in the `if` condition below,
            // but it's good to keep it for context if needed later.
            const hasResponseContent = messages.some(m => m.id.startsWith('temp-assistant-') && m.content.length > 0);

            // When streaming starts, we always want to initiate the thinking phase
            // and reset the minimum time passed.
            setIsThinking(true);
            setMinTimePassed(false);

            if (thinkingTimeoutRef.current) clearTimeout(thinkingTimeoutRef.current);

            thinkingTimeoutRef.current = setTimeout(() => {
                setMinTimePassed(true);
            }, 1500); // Enforce 1.5s thinking time
        } else {
            // If streaming stops, ensure thinking is off and clear any pending timeout
            if (thinkingTimeoutRef.current) {
                clearTimeout(thinkingTimeoutRef.current);
                thinkingTimeoutRef.current = null;
            }
            setIsThinking(false);
            setMinTimePassed(false); // Reset for the next turn
        }
    }, [streaming]);

    // Effect to transition from thinking to showing message
    useEffect(() => {
        // If we are thinking, and min time passed...
        if (isThinking && minTimePassed) {
            // AND we have content (either streaming or done)
            // check if there is a temp message with content OR a new real message (length increased)
            // Ideally just check if we are settled or have chars.

            // Should we wait for content?
            // If streaming is false, it means we are done -> Show
            // If streaming is true, wait for at least some content?
            const streamingWithContent = messages.some(m => m.id.startsWith('temp-assistant-') && m.content.length > 0);
            const isDone = !streaming;

            if (streamingWithContent || isDone) {
                setIsThinking(false);
                // Reset minTimePassed for next turn not needed until next stream starts
            }
        }
    }, [isThinking, minTimePassed, streaming, messages]);

    // Cleanup timeout
    useEffect(() => {
        return () => {
            if (thinkingTimeoutRef.current) clearTimeout(thinkingTimeoutRef.current);
        };
    }, []);


    // Find the streaming message (last persona message with temp ID)
    const streamingMessage = streaming
        ? messages.find(m => m.id.startsWith('temp-assistant-'))
        : null;

    // Filter out the streaming message from regular messages
    // logic: show streaming message ONLY if we are NOT thinking
    const displayMessages = messages.filter(m => !m.id.startsWith('temp-assistant-'));

    // Scroll to bottom when messages change
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isThinking, streamingMessage?.content]);

    const handleSendMessage = (content: string) => {
        if (!content.trim()) return;
        sendMessage(content);
    };

    const handleDelete = async () => {
        if (window.confirm('Are you sure you want to clear this conversation?')) {
            await clearHistory();
        }
    };

    // State to track which message ID should be animated (the latest one)
    const [lastAnimatedMessageId, setLastAnimatedMessageId] = useState<string | null>(null);

    // Watch for streaming completion to trigger animation for the new message
    // When streaming turns false, if we had a temp message, it is now replaced by a real message in `messages`
    // We want to find that message and set it as animated.
    useEffect(() => {
        if (!streaming && !isThinking) {
            // We just finished streaming or thinking.
            // Find the last persona message.
            const lastMessage = messages[messages.length - 1];
            if (lastMessage && lastMessage.role === 'persona' && !lastMessage.id.startsWith('temp-')) {
                // Check if we haven't animated it yet (or just set it, useTypewriter handles stability)
                // We only want to animate it if it was RECENTLY added.
                // Ideally we track this transition better.
                // For now, if we just came from streaming, we animate the last message.
                // But `useEffect` here triggers on every render if dependencies change.
                // We need a ref to know if we *were* streaming.
            }
        }
    }, [streaming, isThinking, messages]);

    // Better approach: When `streaming` goes from true to false, capture the event.
    // However, `useChat` handles the transition.
    // Let's use a simpler heuristic:
    // If we are rendering a message in `displayMessages` and it corresponds to the one we just finished streaming.
    // We can rely on `animateOnMount` prop.

    // Let's just pass `animateOnMount={true}` to the very last message if it is a persona message?
    // No, that would animate history on reload.
    // We need to know it's *new*.

    // Let's rely on a ref to track "max known message index" or similar?
    // Or just:
    // When streaming starts, we set `isStreamingSomething = true`.
    // When streaming ends, we set `lastStreamedId = <the new id>`.

    // Since `useChat` replaces the ID, we might not know the new ID immediately in this component unless we scan.

    // Workaround:
    // We will assume any message with ID 'streaming' is animated (handled by `isStreaming` prop).
    // When it becomes a real message, we want it to *continue* or *restart* typing?
    // User said: "go like each word beng displayed one after other".
    // If we effectively finished streaming, the text is full.
    // If we remount `ChatMessage`, `useTypewriter` starts from 0.
    // This is exactly what we want for the "typewriter effect" on the final message bubble.
    // So we just need to target the *last* message in `displayMessages` and see if it was just added.

    // Let's use a ref to track the last message ID we saw.
    const lastSeenMessageIdRef = useRef<string | null>(null);
    const [messagesToAnimate, setMessagesToAnimate] = useState<Set<string>>(new Set());

    useEffect(() => {
        if (messages.length > 0) {
            const lastMsg = messages[messages.length - 1];
            // If this is a new message (not seen before) AND it is from persona AND we are not loading history
            if (lastMsg.id !== lastSeenMessageIdRef.current) {
                if (lastMsg.role === 'persona' && !loading && !lastMsg.id.startsWith('temp-')) {
                    // It's a new completed persona message.
                    setMessagesToAnimate(prev => new Set(prev).add(lastMsg.id));
                }
                lastSeenMessageIdRef.current = lastMsg.id;
            }
        }
    }, [messages, loading]);

    return (
        <div className="persona-chat">
            <ChatHeader
                persona={persona}
                onBack={onBack}
                onDelete={messages.length > 0 ? handleDelete : undefined}
            />

            <div className="chat-messages">
                {/* Empty state if no messages */}
                {messages.length === 0 && !loading && !streaming && (
                    <div className="chat-empty">
                        {persona.image_url ? (
                            <img
                                src={persona.image_url}
                                alt={persona.name}
                                className="chat-empty__avatar"
                            />
                        ) : (
                            <div className="chat-empty__avatar" style={{
                                background: `linear-gradient(135deg, hsl(${persona.name.length * 30 % 360}, 60%, 35%), hsl(${(persona.name.length * 30 + 45) % 360}, 70%, 25%))`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '32px',
                                fontWeight: 700,
                                color: '#fff',
                            }}>
                                {persona.name.charAt(0).toUpperCase()}
                            </div>
                        )}
                        <h2 className="chat-empty__name">{persona.name}</h2>
                        <p className="chat-empty__tagline">{persona.tagline}</p>
                        <div className="chat-empty__suggestions">
                            <button
                                className="chat-empty__suggestion"
                                onClick={() => handleSendMessage("Hello! Tell me about yourself.")}
                            >
                                Say hello 👋
                            </button>
                            <button
                                className="chat-empty__suggestion"
                                onClick={() => handleSendMessage("What can you help me with?")}
                            >
                                What can you do?
                            </button>
                        </div>
                    </div>
                )}

                {/* Error state */}
                {error && (
                    <div className="chat-error">
                        <p>⚠️ {error}</p>
                    </div>
                )}

                {/* Loading history */}
                {loading && messages.length === 0 && (
                    <div className="chat-loading">
                        <p>Loading chat history...</p>
                    </div>
                )}

                {/* Messages */}
                {displayMessages.map((message) => (
                    <ChatMessage
                        key={message.id}
                        message={message}
                        persona={persona}
                        animateOnMount={messagesToAnimate.has(message.id)}
                    />
                ))}

                {/* VISUAL STATE LOGIC: 
                    If streaming AND isThinking -> Show TypingIndicator
                    If streaming AND !isThinking -> Show StreamingMessage (Chat Bubble)
                */}

                {streaming && isThinking && (
                    <TypingIndicator persona={persona} />
                )}

                {streaming && !isThinking && streamingMessage && (
                    <ChatMessage
                        message={{
                            ...streamingMessage,
                            id: 'streaming',
                        }}
                        persona={persona}
                        isStreaming={true}
                    />
                )}

                <div ref={messagesEndRef} />
            </div>

            <ChatInput
                placeholder={`Message ${persona.name}...`}
                isDisabled={loading || streaming}
                onSend={handleSendMessage}
            />
        </div>
    );
}

export default PersonaChat;
