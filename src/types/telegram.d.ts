/**
 * telegram.d.ts
 * 
 * Consolidated TypeScript declarations for Telegram WebApp API.
 * This single file provides all Telegram WebApp type definitions.
 */

declare global {
    interface Window {
        Telegram?: {
            WebApp?: {
                // Viewport control
                expand?: () => void;
                requestFullscreen?: () => void;

                // Vertical swipe control
                disableVerticalSwipes?: () => void;
                enableVerticalSwipes?: () => void;

                // Back button
                BackButton?: {
                    show: () => void;
                    hide: () => void;
                    onClick: (callback: () => void) => void;
                    offClick: (callback: () => void) => void;
                };

                // Haptic feedback
                HapticFeedback?: {
                    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
                    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
                    selectionChanged: () => void;
                };

                // Share
                shareUrl?: (url: string, text?: string) => void;

                // Link navigation
                openTelegramLink?: (url: string) => void;
                openLink?: (url: string, options?: { try_instant_view?: boolean }) => void;

                // Theme
                themeParams?: {
                    bg_color?: string;
                    text_color?: string;
                    hint_color?: string;
                    link_color?: string;
                    button_color?: string;
                    button_text_color?: string;
                    secondary_bg_color?: string;
                };

                // Viewport dimensions
                viewportHeight?: number;
                viewportStableHeight?: number;

                // Add to Home Screen (Bot API 8.0+)
                addToHomeScreen?: () => void;
                checkHomeScreenStatus?: (callback: (status: 'unsupported' | 'unknown' | 'missed' | 'added') => void) => void;

                // Ready state
                ready?: () => void;
                isExpanded?: boolean;

                // Init data
                initData?: string;

                // Init data (user info)
                initDataUnsafe?: {
                    user?: {
                        id: number;
                        first_name: string;
                        last_name?: string;
                        username?: string;
                        photo_url?: string;
                        language_code?: string;
                    };
                    auth_date?: number;
                    hash?: string;
                };
            };
        };
    }
}

export { };
