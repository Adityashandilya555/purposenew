/**
 * NativeButtonExample.tsx
 * 
 * Example usage of the NativeButton component with haptic feedback.
 * This demonstrates all button variants and states.
 */

import { useState } from 'react';
import { NativeButton } from './NativeButton';
import { HapticFeedback } from '../../lib/hapticFeedback';
import { useAppTheme } from '../../hooks/useAppTheme';

/**
 * Example component demonstrating NativeButton usage
 */
export function NativeButtonExample(): React.ReactElement {
    const theme = useAppTheme();
    const [loading, setLoading] = useState(false);
    const [count, setCount] = useState(0);

    // Simulate async action
    const handleSubmit = async () => {
        setLoading(true);

        // Simulate API call
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Success haptic feedback
        HapticFeedback.notification('success');
        setLoading(false);
    };

    // Counter with selection haptic
    const handleIncrement = () => {
        HapticFeedback.selection();
        setCount(prev => prev + 1);
    };

    return (
        <div style={{
            padding: '20px',
            backgroundColor: theme.bgColor,
            minHeight: '100vh',
        }}>
            <h2 style={{
                color: theme.textColor,
                marginBottom: '24px',
            }}>
                NativeButton Examples
            </h2>

            {/* Primary Button */}
            <section style={{ marginBottom: '24px' }}>
                <h3 style={{ color: theme.sectionHeaderTextColor, fontSize: '13px', marginBottom: '8px' }}>
                    PRIMARY (Medium Haptic)
                </h3>
                <NativeButton variant="primary" onClick={() => alert('Primary clicked!')}>
                    Primary Action
                </NativeButton>
            </section>

            {/* Secondary Button */}
            <section style={{ marginBottom: '24px' }}>
                <h3 style={{ color: theme.sectionHeaderTextColor, fontSize: '13px', marginBottom: '8px' }}>
                    SECONDARY (Light Haptic)
                </h3>
                <NativeButton variant="secondary" onClick={() => alert('Secondary clicked!')}>
                    Secondary Action
                </NativeButton>
            </section>

            {/* Danger Button */}
            <section style={{ marginBottom: '24px' }}>
                <h3 style={{ color: theme.sectionHeaderTextColor, fontSize: '13px', marginBottom: '8px' }}>
                    DANGER (Error Notification Haptic)
                </h3>
                <NativeButton variant="danger" onClick={() => alert('Danger clicked!')}>
                    Delete Item
                </NativeButton>
            </section>

            {/* Ghost Button */}
            <section style={{ marginBottom: '24px' }}>
                <h3 style={{ color: theme.sectionHeaderTextColor, fontSize: '13px', marginBottom: '8px' }}>
                    GHOST (Light Haptic)
                </h3>
                <NativeButton variant="ghost" onClick={() => alert('Ghost clicked!')}>
                    Learn More
                </NativeButton>
            </section>

            {/* Loading State */}
            <section style={{ marginBottom: '24px' }}>
                <h3 style={{ color: theme.sectionHeaderTextColor, fontSize: '13px', marginBottom: '8px' }}>
                    LOADING STATE
                </h3>
                <NativeButton variant="primary" loading={loading} onClick={handleSubmit}>
                    {loading ? 'Saving...' : 'Save Changes'}
                </NativeButton>
            </section>

            {/* Size Variants */}
            <section style={{ marginBottom: '24px' }}>
                <h3 style={{ color: theme.sectionHeaderTextColor, fontSize: '13px', marginBottom: '8px' }}>
                    SIZE VARIANTS
                </h3>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <NativeButton variant="primary" size="small">Small</NativeButton>
                    <NativeButton variant="primary" size="medium">Medium</NativeButton>
                    <NativeButton variant="primary" size="large">Large</NativeButton>
                </div>
            </section>

            {/* Full Width */}
            <section style={{ marginBottom: '24px' }}>
                <h3 style={{ color: theme.sectionHeaderTextColor, fontSize: '13px', marginBottom: '8px' }}>
                    FULL WIDTH
                </h3>
                <NativeButton variant="primary" fullWidth>
                    Full Width Button
                </NativeButton>
            </section>

            {/* Counter with Selection Haptic */}
            <section style={{ marginBottom: '24px' }}>
                <h3 style={{ color: theme.sectionHeaderTextColor, fontSize: '13px', marginBottom: '8px' }}>
                    SELECTION HAPTIC (For Counters)
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <NativeButton variant="secondary" onClick={handleIncrement}>
                        +1
                    </NativeButton>
                    <span style={{
                        color: theme.textColor,
                        fontSize: '24px',
                        fontWeight: 'bold',
                    }}>
                        {count}
                    </span>
                </div>
            </section>

            {/* Disabled State */}
            <section style={{ marginBottom: '24px' }}>
                <h3 style={{ color: theme.sectionHeaderTextColor, fontSize: '13px', marginBottom: '8px' }}>
                    DISABLED STATE (No Haptic)
                </h3>
                <NativeButton variant="primary" disabled>
                    Disabled Button
                </NativeButton>
            </section>

            {/* Theme Info */}
            <section style={{
                marginTop: '40px',
                padding: '16px',
                backgroundColor: theme.secondaryBgColor,
                borderRadius: '12px',
            }}>
                <h3 style={{
                    color: theme.sectionHeaderTextColor,
                    fontSize: '13px',
                    marginBottom: '8px'
                }}>
                    CURRENT THEME
                </h3>
                <p style={{ color: theme.hintColor, fontSize: '14px' }}>
                    Mode: {theme.isDark ? '🌙 Dark' : '☀️ Light'}
                </p>
                <p style={{ color: theme.hintColor, fontSize: '14px' }}>
                    Button Color: {theme.buttonColor}
                </p>
            </section>
        </div>
    );
}

export default NativeButtonExample;
