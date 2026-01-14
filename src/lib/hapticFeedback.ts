/**
 * hapticFeedback.ts
 * 
 * Utility service for triggering haptic feedback.
 * Provides a simple API for haptics that can be used anywhere in the app.
 * 
 * @see Blueprint Section 7.2 - The HapticFeedback API
 */

import {
    hapticFeedbackImpactOccurred,
    hapticFeedbackNotificationOccurred,
    hapticFeedbackSelectionChanged,
    isHapticFeedbackSupported,
} from '@telegram-apps/sdk-react';

/**
 * Impact feedback styles
 */
export type ImpactStyle = 'light' | 'medium' | 'heavy' | 'rigid' | 'soft';

/**
 * Notification feedback types
 */
export type NotificationType = 'error' | 'success' | 'warning';

/**
 * Check if haptic feedback is supported
 */
export function isHapticsSupported(): boolean {
    try {
        return isHapticFeedbackSupported() ?? false;
    } catch {
        return false;
    }
}

/**
 * Trigger impact haptic feedback
 * Used for: button taps, toggle switches, tab navigation
 * 
 * @param style - The impact style ('light' | 'medium' | 'heavy' | 'rigid' | 'soft')
 * 
 * @example
 * ```ts
 * // Light tap for secondary actions
 * triggerImpact('light');
 * 
 * // Medium tap for primary actions
 * triggerImpact('medium');
 * 
 * // Heavy tap for destructive actions
 * triggerImpact('heavy');
 * ```
 */
export function triggerImpact(style: ImpactStyle = 'medium'): void {
    try {
        hapticFeedbackImpactOccurred(style);
    } catch (err) {
        // Silently fail if haptics not available
        console.debug('[Haptics] Impact failed:', err);
    }
}

/**
 * Trigger notification haptic feedback
 * Used for: async operation completion, form validation, errors
 * 
 * @param type - The notification type ('success' | 'warning' | 'error')
 * 
 * @example
 * ```ts
 * // Success feedback after saving
 * triggerNotification('success');
 * 
 * // Error feedback for validation failure
 * triggerNotification('error');
 * 
 * // Warning feedback for important alerts
 * triggerNotification('warning');
 * ```
 */
export function triggerNotification(type: NotificationType = 'success'): void {
    try {
        hapticFeedbackNotificationOccurred(type);
    } catch (err) {
        // Silently fail if haptics not available
        console.debug('[Haptics] Notification failed:', err);
    }
}

/**
 * Trigger selection changed haptic feedback
 * Used for: slider movement, picker wheel, carousel swipe
 * 
 * @example
 * ```ts
 * // When user scrolls through a picker
 * onPickerChange={(value) => {
 *   triggerSelection();
 *   setValue(value);
 * }}
 * ```
 */
export function triggerSelection(): void {
    try {
        hapticFeedbackSelectionChanged();
    } catch (err) {
        // Silently fail if haptics not available
        console.debug('[Haptics] Selection failed:', err);
    }
}

/**
 * HapticFeedback service object
 * Provides all haptic methods in a single object for convenience
 * 
 * @example
 * ```ts
 * import { HapticFeedback } from '@/lib/hapticFeedback';
 * 
 * // On button click
 * HapticFeedback.impact('medium');
 * 
 * // On form submit success
 * HapticFeedback.notification('success');
 * 
 * // On slider change
 * HapticFeedback.selection();
 * ```
 */
export const HapticFeedback = {
    /** Trigger impact feedback */
    impact: triggerImpact,
    /** Trigger notification feedback */
    notification: triggerNotification,
    /** Trigger selection feedback */
    selection: triggerSelection,
    /** Check if haptics are supported */
    isSupported: isHapticsSupported,
} as const;

export default HapticFeedback;
