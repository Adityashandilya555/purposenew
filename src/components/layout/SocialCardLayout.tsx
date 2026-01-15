/**
 * SocialCardLayout.tsx
 * 
 * Mobile-first layout wrapper implementing the Social Card shell design.
 * Replaces the desktop sidebar/grid layout for Telegram Mini App.
 * 
 * Structure mirrors HTML: .screen > .card-container > children
 * Uses Telegram CSS variables for responsive viewport height.
 */

import { useState, type ReactNode } from 'react';
import { BottomTabBar, type TabType } from '../navigation/BottomTabBar';
import './social-card-layout.css';

interface SocialCardLayoutProps {
    children: ReactNode;
    /** Initial active tab */
    defaultTab?: TabType;
    /** Callback when tab changes */
    onTabChange?: (tab: TabType) => void;
    /** Controlled active tab */
    activeTab?: TabType;
}

export function SocialCardLayout({
    children,
    defaultTab = 'profile',
    onTabChange,
    activeTab: controlledTab,
}: SocialCardLayoutProps) {
    const [internalTab, setInternalTab] = useState<TabType>(defaultTab);

    // Support both controlled and uncontrolled modes
    const activeTab = controlledTab ?? internalTab;

    const handleTabChange = (tab: TabType) => {
        if (controlledTab === undefined) {
            setInternalTab(tab);
        }
        onTabChange?.(tab);
    };

    return (
        <div className="social-card-screen">
            {/* Main content area */}
            <div className="social-card-container">
                {children}
            </div>

            {/* Bottom Tab Navigation */}
            <BottomTabBar
                activeTab={activeTab}
                onTabChange={handleTabChange}
            />
        </div>
    );
}

export default SocialCardLayout;
