/**
 * useAppTheme.ts
 * 
 * Hook for Telegram theme synchronization.
 * Binds theme CSS variables and provides access to theme values.
 * 
 * @see Blueprint Section 6.1 - Adaptive Color Schemas
 */

import { useEffect, useMemo } from 'react';
import { useSignal } from '@telegram-apps/sdk-react';
import {
    bindThemeParamsCssVars,
    isThemeParamsMounted,
    themeParamsState,
    themeParamsBackgroundColor,
    themeParamsTextColor,
    themeParamsHintColor,
    themeParamsLinkColor,
    themeParamsButtonColor,
    themeParamsButtonTextColor,
    themeParamsSecondaryBackgroundColor,
    themeParamsHeaderBackgroundColor,
    themeParamsAccentTextColor,
    themeParamsSectionBackgroundColor,
    themeParamsSectionHeaderTextColor,
    themeParamsSubtitleTextColor,
    themeParamsDestructiveTextColor,
    themeParamsBottomBarBgColor,
    isThemeParamsDark,
} from '@telegram-apps/sdk-react';

/**
 * Theme object returned by the hook
 */
export interface AppTheme {
    /** Background color */
    bgColor: string | undefined;
    /** Primary text color */
    textColor: string | undefined;
    /** Hint/placeholder text color */
    hintColor: string | undefined;
    /** Link color */
    linkColor: string | undefined;
    /** Button background color */
    buttonColor: string | undefined;
    /** Button text color */
    buttonTextColor: string | undefined;
    /** Secondary background color */
    secondaryBgColor: string | undefined;
    /** Header background color */
    headerBgColor: string | undefined;
    /** Accent text color */
    accentTextColor: string | undefined;
    /** Section background color */
    sectionBgColor: string | undefined;
    /** Section header text color */
    sectionHeaderTextColor: string | undefined;
    /** Subtitle text color */
    subtitleTextColor: string | undefined;
    /** Destructive action color (red) */
    destructiveTextColor: string | undefined;
    /** Bottom bar background color */
    bottomBarBgColor: string | undefined;
    /** Whether the theme is dark mode */
    isDark: boolean;
    /** Whether theme params are mounted */
    isMounted: boolean;
}

/**
 * useAppTheme
 * 
 * Hook for accessing and syncing Telegram theme parameters.
 * Automatically binds CSS variables on mount.
 * 
 * @example
 * ```tsx
 * const theme = useAppTheme();
 * 
 * return (
 *   <div style={{ backgroundColor: theme.bgColor }}>
 *     <p style={{ color: theme.textColor }}>Hello</p>
 *     <button style={{ backgroundColor: theme.buttonColor }}>
 *       Click me
 *     </button>
 *   </div>
 * );
 * ```
 */
export function useAppTheme(): AppTheme {
    // Reactive signals from SDK
    const isMounted = useSignal(isThemeParamsMounted);
    const isDark = useSignal(isThemeParamsDark);
    const bgColor = useSignal(themeParamsBackgroundColor);
    const textColor = useSignal(themeParamsTextColor);
    const hintColor = useSignal(themeParamsHintColor);
    const linkColor = useSignal(themeParamsLinkColor);
    const buttonColor = useSignal(themeParamsButtonColor);
    const buttonTextColor = useSignal(themeParamsButtonTextColor);
    const secondaryBgColor = useSignal(themeParamsSecondaryBackgroundColor);
    const headerBgColor = useSignal(themeParamsHeaderBackgroundColor);
    const accentTextColor = useSignal(themeParamsAccentTextColor);
    const sectionBgColor = useSignal(themeParamsSectionBackgroundColor);
    const sectionHeaderTextColor = useSignal(themeParamsSectionHeaderTextColor);
    const subtitleTextColor = useSignal(themeParamsSubtitleTextColor);
    const destructiveTextColor = useSignal(themeParamsDestructiveTextColor);
    const bottomBarBgColor = useSignal(themeParamsBottomBarBgColor);

    // Bind CSS variables when theme is mounted
    useEffect(() => {
        if (isMounted) {
            try {
                bindThemeParamsCssVars();
            } catch (err) {
                console.warn('[useAppTheme] CSS binding warning:', err);
            }
        }
    }, [isMounted]);

    // Memoize theme object to prevent unnecessary re-renders
    const theme = useMemo<AppTheme>(() => ({
        bgColor,
        textColor,
        hintColor,
        linkColor,
        buttonColor,
        buttonTextColor,
        secondaryBgColor,
        headerBgColor,
        accentTextColor,
        sectionBgColor,
        sectionHeaderTextColor,
        subtitleTextColor,
        destructiveTextColor,
        bottomBarBgColor,
        isDark: isDark ?? false,
        isMounted: isMounted ?? false,
    }), [
        bgColor,
        textColor,
        hintColor,
        linkColor,
        buttonColor,
        buttonTextColor,
        secondaryBgColor,
        headerBgColor,
        accentTextColor,
        sectionBgColor,
        sectionHeaderTextColor,
        subtitleTextColor,
        destructiveTextColor,
        bottomBarBgColor,
        isDark,
        isMounted,
    ]);

    return theme;
}

export default useAppTheme;
