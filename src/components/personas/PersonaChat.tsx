/**
 * PersonaChat.tsx
 * 
 * Full-page chat interface for conversations with a persona.
 * Orchestrates header, messages, typing indicator, and input.
 */

import { useState, useRef, useEffect } from 'react';
import { Persona, Message } from '../../types/persona';
import { ChatHeader } from './ChatHeader';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { TypingIndicator } from './TypingIndicator';
import '../../styles/persona-chat.css';

interface PersonaChatProps {
    persona: Persona;
    onBack: () => void;
}

// Mock responses for demo (will be replaced by API)
const MOCK_RESPONSES: Record<string, string[]> = {
    travel: [
        "I'd love to help you plan an adventure! What kind of destination are you dreaming of - beach, mountains, city, or something more off the beaten path?",
        "That sounds amazing! I've got some great recommendations. Are you looking for luxury, budget-friendly, or somewhere in between?",
        "Perfect choice! Let me share some insider tips about that area. The best time to visit is during the shoulder season when crowds are smaller.",
    ],
    food: [
        "Ooh, I'm excited to help you find something delicious! What are you in the mood for today?",
        "Great taste! I know some fantastic spots. Are you looking for a casual meal or something more special?",
        "Yum! Let me tell you about a hidden gem that locals love. The portion sizes are generous and the flavors are incredible!",
    ],
    movies: [
        "A fellow film enthusiast! What genre are you in the mood for tonight?",
        "Nice! Based on your taste, I think you'd really enjoy some recent releases. Any preference for runtime or vibe?",
        "Oh, that's a fantastic choice! The cinematography alone is worth watching. Want me to suggest some similar films?",
    ],
    general: [
        "Hello! I'm here to help. What would you like to chat about?",
        "Interesting question! Let me think about that...",
        "That's a great point. Here's what I think about it...",
    ],
};

export function PersonaChat({ persona, onBack }: PersonaChatProps) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [streamingContent, setStreamingContent] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const responseIndexRef = useRef(0);

    // Scroll to bottom when messages change
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, streamingContent]);

    const handleSendMessage = async (content: string) => {
        // Add user message
        const userMessage: Message = {
            id: `user-${Date.now()}`,
            conversation_id: 'temp',
            role: 'user',
            content,
            created_at: new Date().toISOString(),
        };
        setMessages(prev => [...prev, userMessage]);
        setIsLoading(true);

        // Simulate API call with typing delay
        await new Promise(resolve => setTimeout(resolve, 1500 + Math.random() * 1000));

        // Get mock response
        const responses = MOCK_RESPONSES[persona.character_type] || MOCK_RESPONSES.general;
        const responseContent = responses[responseIndexRef.current % responses.length];
        responseIndexRef.current++;

        // Simulate streaming by adding characters one by one
        setIsLoading(false);
        let currentContent = '';

        for (const char of responseContent) {
            currentContent += char;
            setStreamingContent(currentContent);
            await new Promise(resolve => setTimeout(resolve, 15 + Math.random() * 25));
        }

        // Add complete message
        const personaMessage: Message = {
            id: `persona-${Date.now()}`,
            conversation_id: 'temp',
            role: 'persona',
            content: responseContent,
            created_at: new Date().toISOString(),
        };
        setMessages(prev => [...prev, personaMessage]);
        setStreamingContent('');
    };

    return (
        <div className="persona-chat">
            <ChatHeader persona={persona} onBack={onBack} />

            <div className="chat-messages">
                {/* Empty state if no messages */}
                {messages.length === 0 && !isLoading && (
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

                {/* Messages */}
                {messages.map((message) => (
                    <ChatMessage
                        key={message.id}
                        message={message}
                        persona={persona}
                    />
                ))}

                {/* Streaming message */}
                {streamingContent && (
                    <ChatMessage
                        message={{
                            id: 'streaming',
                            conversation_id: 'temp',
                            role: 'persona',
                            content: streamingContent,
                            created_at: new Date().toISOString(),
                        }}
                        persona={persona}
                        isStreaming={true}
                    />
                )}

                {/* Typing indicator */}
                {isLoading && !streamingContent && (
                    <TypingIndicator persona={persona} />
                )}

                <div ref={messagesEndRef} />
            </div>

            <ChatInput
                placeholder={`Message ${persona.name}...`}
                isDisabled={isLoading || !!streamingContent}
                onSend={handleSendMessage}
            />
        </div>
    );
}

export default PersonaChat;
