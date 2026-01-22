/**
 * TypingIndicator.tsx
 * 
 * Animated typing indicator with three bouncing dots.
 */

import { Persona } from '../../types/persona';

interface TypingIndicatorProps {
    persona: Persona;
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

export function TypingIndicator({ persona }: TypingIndicatorProps) {
    return (
        <div className="typing-indicator">
            {persona.image_url ? (
                <img
                    src={persona.image_url}
                    alt={persona.name}
                    className="typing-indicator__avatar"
                />
            ) : (
                <div
                    className="chat-message__avatar-placeholder"
                    style={{ background: generatePlaceholderGradient(persona.name) }}
                >
                    {persona.name.charAt(0).toUpperCase()}
                </div>
            )}
            <div className="typing-indicator__dots">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
            </div>
        </div>
    );
}

export default TypingIndicator;
