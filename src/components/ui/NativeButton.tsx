/**
 * NativeButton.tsx
 * 
 * A native-feeling button component with Telegram theme integration
 * and haptic feedback support.
 * 
 * @see Blueprint Section 7.3 - Integration with React
 */

import { forwardRef, type ButtonHTMLAttributes, type MouseEvent } from 'react';
import { HapticFeedback } from '../../lib/hapticFeedback';
import './NativeButton.css';

/**
 * Button variants with corresponding haptic feedback
 */
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

/**
 * Button sizes
 */
export type ButtonSize = 'small' | 'medium' | 'large';

/**
 * NativeButton props extending standard button attributes
 */
export interface NativeButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    /** Visual variant of the button */
    variant?: ButtonVariant;
    /** Size of the button */
    size?: ButtonSize;
    /** Whether the button takes full width */
    fullWidth?: boolean;
    /** Whether to disable haptic feedback */
    disableHaptics?: boolean;
    /** Loading state */
    loading?: boolean;
}

/**
 * Map of variants to haptic feedback types
 */
const VARIANT_HAPTICS = {
    primary: () => HapticFeedback.impact('medium'),
    secondary: () => HapticFeedback.impact('light'),
    danger: () => HapticFeedback.notification('error'),
    ghost: () => HapticFeedback.impact('light'),
} as const;

/**
 * NativeButton
 * 
 * A button component that looks and feels native on Telegram.
 * Uses Telegram theme CSS variables and provides haptic feedback.
 * 
 * @example
 * ```tsx
 * // Primary action button
 * <NativeButton variant="primary" onClick={handleSubmit}>
 *   Submit
 * </NativeButton>
 * 
 * // Secondary/cancel button
 * <NativeButton variant="secondary" onClick={handleCancel}>
 *   Cancel
 * </NativeButton>
 * 
 * // Danger/destructive button
 * <NativeButton variant="danger" onClick={handleDelete}>
 *   Delete
 * </NativeButton>
 * 
 * // Loading state
 * <NativeButton variant="primary" loading>
 *   Saving...
 * </NativeButton>
 * ```
 */
export const NativeButton = forwardRef<HTMLButtonElement, NativeButtonProps>(
    (
        {
            variant = 'primary',
            size = 'medium',
            fullWidth = false,
            disableHaptics = false,
            loading = false,
            disabled,
            className,
            children,
            onClick,
            ...props
        },
        ref
    ) => {
        /**
         * Handle click with haptic feedback
         */
        const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
            // Trigger haptic feedback
            if (!disableHaptics && !disabled && !loading) {
                VARIANT_HAPTICS[variant]();
            }

            // Call original onClick
            if (onClick && !disabled && !loading) {
                onClick(event);
            }
        };

        // Compose class names
        const classNames = [
            'native-button',
            `native-button--${variant}`,
            `native-button--${size}`,
            fullWidth && 'native-button--full-width',
            loading && 'native-button--loading',
            disabled && 'native-button--disabled',
            className,
        ]
            .filter(Boolean)
            .join(' ');

        return (
            <button
                ref={ref}
                className={classNames}
                disabled={disabled || loading}
                onClick={handleClick}
                {...props}
            >
                {loading && <span className="native-button__spinner" />}
                <span className={loading ? 'native-button__content--loading' : ''}>
                    {children}
                </span>
            </button>
        );
    }
);

NativeButton.displayName = 'NativeButton';

export default NativeButton;
