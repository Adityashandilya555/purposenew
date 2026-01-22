/**
 * PersonaCard.tsx
 * 
 * Character.ai-style persona card with full-bleed image,
 * gradient overlay, and tap interaction.
 */

import { Persona } from '../../types/persona';

interface PersonaCardProps {
    persona: Persona;
    onClick: (persona: Persona) => void;
}

/**
 * Generate a unique gradient based on persona name hash.
 * Used as placeholder when no image is available.
 */
function generatePlaceholderGradient(name: string): string {
    const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const hue1 = hash % 360;
    const hue2 = (hash + 45) % 360;
    return `linear-gradient(135deg, hsl(${hue1}, 60%, 35%), hsl(${hue2}, 70%, 25%))`;
}

export function PersonaCard({ persona, onClick }: PersonaCardProps) {
    const handleClick = () => {
        // Trigger haptic feedback
        try {
            window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('medium');
        } catch (e) {
            // Haptic not available
        }
        onClick(persona);
    };

    return (
        <div
            className="persona-card"
            onClick={handleClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && handleClick()}
        >
            {/* Background: Image or Placeholder */}
            {persona.image_url ? (
                <img
                    src={persona.image_url}
                    alt={persona.name}
                    className="persona-card__image"
                    loading="lazy"
                />
            ) : (
                <div
                    className="persona-card__placeholder"
                    style={{ background: generatePlaceholderGradient(persona.name) }}
                >
                    {persona.name.charAt(0).toUpperCase()}
                </div>
            )}

            {/* Gradient Overlay */}
            <div className="persona-card__overlay" />

            {/* Content */}
            <div className="persona-card__content">
                <h3 className="persona-card__name">{persona.name}</h3>
                <p className="persona-card__tagline">{persona.tagline}</p>
            </div>
        </div>
    );
}

export default PersonaCard;
