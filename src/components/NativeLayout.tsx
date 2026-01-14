/**
 * NativeLayout.tsx
 * 
 * A wrapper component that implements the "Native-Grade" Android experience.
 * Handles viewport stabilization, full-screen mode, safe area management,
 * and gesture control to eliminate the "web" feel.
 * 
 * Includes a safety timeout to prevent infinite loading in mock environments.
 * 
 * @see Blueprint Section 3 - Mastering the Android Viewport
 * @see Blueprint Section 4 - Safe Area Awareness
 */

import { useEffect, useState, useRef, type ReactNode } from 'react';
import { useSignal } from '@telegram-apps/sdk-react';
import {
    // Viewport functions and signals
    mountViewport,
    expandViewport,
    requestFullscreen,
    bindViewportCssVars,
    isViewportMounted,
    isViewportStable,
    isFullscreen,
    viewportHeight,
    viewportWidth,
    viewportContentSafeAreaInsets,
    viewportSafeAreaInsets,
    // Mini App functions and signals
    mountMiniApp,
    setMiniAppHeaderColor,
    setMiniAppBottomBarColor,
    setMiniAppBackgroundColor,
    bindMiniAppCssVars,
    isMiniAppMounted,
    miniAppReady,
    // Theme functions and signals
    mountThemeParams,
    bindThemeParamsCssVars,
    isThemeParamsMounted,
    themeParamsBackgroundColor,
    // Swipe behavior
    disableVerticalSwipes,
    isVerticalSwipesEnabled,
} from '@telegram-apps/sdk-react';

// Import Telegram-specific global styles
import '../styles/telegram-globals.css';

/**
 * Safety timeout in milliseconds
 * If the app hasn't loaded after this time, force render
 */
const SAFETY_TIMEOUT_MS = 2000;

/**
 * Props for NativeLayout component
 */
interface NativeLayoutProps {
    children: ReactNode;
    /** Show debug information overlay */
    debug?: boolean;
    /** Custom loading component while viewport stabilizes */
    loadingComponent?: ReactNode;
    /** Background color for the app (hex) */
    backgroundColor?: `#${string}`;
    /** Header color for Telegram chrome */
    headerColor?: 'bg_color' | 'secondary_bg_color' | `#${string}`;
    /** Bottom bar color for Android navigation */
    bottomBarColor?: `#${string}`;
}

/**
 * Loading placeholder component
 */
function LoadingPlaceholder(): React.ReactElement {
    return (
        <div className="tg-loading-placeholder">
            <div className="tg-loading-spinner" />
        </div>
    );
}

/**
 * Debug overlay showing viewport and safe area information
 */
function DebugOverlay({
    height,
    width,
    isStable,
    isFullscreenMode,
    safeAreaInsets,
    contentSafeAreaInsets,
    forceRendered,
}: {
    height: number;
    width: number;
    isStable: boolean;
    isFullscreenMode: boolean;
    safeAreaInsets: { top: number; bottom: number; left: number; right: number } | null;
    contentSafeAreaInsets: { top: number; bottom: number; left: number; right: number } | null;
    forceRendered: boolean;
}): React.ReactElement {
    return (
        <div className="tg-debug-overlay">
            <div className="tg-debug-section">
                <strong>Viewport</strong>
                <span>{width}×{height}px</span>
                <span>Stable: {isStable ? '✓' : '○'}</span>
                <span>Fullscreen: {isFullscreenMode ? '✓' : '○'}</span>
                {forceRendered && <span style={{ color: '#ff9800' }}>⚠ Force Rendered</span>}
            </div>
            <div className="tg-debug-section">
                <strong>Safe Area</strong>
                <span>T:{safeAreaInsets?.top ?? 0} B:{safeAreaInsets?.bottom ?? 0}</span>
                <span>L:{safeAreaInsets?.left ?? 0} R:{safeAreaInsets?.right ?? 0}</span>
            </div>
            <div className="tg-debug-section">
                <strong>Content Safe</strong>
                <span>T:{contentSafeAreaInsets?.top ?? 0} B:{contentSafeAreaInsets?.bottom ?? 0}</span>
            </div>
        </div>
    );
}

/**
 * Safely call an async SDK function, ignoring errors gracefully
 */
async function safeCall<T>(
    fn: () => Promise<T>,
    name: string
): Promise<T | null> {
    try {
        return await fn();
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (
            message.includes('already mounting') ||
            message.includes('Concurrent') ||
            message.includes('already mounted') ||
            message.includes('unmounted')
        ) {
            console.log(`[NativeLayout] ${name}: already in progress or done`);
            return null;
        }
        console.warn(`[NativeLayout] ${name} warning:`, err);
        return null;
    }
}

/**
 * NativeLayout
 * 
 * Wrapper component for native-grade Android experience.
 * Includes safety timeout to prevent infinite loading in mock environments.
 */
export function NativeLayout({
    children,
    debug = false,
    loadingComponent,
    backgroundColor = '#ffffff',
    headerColor = 'bg_color',
    bottomBarColor = '#ffffff',
}: NativeLayoutProps): React.ReactElement {
    // Reactive signals from SDK
    const viewportMounted = useSignal(isViewportMounted);
    const miniAppMounted = useSignal(isMiniAppMounted);
    const themeParamsMounted = useSignal(isThemeParamsMounted);
    const viewportStable = useSignal(isViewportStable);
    const fullscreenMode = useSignal(isFullscreen);
    const height = useSignal(viewportHeight);
    const width = useSignal(viewportWidth);
    const safeAreaInsets = useSignal(viewportSafeAreaInsets);
    const contentSafeAreaInsets = useSignal(viewportContentSafeAreaInsets);
    const themeBgColor = useSignal(themeParamsBackgroundColor);

    // Local state
    const [isReady, setIsReady] = useState(false);
    const [forceRender, setForceRender] = useState(false);
    const initStartedRef = useRef(false);

    /**
     * Safety timeout effect
     * Forces rendering after SAFETY_TIMEOUT_MS if still loading
     */
    useEffect(() => {
        const timer = setTimeout(() => {
            if (!isReady) {
                console.warn(`[NativeLayout] Force rendering due to timeout (${SAFETY_TIMEOUT_MS}ms)`);
                setForceRender(true);
            }
        }, SAFETY_TIMEOUT_MS);

        return () => clearTimeout(timer);
    }, [isReady]);

    /**
     * Single initialization effect that runs once
     */
    useEffect(() => {
        // Prevent double initialization from strict mode
        if (initStartedRef.current) {
            return;
        }
        initStartedRef.current = true;

        const init = async () => {
            console.log('[NativeLayout] Starting initialization...');

            // Step 1: Mount components (ignore errors - they may already be mounted)
            await safeCall(() => mountThemeParams(), 'mountThemeParams');
            await safeCall(() => mountViewport(), 'mountViewport');
            await safeCall(() => mountMiniApp(), 'mountMiniApp');

            // Small delay to let signals propagate in mock environment
            await new Promise(resolve => setTimeout(resolve, 50));

            // Step 2: Bind CSS variables
            try {
                bindViewportCssVars();
                bindThemeParamsCssVars();
                bindMiniAppCssVars();
                console.log('[NativeLayout] CSS variables bound');
            } catch (err) {
                console.warn('[NativeLayout] CSS binding warning:', err);
            }

            // Step 3: Configure chrome colors
            await safeCall(
                () => setMiniAppHeaderColor(headerColor),
                'setHeaderColor'
            );
            await safeCall(
                () => setMiniAppBackgroundColor(backgroundColor),
                'setBackgroundColor'
            );
            await safeCall(
                () => setMiniAppBottomBarColor(bottomBarColor),
                'setBottomBarColor'
            );

            // Step 4: Android Stabilization Sequence
            console.log('[NativeLayout] Executing stabilization sequence...');
            await safeCall(() => expandViewport(), 'expandViewport');
            await safeCall(() => requestFullscreen(), 'requestFullscreen');

            // Step 5: Disable vertical swipes
            try {
                if (isVerticalSwipesEnabled()) {
                    await disableVerticalSwipes();
                    console.log('[NativeLayout] Vertical swipes disabled');
                }
            } catch (err) {
                console.warn('[NativeLayout] Swipe warning:', err);
            }

            // Step 6: Signal ready
            await safeCall(() => miniAppReady(), 'miniAppReady');

            console.log('[NativeLayout] Initialization complete');
            setIsReady(true);
        };

        init();
    }, []); // Empty deps - run once

    // Determine if we should show content
    // Show content if:
    // 1. isReady is true (normal flow completed)
    // 2. OR forceRender is true (safety timeout triggered)
    // 3. AND optionally check viewportMounted && viewportStable for proper native feel
    const shouldShowContent = isReady || forceRender;

    // Log what we're rendering for debugging
    if (debug) {
        if (shouldShowContent) {
            console.log('[NativeLayout] Rendering App (ready:', isReady, ', forced:', forceRender, ')');
        } else {
            console.log('[NativeLayout] Rendering Loader...');
        }
    }

    if (!shouldShowContent) {
        return (
            <div
                className="tg-native-layout tg-native-layout--loading"
                style={{
                    backgroundColor: themeBgColor ?? backgroundColor,
                }}
            >
                {loadingComponent ?? <LoadingPlaceholder />}
            </div>
        );
    }

    return (
        <div
            className="tg-native-layout"
            data-fullscreen={fullscreenMode}
            data-stable={viewportStable}
            data-force-rendered={forceRender}
        >
            {/* Main content area with safe area padding */}
            <div className="tg-native-layout__content">
                {children}
            </div>

            {/* Debug overlay */}
            {debug && (
                <DebugOverlay
                    height={height}
                    width={width}
                    isStable={viewportStable}
                    isFullscreenMode={fullscreenMode}
                    safeAreaInsets={safeAreaInsets}
                    contentSafeAreaInsets={contentSafeAreaInsets}
                    forceRendered={forceRender}
                />
            )}
        </div>
    );
}

export default NativeLayout;
