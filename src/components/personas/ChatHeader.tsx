/**
 * ChatHeader.tsx
 * 
 * Chat header with back button, persona info, and online status.
 */

import { Persona } from '../../types/persona';

interface ChatHeaderProps {
    persona: Persona;
    onBack: () => void;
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

const BackArrowIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
);

export function ChatHeader({ persona, onBack }: ChatHeaderProps) {
    const handleBack = () => {
        // Trigger haptic feedback
        try {
            window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('light');
        } catch (e) {
            // Haptic not available
        }
        onBack();
    };

    return (
        <header className="chat-header">
            <button
                className="chat-header__back"
                onClick={handleBack}
                aria-label="Go back"
            >
                <BackArrowIcon />
            </button>

            {persona.image_url ? (
                <img
                    src={persona.image_url}
                    alt={persona.name}
                    className="chat-header__avatar"
                />
            ) : (
                <div
                    className="chat-header__avatar-placeholder"
                    style={{ background: generatePlaceholderGradient(persona.name) }}
                >
                    {persona.name.charAt(0).toUpperCase()}
                </div>
            )}

            <div className="chat-header__info">
                <h2 className="chat-header__name">{persona.name}</h2>
                <div className="chat-header__status">
                    <span className="chat-header__status-dot" />
                    Online
                </div>
            </div>
        </header>
    );
}

export default ChatHeader;
