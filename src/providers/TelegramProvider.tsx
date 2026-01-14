/**
 * TelegramProvider.tsx
 * 
 * Root provider for Telegram Mini App SDK integration.
 * Handles SDK initialization after mock has been set up by initMock.ts.
 * 
 * NOTE: The mock environment is now set up in initMock.ts which MUST be
 * imported before this file. This ensures mockTelegramEnv runs before
 * the SDK tries to read launch parameters.
 * 
 * @see Blueprint Section 2.2 - The SDKProvider Pattern
 */

import { useEffect, useState, type ReactNode, type ReactElement } from 'react';
import { init, setDebug } from '@telegram-apps/sdk-react';

/**
 * Props for the TelegramProvider component
 */
interface TelegramProviderProps {
    children: ReactNode;
    /** Enable debug logging */
    debug?: boolean;
}

/**
 * TelegramProvider
 * 
 * Root provider component that initializes the Telegram Mini App SDK.
 * Mock environment setup is handled by initMock.ts (imported in main.tsx).
 * 
 * @example
 * ```tsx
 * // In main.tsx (initMock must be imported first!)
 * import './initMock';
 * import { TelegramProvider } from "./providers/TelegramProvider";
 * 
 * createRoot(document.getElementById('root')!).render(
 *   <TelegramProvider debug={import.meta.env.DEV}>
 *     <App />
 *   </TelegramProvider>
 * );
 * ```
 */
export function TelegramProvider({
    children,
    debug = false,
}: TelegramProviderProps): ReactElement {
    const [isReady, setIsReady] = useState(false);
    const [error, setError] = useState<Error | null>(null);

    useEffect(() => {
        try {
            // Enable SDK debug logging if requested
            setDebug(debug);

            // Initialize the SDK
            // This sets up the internal state and event listeners
            // Mock environment was already set up by initMock.ts
            const cleanup = init();

            // Store cleanup for potential future use
            (window as any).__telegramSDKCleanup = cleanup;

            if (debug) {
                console.log('[TelegramProvider] SDK initialized successfully');
            }

            setIsReady(true);
        } catch (err) {
            console.error('[TelegramProvider] SDK initialization failed:', err);
            setError(err instanceof Error ? err : new Error(String(err)));
            // Still mark as ready to render the app (it will show error state)
            setIsReady(true);
        }

        // Cleanup on unmount
        return () => {
            const cleanup = (window as any).__telegramSDKCleanup;
            if (typeof cleanup === 'function') {
                cleanup();
            }
        };
    }, [debug]);

    // Show loading state while SDK initializes
    if (!isReady) {
        return (
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100vh',
                    backgroundColor: 'var(--tg-theme-bg-color, #ffffff)',
                }}
            >
                {/* Minimal loading state */}
            </div>
        );
    }

    // Show error state if initialization failed
    if (error) {
        return (
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100vh',
                    padding: '20px',
                    backgroundColor: 'var(--tg-theme-bg-color, #ffffff)',
                    color: 'var(--tg-theme-destructive-text-color, #ff3b30)',
                    textAlign: 'center',
                }}
            >
                <h2 style={{ marginBottom: '10px' }}>Telegram Initialization Error</h2>
                <p style={{ opacity: 0.8 }}>{error.message}</p>
                <p style={{ fontSize: '12px', marginTop: '20px', opacity: 0.5 }}>
                    Make sure you're opening this app within Telegram.
                </p>
            </div>
        );
    }

    // Check if mock environment is active (set by initMock.ts)
    const isMocked = import.meta.env.DEV && typeof (window as any).__mockTelegramEnv !== 'undefined'
        || (typeof (window as any).Telegram?.WebApp?.platform === 'string'
            && (window as any).Telegram?.WebApp?.platform === 'android'
            && import.meta.env.DEV);

    return (
        <>
            {debug && isMocked && (
                <div
                    style={{
                        position: 'fixed',
                        top: 'max(var(--tg-viewport-content-safe-area-inset-top, 0px), 4px)',
                        right: 4,
                        padding: '2px 6px',
                        fontSize: '10px',
                        fontFamily: 'monospace',
                        backgroundColor: '#ff9800',
                        color: '#000',
                        borderRadius: 4,
                        zIndex: 99999,
                        pointerEvents: 'none',
                    }}
                >
                    MOCK: Android
                </div>
            )}
            {children}
        </>
    );
}

export default TelegramProvider;
