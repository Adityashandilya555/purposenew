/**
 * TypewriterText Component
 * 
 * Displays text with a typewriter effect, revealing words one at a time.
 * Used for AI assistant messages to create a more natural, conversational feel.
 */

import { useState, useEffect, useMemo, useRef } from 'react';
import ReactMarkdown from 'react-markdown';

interface TypewriterTextProps {
    text: string;
    speed?: number; // milliseconds per word
    onComplete?: () => void;
    className?: string;
    skipAnimation?: boolean;
}

export function TypewriterText({
    text,
    speed = 50,
    onComplete,
    className = '',
    skipAnimation = false
}: TypewriterTextProps) {
    const [displayedWordCount, setDisplayedWordCount] = useState(0);
    const [isComplete, setIsComplete] = useState(skipAnimation);

    // Use ref to store onComplete callback to avoid re-triggering effect on parent re-renders
    const onCompleteRef = useRef(onComplete);
    onCompleteRef.current = onComplete;

    // Split text into words while preserving spacing and punctuation
    const words = useMemo(() => {
        return text.split(/(\s+)/);
    }, [text]);

    useEffect(() => {
        // If animation should be skipped, show all text immediately
        if (skipAnimation) {
            setDisplayedWordCount(words.length);
            setIsComplete(true);
            return;
        }

        // Reset when text changes
        setDisplayedWordCount(0);
        setIsComplete(false);

        const interval = setInterval(() => {
            setDisplayedWordCount((prev) => {
                const next = prev + 1;
                if (next >= words.length) {
                    clearInterval(interval);
                    setIsComplete(true);
                    onCompleteRef.current?.();
                    return words.length;
                }
                return next;
            });
        }, speed);

        return () => clearInterval(interval);
    }, [text, speed, words.length, skipAnimation]);

    // Join the displayed words
    const displayedText = words.slice(0, displayedWordCount).join('');

    return (
        <span className={className}>
            <ReactMarkdown
                components={{
                    p: (props) => <p className="mb-2 last:mb-0" {...props} />,
                    ul: (props) => <ul className="list-disc list-inside mb-2" {...props} />,
                    ol: (props) => <ol className="list-decimal list-inside mb-2" {...props} />,
                    li: (props) => <li className="mb-1" {...props} />,
                    strong: (props) => <strong className="font-bold text-cyan-400" {...props} />,
                    code: (props) => <code className="bg-black/50 px-1 py-0.5 rounded text-sm" {...props} />,
                    em: (props) => <em className="text-gray-400 italic" {...props} />,
                }}
            >
                {displayedText}
            </ReactMarkdown>
            {!isComplete && (
                <span className="inline-block w-0.5 h-4 bg-cyan-400 ml-0.5 animate-pulse" />
            )}
        </span>
    );
}

export default TypewriterText;

