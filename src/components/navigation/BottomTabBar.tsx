/**
 * BottomTabBar.tsx
 * 
 * Native-Grade bottom tab navigation for Telegram Mini App.
 * Uses 80px height for professional feel with safe area handling.
 * Includes haptic feedback on tab changes.
 */

import { HapticFeedback } from '../../lib/hapticFeedback';
import '../../styles/native-overrides.css';

export type TabType = 'profile' | 'mates' | 'persona';

interface BottomTabBarProps {
    activeTab: TabType;
    onTabChange: (tab: TabType) => void;
}

// SVG Icons optimized for 26px
const ProfileIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
    </svg>
);

const MatesIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
);

const PersonaIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
);

const tabs: { id: TabType; label: string; icon: React.ComponentType }[] = [
    { id: 'profile', label: 'Profile', icon: ProfileIcon },
    { id: 'mates', label: 'Mates', icon: MatesIcon },
    { id: 'persona', label: 'Persona', icon: PersonaIcon },
];

export function BottomTabBar({ activeTab, onTabChange }: BottomTabBarProps) {
    const handleTabClick = (tab: TabType) => {
        if (tab !== activeTab) {
            // Trigger haptic feedback
            HapticFeedback.impact('light');
            onTabChange(tab);
        }
    };

    return (
        <nav className="native-bottom-nav">
            {tabs.map(({ id, label, icon: Icon }) => (
                <button
                    key={id}
                    className={`native-tab-btn ${activeTab === id ? 'native-tab-btn--active' : ''}`}
                    onClick={() => handleTabClick(id)}
                    aria-current={activeTab === id ? 'page' : undefined}
                >
                    <Icon />
                    <span>{label}</span>
                </button>
            ))}
        </nav>
    );
}

export default BottomTabBar;
