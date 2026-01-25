/**
 * PersonaChat.tsx
 * 
 * Full-page chat interface for conversations with a persona.
 * Uses useChat hook for SSE streaming and message management.
 */

import { useRef, useEffect } from 'react';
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

    // Find the streaming message (last persona message with temp ID)
    const streamingMessage = streaming
        ? messages.find(m => m.id.startsWith('temp-assistant-'))
        : null;

    // Filter out the streaming message from regular messages
    const displayMessages = streaming
        ? messages.filter(m => !m.id.startsWith('temp-assistant-'))
        : messages;

    // Scroll to bottom when messages change
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSendMessage = (content: string) => {
        if (!content.trim()) return;
        sendMessage(content);
    };

    const handleDelete = async () => {
        if (window.confirm('Are you sure you want to clear this conversation?')) {
            await clearHistory();
        }
    };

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
                    />
                ))}

                {/* Streaming message */}
                {streamingMessage && streamingMessage.content && (
                    <ChatMessage
                        message={{
                            ...streamingMessage,
                            id: 'streaming',
                        }}
                        persona={persona}
                        isStreaming={true}
                    />
                )}

                {/* Typing indicator (before streaming starts) */}
                {streaming && (!streamingMessage || !streamingMessage.content) && (
                    <TypingIndicator persona={persona} />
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
