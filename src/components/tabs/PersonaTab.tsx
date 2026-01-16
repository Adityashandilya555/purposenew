/**
 * PersonaTab.tsx
 * 
 * Read-only Persona card component for Telegram Mini App.
 * Visual clone of ProfileTab with hardcoded AI persona data.
 * Chat button opens the AI bot via Telegram deep link.
 */

import { MessageCircle, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import '../../styles/native-overrides.css';
import '../../types/telegram.d';

// Hardcoded persona data
const PERSONA_DATA = {
    name: 'Atlas',
    subtitle: 'AI Companion',
    traits: ['Curious', 'Empathetic', 'Insightful', 'Creative', 'Thoughtful'],
    bio: 'I\'m here to help you explore ideas, reflect on your thoughts, and discover new perspectives. Let\'s have a meaningful conversation.',
    imageUrl: 'https://images.unsplash.com/photo-1676299081847-824916de030a?w=800&auto=format&fit=crop',
    botUsername: 'atlas_companion_bot', // Replace with actual bot username
};

export function PersonaTab() {
    // Haptic feedback helper
    const triggerHaptic = () => {
        try {
            window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('light');
        } catch (e) {
            // Haptic not available
        }
    };

    // Handle Chat - opens Telegram bot
    const handleChat = () => {
        triggerHaptic();
        const botUrl = `https://t.me/${PERSONA_DATA.botUsername}`;

        try {
            if (window.Telegram?.WebApp?.openTelegramLink) {
                window.Telegram.WebApp.openTelegramLink(botUrl);
            } else {
                // Fallback for web browser testing
                window.open(botUrl, '_blank');
            }
        } catch (error) {
            console.error('Chat open error:', error);
            toast.error('Unable to open chat. Please try again.');
        }
    };

    // Handle Share
    const handleShare = async () => {
        triggerHaptic();
        const shareText = `Chat with ${PERSONA_DATA.name} on Telegram!`;
        const botUrl = `https://t.me/${PERSONA_DATA.botUsername}`;

        try {
            if (window.Telegram?.WebApp?.shareUrl) {
                window.Telegram.WebApp.shareUrl(botUrl, shareText);
            } else if (navigator.share) {
                await navigator.share({ title: shareText, url: botUrl });
            } else {
                await navigator.clipboard.writeText(botUrl);
                toast.success('Bot link copied to clipboard!');
            }
        } catch (error) {
            console.error('Share error:', error);
        }
    };

    return (
        <div className="native-profile-container">
            {/* Persona Card */}
            <div className="native-profile-card">
                {/* Image Section */}
                <div className="native-profile-image">
                    <img
                        src={PERSONA_DATA.imageUrl}
                        alt={PERSONA_DATA.name}
                    />
                </div>

                {/* Content Section */}
                <div className="native-profile-content">
                    {/* Name */}
                    <div>
                        <h1 className="native-profile-name">
                            {PERSONA_DATA.name}
                        </h1>
                        <p className="native-profile-subtitle">
                            {PERSONA_DATA.subtitle}
                        </p>
                    </div>

                    {/* Trait Pills */}
                    <div className="native-pill-grid">
                        {PERSONA_DATA.traits.map((trait: string) => (
                            <span key={trait} className="native-trait-pill">
                                {trait}
                            </span>
                        ))}
                    </div>

                    {/* Bio Section */}
                    <div>
                        <h2 className="native-profile-about-title">About Me</h2>
                        <p className="native-profile-about-text">
                            {PERSONA_DATA.bio}
                        </p>
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
                        <button
                            type="button"
                            onClick={handleChat}
                            className="native-action-btn native-action-btn--primary"
                        >
                            <MessageCircle style={{ width: '18px', height: '18px' }} />
                            Chat
                        </button>
                        <button
                            type="button"
                            onClick={handleShare}
                            className="native-action-btn native-action-btn--primary"
                        >
                            <Share2 style={{ width: '18px', height: '18px' }} />
                            Share
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default PersonaTab;
