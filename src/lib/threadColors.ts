/**
 * Thread Colors Utility
 * 
 * Generates unique, vibrant color schemes for thread rooms based on 
 * hashtag colors. Each hashtag gets a deterministic random color,
 * and the thread's color scheme is based on the dominant hashtags.
 * 
 * Colors are designed to be eye-catching and premium-feeling.
 */

import { getUserColor } from './stringsService';

// Vibrant color palette for hashtags - carefully curated for visual impact
const HASHTAG_COLORS = [
    '#FF6B6B', // Coral Red
    '#4ECDC4', // Teal
    '#45B7D1', // Sky Blue
    '#96CEB4', // Sage Green
    '#F7DC6F', // Vibrant Yellow
    '#A29BFE', // Lavender
    '#FD79A8', // Pink
    '#00B894', // Emerald
    '#E17055', // Burnt Orange
    '#74B9FF', // Light Blue
    '#55EFC4', // Aqua Mint
    '#FDCB6E', // Gold
    '#6C5CE7', // Electric Purple
    '#00CEC9', // Turquoise
    '#E84393', // Magenta
    '#0984E3', // Royal Blue
    '#D63031', // Crimson
    '#00B894', // Mint Green
    '#FF7675', // Salmon
    '#A3CB38', // Lime Green
    '#1289A7', // Ocean Blue
    '#FDA7DF', // Light Pink
    '#12CBC4', // Aquamarine
    '#B53471', // Wine
    '#F79F1F', // Amber
    '#EE5A24', // Vivid Orange
    '#9980FA', // Soft Purple
    '#C4E538', // Chartreuse
    '#FF3838', // Hot Red
    '#3AE374', // Bright Green
];

// Color intensity levels for different UI contexts
export type ColorIntensity = 'low' | 'medium' | 'high' | 'vibrant';

// Get opacity values for different intensities
function getIntensityOpacity(intensity: ColorIntensity): { bg: string; border: string; glow: string } {
    switch (intensity) {
        case 'low':
            return { bg: '15', border: '30', glow: '20' };
        case 'medium':
            return { bg: '25', border: '45', glow: '35' };
        case 'high':
            return { bg: '40', border: '60', glow: '50' };
        case 'vibrant':
            return { bg: '55', border: '75', glow: '65' };
    }
}

// Thread color scheme interface
export interface ThreadColorScheme {
    primary: string;      // Dominant hashtag color
    secondary: string;    // Second most common hashtag color
    tertiary: string;     // Third hashtag color
    gradient: string;     // CSS gradient string
    borderColor: string;  // Border color with opacity
    glowColor: string;    // Box shadow glow
}

// Fallback colors when no hashtags
const DEFAULT_COLORS = {
    primary: '#22d3ee',   // cyan
    secondary: '#818cf8', // indigo
    tertiary: '#c084fc',  // purple
};

/**
 * Generate a deterministic color for a hashtag based on its name.
 * No API needed - uses consistent hash function.
 * 
 * @param hashtag - The hashtag string (without #)
 * @returns A hex color string
 */
export function getHashtagColor(hashtag: string): string {
    // Simple consistent hash based on characters and positions
    const hash = hashtag
        .toLowerCase()
        .split('')
        .reduce((acc, char, i) => acc + char.charCodeAt(0) * (i + 1) * 31, 0);

    return HASHTAG_COLORS[Math.abs(hash) % HASHTAG_COLORS.length];
}

/**
 * Count hashtag occurrences and return sorted by frequency.
 * This helps determine the "dominant" colors for a thread.
 * 
 * @param hashtags - Array of all hashtags from all strings in thread
 * @returns Sorted array of unique hashtags (most common first)
 */
function getSortedHashtagsByFrequency(hashtags: string[]): string[] {
    const frequency: Record<string, number> = {};

    hashtags.forEach(tag => {
        const normalizedTag = tag.toLowerCase();
        frequency[normalizedTag] = (frequency[normalizedTag] || 0) + 1;
    });

    return Object.entries(frequency)
        .sort((a, b) => b[1] - a[1])
        .map(([tag]) => tag);
}

/**
 * Generate a color scheme for a thread based on its hashtags.
 * Uses the most dominant hashtags (by frequency) to determine colors.
 * 
 * @param allHashtags - Array of all hashtags from all strings in the thread
 * @returns ThreadColorScheme object
 */
export function getThreadColorSchemeFromHashtags(allHashtags: string[]): ThreadColorScheme {
    // Get hashtags sorted by frequency (most common first)
    const sortedHashtags = getSortedHashtagsByFrequency(allHashtags);

    // Get colors for top 3 hashtags
    const colors = sortedHashtags.slice(0, 3).map(tag => getHashtagColor(tag));

    // Assign colors (fallback to defaults if not enough hashtags)
    const primary = colors[0] || DEFAULT_COLORS.primary;
    const secondary = colors[1] || colors[0] || DEFAULT_COLORS.secondary;
    const tertiary = colors[2] || colors[1] || colors[0] || DEFAULT_COLORS.tertiary;

    // Create vibrant gradient from the colors (higher opacity for visual impact)
    const gradient = `linear-gradient(135deg, ${primary}35 0%, ${secondary}25 50%, ${tertiary}15 100%)`;

    // Border and glow with primary color (more visible)
    const borderColor = `${primary}50`;
    const glowColor = `${primary}40`;

    return {
        primary,
        secondary,
        tertiary,
        gradient,
        borderColor,
        glowColor,
    };
}

/**
 * Generate a color scheme for a thread based on its contributors (legacy).
 * Kept for backwards compatibility.
 * 
 * @param userIds - Array of contributor user IDs (from source_strings)
 * @returns ThreadColorScheme object
 */
export function getThreadColorScheme(userIds: string[]): ThreadColorScheme {
    // Use default colors - this function is now mainly for fallback
    // The primary method should be getThreadColorSchemeFromHashtags

    // Get unique user IDs (first 3 only)
    const uniqueIds = [...new Set(userIds)].slice(0, 3);

    // Get colors for first 3 contributors
    const colors = uniqueIds.map((id: string) => getUserColor(id));

    // Assign colors (fallback to defaults if not enough contributors)
    const primary = colors[0] || DEFAULT_COLORS.primary;
    const secondary = colors[1] || colors[0] || DEFAULT_COLORS.secondary;
    const tertiary = colors[2] || colors[1] || colors[0] || DEFAULT_COLORS.tertiary;

    // Create vibrant gradient from the colors
    const gradient = `linear-gradient(135deg, ${primary}35 0%, ${secondary}25 50%, ${tertiary}15 100%)`;

    // Border and glow with primary color (more visible)
    const borderColor = `${primary}50`;
    const glowColor = `${primary}40`;

    return {
        primary,
        secondary,
        tertiary,
        gradient,
        borderColor,
        glowColor,
    };
}

/**
 * Get CSS custom properties object for a thread color scheme.
 * Use this to apply dynamic styles via inline style.
 */
export function getThreadColorStyles(scheme: ThreadColorScheme): React.CSSProperties {
    return {
        '--thread-primary': scheme.primary,
        '--thread-secondary': scheme.secondary,
        '--thread-tertiary': scheme.tertiary,
        '--thread-gradient': scheme.gradient,
        '--thread-border': scheme.borderColor,
        '--thread-glow': scheme.glowColor,
    } as React.CSSProperties;
}

/**
 * Generate accent bar gradient for thread cards based on hashtags.
 * 
 * @param hashtags - Array of hashtags from the thread
 * @returns CSS gradient string
 */
export function getThreadAccentBar(hashtags: string[]): string {
    const scheme = getThreadColorSchemeFromHashtags(hashtags);
    return `linear-gradient(90deg, ${scheme.primary}, ${scheme.secondary}, ${scheme.tertiary})`;
}

/**
 * Generate accent bar gradient from user IDs (legacy support).
 * 
 * @param userIds - Array of user IDs
 * @returns CSS gradient string
 */
export function getThreadAccentBarFromUserIds(userIds: string[]): string {
    const scheme = getThreadColorScheme(userIds);
    return `linear-gradient(90deg, ${scheme.primary}, ${scheme.secondary}, ${scheme.tertiary})`;
}

/**
 * Generate glow/shadow styles for hashtag badges.
 * Creates a subtle glow effect matching the hashtag color.
 * 
 * @param color - The hashtag color
 * @param intensity - How strong the glow should be
 * @returns CSS box-shadow string
 */
export function getHashtagGlow(color: string, intensity: ColorIntensity = 'medium'): string {
    const opacities = getIntensityOpacity(intensity);
    return `0 0 12px ${color}${opacities.glow}, 0 0 24px ${color}${Math.floor(parseInt(opacities.glow) / 2).toString().padStart(2, '0')}`;
}

/**
 * Generate vibrant gradient background for thread headers.
 * More saturated and visible than the standard gradient.
 * 
 * @param scheme - The thread color scheme
 * @param intensity - How vibrant the gradient should be
 * @returns CSS gradient string
 */
export function getVibrantGradient(scheme: ThreadColorScheme, intensity: ColorIntensity = 'high'): string {
    const opacities = getIntensityOpacity(intensity);
    return `linear-gradient(135deg, ${scheme.primary}${opacities.bg} 0%, ${scheme.secondary}${Math.floor(parseInt(opacities.bg) * 0.7).toString().padStart(2, '0')} 50%, ${scheme.tertiary}${Math.floor(parseInt(opacities.bg) * 0.5).toString().padStart(2, '0')} 100%)`;
}

/**
 * Generate styles for a vibrant hashtag badge.
 * Includes background, text color, border, and glow.
 * 
 * @param hashtag - The hashtag string
 * @param intensity - Visual intensity level
 * @returns React.CSSProperties object
 */
export function getVibrantHashtagStyles(hashtag: string, intensity: ColorIntensity = 'medium'): React.CSSProperties {
    const color = getHashtagColor(hashtag);
    const opacities = getIntensityOpacity(intensity);

    return {
        backgroundColor: `${color}${opacities.bg}`,
        color: color,
        border: `1px solid ${color}${opacities.border}`,
        boxShadow: `0 0 8px ${color}${opacities.glow}`,
        textShadow: `0 0 8px ${color}40`,
    };
}

/**
 * Generate button styles that match the thread's primary color.
 * 
 * @param scheme - The thread color scheme
 * @returns React.CSSProperties for button styling
 */
export function getThreadButtonStyles(scheme: ThreadColorScheme): React.CSSProperties {
    return {
        background: `linear-gradient(135deg, ${scheme.primary}, ${scheme.secondary})`,
        boxShadow: `0 4px 15px ${scheme.primary}40, 0 0 20px ${scheme.primary}20`,
    };
}

/**
 * Generate comprehensive thread view styles including multiple elements.
 * Returns an object with styles for different UI components.
 * 
 * @param allHashtags - All hashtags in the thread
 * @returns Object with styles for header, tabs, cards, etc.
 */
export function getThreadViewStyles(allHashtags: string[]): {
    scheme: ThreadColorScheme;
    header: React.CSSProperties;
    accentBar: React.CSSProperties;
    activeTab: React.CSSProperties;
    sectionBorder: React.CSSProperties;
    primaryButton: React.CSSProperties;
    card: React.CSSProperties;
} {
    const scheme = getThreadColorSchemeFromHashtags(allHashtags);

    return {
        scheme,
        header: {
            background: getVibrantGradient(scheme, 'high'),
            borderLeft: `4px solid ${scheme.primary}`,
            boxShadow: `inset 0 0 30px ${scheme.primary}10`,
        },
        accentBar: {
            background: `linear-gradient(90deg, ${scheme.primary}, ${scheme.secondary}, ${scheme.tertiary})`,
            boxShadow: `0 2px 10px ${scheme.primary}50`,
        },
        activeTab: {
            borderColor: scheme.primary,
            color: scheme.primary,
            textShadow: `0 0 10px ${scheme.primary}60`,
        },
        sectionBorder: {
            borderColor: `${scheme.primary}30`,
            boxShadow: `0 0 15px ${scheme.primary}10`,
        },
        primaryButton: {
            background: `linear-gradient(135deg, ${scheme.primary}, ${scheme.secondary})`,
            boxShadow: `0 4px 15px ${scheme.primary}40`,
        },
        card: {
            background: `linear-gradient(135deg, ${scheme.primary}08, transparent)`,
            borderColor: `${scheme.primary}25`,
        },
    };
}

/**
 * Generate card styles for thread list items.
 * 
 * @param hashtags - Hashtags for this thread
 * @returns React.CSSProperties for card styling
 */
export function getThreadCardStyles(hashtags: string[]): React.CSSProperties {
    const scheme = getThreadColorSchemeFromHashtags(hashtags);
    return {
        background: `linear-gradient(135deg, ${scheme.primary}12 0%, transparent 60%)`,
        borderColor: `${scheme.primary}30`,
    };
}
