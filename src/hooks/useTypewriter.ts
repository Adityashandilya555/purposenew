import { useState, useEffect, useRef } from 'react';

/**
 * Hook to simulate typewriter effect for text
 * @param text The full text to display
 * @param speed Speed in ms per character (default: 15ms)
 * @param enabled Whether the effect is enabled (default: true)
 */
export function useTypewriter(text: string, speed: number = 15, enabled: boolean = true) {
    const [displayedText, setDisplayedText] = useState('');
    const indexRef = useRef(0);
    const hapticCounterRef = useRef(0);

    useEffect(() => {
        if (!enabled) {
            setDisplayedText(text);
            return;
        }

        // Reset if text changes significantly (new message)
        // If text is just appending (streaming), we continue from current index
        if (!text.startsWith(displayedText) && displayedText !== '') {
            setDisplayedText('');
            indexRef.current = 0;
            hapticCounterRef.current = 0;
        }

        const intervalId = setInterval(() => {
            if (indexRef.current < text.length) {
                // Add next character
                const nextChar = text.charAt(indexRef.current);
                setDisplayedText((prev) => prev + nextChar);
                indexRef.current += 1;
                hapticCounterRef.current += 1;

                // Trigger Haptic Feedback every 5 characters for subtler effect
                // Use selectionChanged for a softer vibration
                if (hapticCounterRef.current % 5 === 0) {
                    try {
                        if (window.Telegram?.WebApp?.HapticFeedback) {
                            window.Telegram.WebApp.HapticFeedback.selectionChanged();
                        }
                    } catch (e) {
                        // Haptic not available
                    }
                }
            } else {
                clearInterval(intervalId);
            }
        }, speed);

        return () => clearInterval(intervalId);
    }, [text, speed, enabled, displayedText]);

    return displayedText;
}

