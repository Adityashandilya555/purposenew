/**
 * initMock.ts
 * 
 * CRITICAL: This file MUST be imported at the very top of main.tsx
 * BEFORE any other imports that touch the Telegram SDK.
 * 
 * This sets up the mock Telegram environment for development.
 * The SDK is strict and will crash immediately if it runs in a browser
 * without proper launch parameters or mocks.
 * 
 * @see Blueprint Section 2.3 - Development Environment Simulation
 */

import { mockTelegramEnv } from '@telegram-apps/sdk-react';

/**
 * Check if we're in development mode
 */
const isDev = import.meta.env.DEV;

/**
 * Check if already in a real Telegram environment
 * We check synchronously without async operations
 */
function isRealTelegramEnv(): boolean {
    if (typeof window === 'undefined') return false;

    // Check if window.Telegram.WebApp exists (set by real Telegram client)
    if ((window as any).Telegram?.WebApp) {
        return true;
    }

    // Check if launch params exist in URL hash (set by real Telegram client)
    if (window.location.hash.includes('tgWebAppPlatform')) {
        return true;
    }

    // Check if launch params exist in session storage (set by real Telegram client)
    try {
        const storedParams = sessionStorage.getItem('__telegram-apps-sdk__launch-params');
        if (storedParams) {
            return true;
        }
    } catch {
        // Ignore storage errors
    }

    return false;
}

/**
 * Mock theme parameters for Android simulation
 * These follow the Telegram ThemeParams interface
 * @see Blueprint Section 6.1 - Adaptive Color Schemas
 */
const MOCK_THEME_PARAMS = {
    bgColor: '#ffffff',
    textColor: '#000000',
    hintColor: '#999999',
    linkColor: '#2481cc',
    buttonColor: '#50a8eb',
    buttonTextColor: '#ffffff',
    secondaryBgColor: '#f0f0f0',
    headerBgColor: '#ffffff',
    accentTextColor: '#2481cc',
    sectionBgColor: '#ffffff',
    sectionHeaderTextColor: '#6d6d71',
    subtitleTextColor: '#999999',
    destructiveTextColor: '#ff3b30',
    bottomBarBgColor: '#f0f0f0',
} as const;

/**
 * Initialize mock environment if needed
 * This MUST run synchronously before React renders
 */
function initializeMock(): void {
    // Only mock in development and when not in real Telegram
    if (!isDev) {
        return;
    }

    if (isRealTelegramEnv()) {
        console.log('[initMock] Real Telegram environment detected, skipping mock');
        return;
    }

    console.log('[initMock] Development mode detected, initializing mock Android environment...');

    try {
        // Call the SDK's mock function with properly structured launch params
        // The SDK accepts the launch params as an object matching LaunchParamsLike
        mockTelegramEnv({
            launchParams: {
                // Platform - CRITICAL: Must be 'android' for Android-specific behavior
                tgWebAppPlatform: 'android',
                // Bot API version - 8.0+ for full-screen support
                tgWebAppVersion: '8.0',
                // Theme parameters
                tgWebAppThemeParams: MOCK_THEME_PARAMS,
                // Start param (optional)
                tgWebAppStartParam: '',
                // Show settings button (optional)
                tgWebAppShowSettings: false,
            },
        });

        // Mark that we've mocked the environment
        (window as any).__mockTelegramEnv = true;

        // Also set up window.Telegram.WebApp for components that use it directly
        setupWindowTelegramWebApp();

        // Inject CSS variables
        injectCSSVariables();

        console.log('[initMock] Mock environment initialized successfully');
        console.log('[initMock] Platform: android, Version: 8.0');
    } catch (err) {
        console.error('[initMock] Failed to initialize mock environment:', err);
        // Don't throw - let the app try to continue and show an error UI
    }
}

/**
 * Set up window.Telegram.WebApp object for legacy access
 * Some components might directly access window.Telegram.WebApp
 */
function setupWindowTelegramWebApp(): void {
    const webApp = {
        // Core properties
        platform: 'android',
        version: '8.0',
        colorScheme: 'light' as const,
        isExpanded: true,
        isFullscreen: false,

        // Viewport dimensions (common Android flagship: 390x844)
        viewportHeight: 844,
        viewportStableHeight: 844,

        // Theme
        themeParams: MOCK_THEME_PARAMS,
        headerColor: '#ffffff',
        backgroundColor: '#ffffff',
        bottomBarColor: '#f0f0f0',

        // Safe area insets (simulating a notch device)
        // @see Blueprint Section 4.2 - Distinguishing Safe Area Types
        safeAreaInset: {
            top: 44,    // Status bar + notch
            bottom: 34, // Gesture navigation bar
            left: 0,
            right: 0,
        },
        contentSafeAreaInset: {
            top: 44,
            bottom: 34,
            left: 0,
            right: 0,
        },

        // Methods (mostly no-ops for mock)
        ready: () => {
            console.log('[Mock] WebApp.ready() called');
        },
        expand: () => {
            console.log('[Mock] WebApp.expand() called');
            webApp.isExpanded = true;
        },
        close: () => {
            console.log('[Mock] WebApp.close() called');
        },
        requestFullscreen: () => {
            console.log('[Mock] WebApp.requestFullscreen() called');
            webApp.isFullscreen = true;
        },
        exitFullscreen: () => {
            console.log('[Mock] WebApp.exitFullscreen() called');
            webApp.isFullscreen = false;
        },
        lockOrientation: (orientation: string) => {
            console.log(`[Mock] WebApp.lockOrientation('${orientation}') called`);
        },
        unlockOrientation: () => {
            console.log('[Mock] WebApp.unlockOrientation() called');
        },
        setHeaderColor: (color: string) => {
            console.log(`[Mock] WebApp.setHeaderColor('${color}') called`);
            webApp.headerColor = color;
        },
        setBackgroundColor: (color: string) => {
            console.log(`[Mock] WebApp.setBackgroundColor('${color}') called`);
            webApp.backgroundColor = color;
        },
        setBottomBarColor: (color: string) => {
            console.log(`[Mock] WebApp.setBottomBarColor('${color}') called`);
            webApp.bottomBarColor = color;
        },
        enableClosingConfirmation: () => {
            console.log('[Mock] WebApp.enableClosingConfirmation() called');
        },
        disableClosingConfirmation: () => {
            console.log('[Mock] WebApp.disableClosingConfirmation() called');
        },
        disableVerticalSwipes: () => {
            console.log('[Mock] WebApp.disableVerticalSwipes() called');
        },
        enableVerticalSwipes: () => {
            console.log('[Mock] WebApp.enableVerticalSwipes() called');
        },

        // Haptic feedback mock
        // @see Blueprint Section 7.2 - The HapticFeedback API
        HapticFeedback: {
            impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => {
                console.log(`[Mock] HapticFeedback.impactOccurred('${style}')`);
            },
            notificationOccurred: (type: 'error' | 'success' | 'warning') => {
                console.log(`[Mock] HapticFeedback.notificationOccurred('${type}')`);
            },
            selectionChanged: () => {
                console.log('[Mock] HapticFeedback.selectionChanged()');
            },
        },

        // Home screen methods
        // @see Blueprint Section 5.2 - Capability Detection
        checkHomeScreenStatus: (callback: (status: 'unsupported' | 'unknown' | 'missed' | 'added') => void) => {
            console.log('[Mock] WebApp.checkHomeScreenStatus() called');
            // Simulate 'missed' to test installation UI
            setTimeout(() => callback('missed'), 100);
        },
        addToHomeScreen: () => {
            console.log('[Mock] WebApp.addToHomeScreen() called');
        },

        // Back button
        BackButton: {
            isVisible: false,
            show: () => {
                console.log('[Mock] BackButton.show() called');
                webApp.BackButton.isVisible = true;
            },
            hide: () => {
                console.log('[Mock] BackButton.hide() called');
                webApp.BackButton.isVisible = false;
            },
            onClick: (callback: () => void) => {
                console.log('[Mock] BackButton.onClick() registered');
                // Store callback for manual triggering in dev tools if needed
                (window as any).__mockBackButtonCallback = callback;
            },
            offClick: () => {
                console.log('[Mock] BackButton.offClick() called');
                (window as any).__mockBackButtonCallback = null;
            },
        },

        // Main button (for future use)
        MainButton: {
            text: '',
            color: MOCK_THEME_PARAMS.buttonColor,
            textColor: MOCK_THEME_PARAMS.buttonTextColor,
            isVisible: false,
            isActive: true,
            isProgressVisible: false,
            setText: (text: string) => { webApp.MainButton.text = text; },
            show: () => { webApp.MainButton.isVisible = true; },
            hide: () => { webApp.MainButton.isVisible = false; },
            enable: () => { webApp.MainButton.isActive = true; },
            disable: () => { webApp.MainButton.isActive = false; },
            showProgress: () => { webApp.MainButton.isProgressVisible = true; },
            hideProgress: () => { webApp.MainButton.isProgressVisible = false; },
            onClick: () => { },
            offClick: () => { },
        },
    };

    // Inject into window
    (window as any).Telegram = {
        ...(window as any).Telegram,
        WebApp: webApp,
    };
}

/**
 * Inject Telegram CSS variables into the document root
 * This ensures styles work even before the SDK binds its own variables
 */
function injectCSSVariables(): void {
    const root = document.documentElement;

    // Viewport dimensions
    root.style.setProperty('--tg-viewport-height', '844px');
    root.style.setProperty('--tg-viewport-width', '390px');
    root.style.setProperty('--tg-viewport-stable-height', '844px');

    // Safe area insets
    // @see Blueprint Section 4.3 - The CSS Variable Integration Strategy
    root.style.setProperty('--tg-viewport-safe-area-inset-top', '44px');
    root.style.setProperty('--tg-viewport-safe-area-inset-bottom', '34px');
    root.style.setProperty('--tg-viewport-safe-area-inset-left', '0px');
    root.style.setProperty('--tg-viewport-safe-area-inset-right', '0px');
    root.style.setProperty('--tg-viewport-content-safe-area-inset-top', '44px');
    root.style.setProperty('--tg-viewport-content-safe-area-inset-bottom', '34px');
    root.style.setProperty('--tg-viewport-content-safe-area-inset-left', '0px');
    root.style.setProperty('--tg-viewport-content-safe-area-inset-right', '0px');

    // Theme CSS variables
    // @see Blueprint Section 6.1 - Adaptive Color Schemas
    root.style.setProperty('--tg-theme-bg-color', MOCK_THEME_PARAMS.bgColor);
    root.style.setProperty('--tg-theme-text-color', MOCK_THEME_PARAMS.textColor);
    root.style.setProperty('--tg-theme-hint-color', MOCK_THEME_PARAMS.hintColor);
    root.style.setProperty('--tg-theme-link-color', MOCK_THEME_PARAMS.linkColor);
    root.style.setProperty('--tg-theme-button-color', MOCK_THEME_PARAMS.buttonColor);
    root.style.setProperty('--tg-theme-button-text-color', MOCK_THEME_PARAMS.buttonTextColor);
    root.style.setProperty('--tg-theme-secondary-bg-color', MOCK_THEME_PARAMS.secondaryBgColor);
    root.style.setProperty('--tg-theme-header-bg-color', MOCK_THEME_PARAMS.headerBgColor);
    root.style.setProperty('--tg-theme-accent-text-color', MOCK_THEME_PARAMS.accentTextColor);
    root.style.setProperty('--tg-theme-section-bg-color', MOCK_THEME_PARAMS.sectionBgColor);
    root.style.setProperty('--tg-theme-section-header-text-color', MOCK_THEME_PARAMS.sectionHeaderTextColor);
    root.style.setProperty('--tg-theme-subtitle-text-color', MOCK_THEME_PARAMS.subtitleTextColor);
    root.style.setProperty('--tg-theme-destructive-text-color', MOCK_THEME_PARAMS.destructiveTextColor);
    root.style.setProperty('--tg-theme-bottom-bar-bg-color', MOCK_THEME_PARAMS.bottomBarBgColor);
}

// Execute mock initialization IMMEDIATELY on import
// This is the key - it runs before any other code
initializeMock();

// Export for potential re-use or testing
export { initializeMock, isRealTelegramEnv, MOCK_THEME_PARAMS };
