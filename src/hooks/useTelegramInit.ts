/**
 * useTelegramInit.ts
 * 
 * A typed hook that handles the Telegram SDK handshake and initialization.
 * Uses @telegram-apps/sdk-react v3 API with signals and functional mounting.
 * 
 * @see Blueprint Section 2.1 - The Communication Layer
 * @see Blueprint Section 8.2 - Global Effect Hook for Environment Setup
 */

import { useEffect, useState, useCallback, useMemo } from 'react';
import {
    useSignal,
    useLaunchParams,
} from '@telegram-apps/sdk-react';
import {
    // Viewport
    mountViewport,
    unmountViewport,
    expandViewport,
    requestFullscreen,
    isFullscreen,
    isViewportMounted,
    isViewportStable,
    bindViewportCssVars,
    viewportContentSafeAreaInsets,
    viewportSafeAreaInsets,
    viewportHeight,
    viewportWidth,
    // Mini App
    mountMiniApp,
    unmountMiniApp,
    miniAppReady,
    setMiniAppHeaderColor,
    setMiniAppBottomBarColor,
    setMiniAppBackgroundColor,
    bindMiniAppCssVars,
    isMiniAppMounted,
    // Theme Params
    mountThemeParams,
    unmountThemeParams,
    bindThemeParamsCssVars,
    isThemeParamsMounted,
    themeParamsState,
    // Swipe Behavior
    disableVerticalSwipes,
    isVerticalSwipesEnabled,
} from '@telegram-apps/sdk-react';

/**
 * Initialization state returned by the hook
 */
export interface TelegramInitState {
    /** Whether the SDK has completed initialization */
    isInitialized: boolean;
    /** Whether the viewport is stable and ready for content */
    isViewportStable: boolean;
    /** Whether full-screen mode is active */
    isFullscreen: boolean;
    /** Any error that occurred during initialization */
    error: Error | null;
    /** Whether the app is running in a real Telegram environment */
    isTelegramEnvironment: boolean;
    /** Current platform (android, ios, web, etc.) */
    platform: string | null;
    /** Viewport dimensions */
    viewport: {
        width: number;
        height: number;
    };
    /** Safe area insets */
    safeAreaInsets: {
        top: number;
        bottom: number;
        left: number;
        right: number;
    };
    /** Content safe area insets */
    contentSafeAreaInsets: {
        top: number;
        bottom: number;
        left: number;
        right: number;
    };
}

/**
 * Configuration options for the initialization hook
 */
export interface TelegramInitOptions {
    /** Whether to automatically request full-screen mode */
    requestFullscreen?: boolean;
    /** Whether to disable vertical swipe gestures (pull-to-close) */
    disableVerticalSwipes?: boolean;
    /** Custom header color (hex or 'bg_color'/'secondary_bg_color') */
    headerColor?: 'bg_color' | 'secondary_bg_color' | `#${string}`;
    /** Custom bottom bar color (hex) */
    bottomBarColor?: `#${string}`;
    /** Custom background color */
    backgroundColor?: `#${string}`;
}

const DEFAULT_OPTIONS: TelegramInitOptions = {
    requestFullscreen: true,
    disableVerticalSwipes: true,
};

/**
 * useTelegramInit
 * 
 * Primary initialization hook for Telegram Mini App integration.
 * Handles the complete SDK handshake using v3 API including:
 * - Component mounting (viewport, miniApp, themeParams)
 * - CSS variable binding for native theming
 * - Viewport expansion and full-screen request
 * - Chrome color configuration
 * - Gesture management
 * 
 * @param options - Configuration options for initialization behavior
 * @returns TelegramInitState - Current initialization state
 * 
 * @example
 * ```tsx
 * const { isInitialized, isFullscreen, error } = useTelegramInit({
 *   requestFullscreen: true,
 *   disableVerticalSwipes: true,
 * });
 * 
 * if (!isInitialized) {
 *   return <SplashScreen />;
 * }
 * ```
 */
export function useTelegramInit(options: TelegramInitOptions = {}): TelegramInitState {
    const config = useMemo(() => ({ ...DEFAULT_OPTIONS, ...options }), [options]);

    // Reactive signals from SDK
    const viewportMounted = useSignal(isViewportMounted);
    const viewportStable = useSignal(isViewportStable);
    const fullscreen = useSignal(isFullscreen);
    const miniAppMounted = useSignal(isMiniAppMounted);
    const themeParamsMounted = useSignal(isThemeParamsMounted);
    const height = useSignal(viewportHeight);
    const width = useSignal(viewportWidth);
    const safeArea = useSignal(viewportSafeAreaInsets);
    const contentSafeArea = useSignal(viewportContentSafeAreaInsets);
    const theme = useSignal(themeParamsState);

    // Get launch params for platform detection
    let platform: string | null = null;
    try {
        const launchParams = useLaunchParams();
        platform = launchParams.tgWebAppPlatform ?? null;
    } catch {
        platform = null;
    }

    // Initialization state
    const [state, setState] = useState<TelegramInitState>({
        isInitialized: false,
        isViewportStable: false,
        isFullscreen: false,
        error: null,
        isTelegramEnvironment: false,
        platform: null,
        viewport: { width: 0, height: 0 },
        safeAreaInsets: { top: 0, bottom: 0, left: 0, right: 0 },
        contentSafeAreaInsets: { top: 0, bottom: 0, left: 0, right: 0 },
    });

    /**
     * Mount all SDK components
     */
    const mountComponents = useCallback(async () => {
        try {
            // Mount theme params first (needed for CSS vars)
            if (!themeParamsMounted) {
                await mountThemeParams();
            }

            // Mount viewport
            if (!viewportMounted) {
                await mountViewport();
            }

            // Mount mini app
            if (!miniAppMounted) {
                await mountMiniApp();
            }
        } catch (err) {
            console.error('[useTelegramInit] Failed to mount components:', err);
            throw err;
        }
    }, [viewportMounted, miniAppMounted, themeParamsMounted]);

    /**
     * Bind CSS variables for native theming
     * @see Blueprint Section 4.3 - The CSS Variable Integration Strategy
     */
    const bindCSSVariables = useCallback(() => {
        try {
            // Bind theme params CSS vars
            // --tg-theme-bg-color, --tg-theme-text-color, etc.
            bindThemeParamsCssVars();

            // Bind viewport CSS vars for safe areas
            // --tg-viewport-content-safe-area-inset-top, etc.
            bindViewportCssVars();

            // Bind mini app CSS vars
            bindMiniAppCssVars();
        } catch (err) {
            console.error('[useTelegramInit] Failed to bind CSS variables:', err);
            throw err;
        }
    }, []);

    /**
     * Configure the Telegram chrome (header/bottom bar colors)
     * @see Blueprint Section 6.2 - The Container Chrome
     */
    const configureChromeColors = useCallback(async () => {
        try {
            // Set header color to blend with app
            if (config.headerColor) {
                await setMiniAppHeaderColor(config.headerColor);
            }

            // Set bottom bar color to match navigation
            // @see Blueprint Section 4.4 - The Android Navigation Bar Dilemma
            if (config.bottomBarColor) {
                await setMiniAppBottomBarColor(config.bottomBarColor);
            }

            // Set background color
            if (config.backgroundColor) {
                await setMiniAppBackgroundColor(config.backgroundColor);
            }
        } catch (err) {
            console.warn('[useTelegramInit] Failed to configure chrome colors:', err);
            // Non-critical error, continue initialization
        }
    }, [config.headerColor, config.bottomBarColor, config.backgroundColor]);

    /**
     * Request full-screen mode for immersive experience
     * @see Blueprint Section 3.2 - Implementation Mechanics of Full-Screen Mode
     */
    const requestFullscreenMode = useCallback(async () => {
        if (!config.requestFullscreen) {
            return false;
        }

        try {
            // Step 1: Expand viewport to maximum height (prerequisite)
            // @see Blueprint Section 3.2 - Step 2
            await expandViewport();

            // Step 2: Request full-screen mode
            // @see Blueprint Section 3.2 - Step 3
            if (!fullscreen) {
                await requestFullscreen();
                return true;
            }

            return fullscreen;
        } catch (err) {
            console.warn('[useTelegramInit] Full-screen request failed:', err);
            // Some older clients may not support this
            return false;
        }
    }, [config.requestFullscreen, fullscreen]);

    /**
     * Disable vertical swipe gestures to prevent accidental closure
     * @see Blueprint Section 3.4 - Disabling Vertical Swipe Gestures
     */
    const disableSwipeGestures = useCallback(async () => {
        if (!config.disableVerticalSwipes) {
            return;
        }

        try {
            const swipesEnabled = isVerticalSwipesEnabled();
            if (swipesEnabled) {
                await disableVerticalSwipes();
            }
        } catch (err) {
            console.warn('[useTelegramInit] Failed to disable vertical swipes:', err);
        }
    }, [config.disableVerticalSwipes]);

    /**
     * Main initialization effect
     * Orchestrates the complete SDK handshake sequence
     */
    useEffect(() => {
        let isMounted = true;

        const initialize = async () => {
            try {
                // 1. Mount all components
                await mountComponents();

                // 2. Bind CSS variables for immediate theming
                bindCSSVariables();

                // 3. Configure chrome colors
                await configureChromeColors();

                // 4. Disable swipe gestures for native feel
                await disableSwipeGestures();

                // 5. Request full-screen mode
                await requestFullscreenMode();

                // 6. Signal that the app is ready
                await miniAppReady();

                // 7. Determine if running in Telegram
                const isTelegramEnv = typeof (window as any).Telegram?.WebApp !== 'undefined';

                if (isMounted) {
                    setState(prev => ({
                        ...prev,
                        isInitialized: true,
                        isTelegramEnvironment: isTelegramEnv,
                        platform,
                        error: null,
                    }));
                }
            } catch (err) {
                console.error('[useTelegramInit] Initialization failed:', err);
                if (isMounted) {
                    setState(prev => ({
                        ...prev,
                        error: err instanceof Error ? err : new Error(String(err)),
                        isInitialized: true, // Mark as initialized even on error to prevent infinite loading
                    }));
                }
            }
        };

        initialize();

        // Cleanup: unmount components
        return () => {
            isMounted = false;
            // Note: We don't unmount on cleanup as the app might remount
            // unmountViewport();
            // unmountMiniApp();
            // unmountThemeParams();
        };
    }, [
        mountComponents,
        bindCSSVariables,
        configureChromeColors,
        disableSwipeGestures,
        requestFullscreenMode,
        platform,
    ]);

    /**
     * Update state when signals change
     */
    useEffect(() => {
        setState(prev => ({
            ...prev,
            isViewportStable: viewportStable,
            isFullscreen: fullscreen,
            viewport: { width, height },
            safeAreaInsets: safeArea ?? { top: 0, bottom: 0, left: 0, right: 0 },
            contentSafeAreaInsets: contentSafeArea ?? { top: 0, bottom: 0, left: 0, right: 0 },
        }));
    }, [viewportStable, fullscreen, width, height, safeArea, contentSafeArea]);

    return state;
}

export default useTelegramInit;
