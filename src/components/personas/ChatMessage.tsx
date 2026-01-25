/**
 * ChatMessage.tsx
 * 
 * Individual message bubble for user and persona messages.
 * Supports streaming indicator for messages being generated.
 */

import { Message, Persona } from '../../types/persona';
import type { Persona as ApiPersona, Message as ApiMessage } from '../../services/api';

interface ChatMessageProps {
    message: Message;
    persona: Persona;
    isStreaming?: boolean;
}

/**
 * Generate placeholder gradient based on name
 */
function generatePlaceholderGradient(name: string): string {
    const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const hue1 = hash % 360;
    const hue2 = (hash + 45) % 360;
    return `linear-gradient(135deg, hsl(${hue1}, 60%, 35%), hsl(${hue2}, 70%, 25%))`;
}

/**
 * Format timestamp for display
 */
function formatTime(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    });
}

export function ChatMessage({ message, persona, isStreaming }: ChatMessageProps) {
    const isUser = message.role === 'user';

    // Get user info from Telegram
    const telegramUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
    const userName = telegramUser?.first_name || 'You';

    return (
        <div className={`chat-message chat-message--${isUser ? 'user' : 'persona'}`}>
            {/* Avatar */}
            {!isUser && (
                persona.image_url ? (
                    <img
                        src={persona.image_url}
                        alt={persona.name}
                        className="chat-message__avatar"
                    />
                ) : (
                    <div
                        className="chat-message__avatar-placeholder"
                        style={{ background: generatePlaceholderGradient(persona.name) }}
                    >
                        {persona.name.charAt(0).toUpperCase()}
                    </div>
                )
            )}

            {isUser && (
                telegramUser?.photo_url ? (
                    <img
                        src={telegramUser.photo_url}
                        alt={userName}
                        className="chat-message__avatar"
                    />
                ) : (
                    <div
                        className="chat-message__avatar-placeholder"
                        style={{ background: generatePlaceholderGradient(userName) }}
                    >
                        {userName.charAt(0).toUpperCase()}
                    </div>
                )
            )}

            {/* Message content */}
            <div className="chat-message__content">
                <div className={`chat-message__bubble ${isStreaming ? 'chat-message__bubble--streaming' : ''}`}>
                    {message.content}
                </div>
                <span className="chat-message__time">
                    {formatTime(message.created_at)}
                </span>
            </div>
        </div>
    );
}

export default ChatMessage;
