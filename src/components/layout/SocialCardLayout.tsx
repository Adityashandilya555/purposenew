/**
 * SocialCardLayout.tsx
 * 
 * Native-Grade layout wrapper for Telegram Mini App.
 * Implements fullscreen mode, vertical swipe disable, and native navigation.
 * Supports swipe gestures to switch between tabs.
 */

import { useState, useEffect, useRef, type ReactNode } from 'react';
import { BottomTabBar, type TabType } from '../navigation/BottomTabBar';
import './social-card-layout.css';
import '../../styles/native-overrides.css';
import '../../types/telegram.d';

interface SocialCardLayoutProps {
    children: ReactNode;
    /** Initial active tab */
    defaultTab?: TabType;
    /** Callback when tab changes */
    onTabChange?: (tab: TabType) => void;
    /** Controlled active tab */
    activeTab?: TabType;
}

// Tab order for swipe navigation
const TAB_ORDER: TabType[] = ['profile', 'mates', 'persona'];

export function SocialCardLayout({
    children,
    defaultTab = 'profile',
    onTabChange,
    activeTab: controlledTab,
}: SocialCardLayoutProps) {
    const [internalTab, setInternalTab] = useState<TabType>(defaultTab);
    const containerRef = useRef<HTMLDivElement>(null);
    const touchStartRef = useRef<{ x: number; y: number } | null>(null);
    const [isViewportReady, setIsViewportReady] = useState(false);

    // Support both controlled and uncontrolled modes
    const activeTab = controlledTab ?? internalTab;

    // Initialize Telegram fullscreen and viewport on mount
    useEffect(() => {
        const tg = window.Telegram?.WebApp;
        if (!tg) {
            setIsViewportReady(true);
            return;
        }

        try {
            // Expand viewport to fullscreen
            if (tg.expand) {
                tg.expand();
            }

            // Request fullscreen mode (kills bottom sheet feel)
            if (tg.requestFullscreen) {
                tg.requestFullscreen();
            }

            // Disable vertical swipes to prevent accidental close
            if (tg.disableVerticalSwipes) {
                tg.disableVerticalSwipes();
            }

            // Add small delay for viewport stabilization
            setTimeout(() => setIsViewportReady(true), 100);
        } catch (error) {
            console.error('TMA initialization error:', error);
            setIsViewportReady(true);
        }

        return () => {
            // Cleanup: Re-enable vertical swipes if needed
            if (tg.enableVerticalSwipes) {
                tg.enableVerticalSwipes();
            }
        };
    }, []);

    const handleTabChange = (tab: TabType) => {
        // Trigger haptic feedback
        try {
            window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('light');
        } catch (e) {
            // Haptic not available
        }

        if (controlledTab === undefined) {
            setInternalTab(tab);
        }
        onTabChange?.(tab);
    };

    // Swipe gesture handling
    const handleTouchStart = (e: React.TouchEvent) => {
        const touch = e.touches[0];
        touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    };

    const handleTouchEnd = (e: React.TouchEvent) => {
        if (!touchStartRef.current) return;

        const touch = e.changedTouches[0];
        const deltaX = touch.clientX - touchStartRef.current.x;
        const deltaY = touch.clientY - touchStartRef.current.y;

        // Only trigger swipe if horizontal movement is dominant
        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 80) {
            const currentIndex = TAB_ORDER.indexOf(activeTab);

            if (deltaX < 0 && currentIndex < TAB_ORDER.length - 1) {
                // Swipe left -> next tab
                handleTabChange(TAB_ORDER[currentIndex + 1]);
            } else if (deltaX > 0 && currentIndex > 0) {
                // Swipe right -> previous tab
                handleTabChange(TAB_ORDER[currentIndex - 1]);
            }
        }

        touchStartRef.current = null;
    };

    // Show loading state while viewport stabilizes
    if (!isViewportReady) {
        return (
            <div className="social-card-screen" style={{ justifyContent: 'center', alignItems: 'center' }}>
                <div className="tg-loading-spinner" />
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className="social-card-screen"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            style={{
                backgroundColor: 'var(--tg-theme-secondary-bg-color)',
            }}
        >
            {/* Main content area */}
            <div
                className="social-card-container"
                style={{
                    padding: 0,
                    paddingTop: 'var(--tg-safe-padding-top, 0px)',
                    alignItems: 'stretch',
                    justifyContent: 'stretch',
                }}
            >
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

