/**
 * Logger Utility
 * 
 * Conditional logging that only outputs in development mode.
 * Prevents debug logs from appearing in production builds.
 * SECURITY: Sanitizes error messages to prevent prompt exposure.
 */

const isDev = import.meta.env.DEV;

/**
 * Sanitize error objects to prevent exposing sensitive data (like AI prompts)
 */
function sanitizeError(error: unknown): string {
    if (error instanceof Error) {
        // Only return error name and a generic message, not full stack or details
        const errorType = error.name || 'Error';

        // Don't expose internal messages that might contain prompts
        if (error.message.includes('system_instruction') ||
            error.message.includes('Invalid value at') ||
            error.message.length > 200) {
            return `${errorType}: API request failed (details hidden for security)`;
        }

        return `${errorType}: ${error.message}`;
    }

    if (typeof error === 'string') {
        // Truncate long strings that might be prompts
        if (error.length > 200) {
            return 'Error: Request failed (details hidden for security)';
        }
        return error;
    }

    return 'An error occurred';
}

export const logger = {
    /**
     * Log debug information (only in development)
     */
    debug: (...args: unknown[]) => {
        if (isDev) {
            console.log('[DEBUG]', ...args);
        }
    },

    /**
     * Log informational messages (only in development)
     */
    info: (...args: unknown[]) => {
        if (isDev) {
            console.log('[INFO]', ...args);
        }
    },

    /**
     * Log warnings (always shown)
     */
    warn: (...args: unknown[]) => {
        console.warn('[WARN]', ...args);
    },

    /**
     * Log errors (always shown, but sanitized to not expose prompts)
     */
    error: (message: string, error?: unknown) => {
        if (error) {
            console.error('[ERROR]', message, '|', sanitizeError(error));
        } else {
            console.error('[ERROR]', message);
        }
    },

    /**
     * Log with custom emoji prefix (only in development)
     */
    emoji: (emoji: string, ...args: unknown[]) => {
        if (isDev) {
            console.log(emoji, ...args);
        }
    }
};

export default logger;

