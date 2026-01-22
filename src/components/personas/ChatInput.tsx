/**
 * ChatInput.tsx
 * 
 * Chat input with auto-expanding textarea and send button.
 * Includes safe area padding for Telegram Mini App.
 */

import { useState, useRef, useEffect } from 'react';

interface ChatInputProps {
    placeholder?: string;
    isDisabled?: boolean;
    onSend: (message: string) => void;
}

const SendIcon = () => (
    <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
    </svg>
);

export function ChatInput({ placeholder = 'Type a message...', isDisabled = false, onSend }: ChatInputProps) {
    const [text, setText] = useState('');
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    // Auto-resize textarea
    useEffect(() => {
        const textarea = textareaRef.current;
        if (textarea) {
            textarea.style.height = 'auto';
            textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
        }
    }, [text]);

    const handleSend = () => {
        if (!text.trim() || isDisabled) return;

        // Trigger haptic feedback
        try {
            window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('light');
        } catch (e) {
            // Haptic not available
        }

        onSend(text.trim());
        setText('');

        // Reset textarea height
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        // Send on Enter without Shift
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const canSend = text.trim().length > 0 && !isDisabled;

    return (
        <div className="chat-input">
            <div className="chat-input__container">
                <textarea
                    ref={textareaRef}
                    className="chat-input__textarea"
                    placeholder={placeholder}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={isDisabled}
                    rows={1}
                />
                <button
                    className="chat-input__send"
                    onClick={handleSend}
                    disabled={!canSend}
                    aria-label="Send message"
                >
                    <SendIcon />
                </button>
            </div>
        </div>
    );
}

export default ChatInput;
