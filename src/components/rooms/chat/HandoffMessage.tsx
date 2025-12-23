/**
 * HandoffMessage Component
 * 
 * Renders forced persona handoff transitions with visual separation.
 */

import ReactMarkdown from 'react-markdown';
import { ArrowRight } from 'lucide-react';

interface HandoffMessageProps {
    content: string;
}

export function HandoffMessage({ content }: HandoffMessageProps) {
    // Content format: "**FromName:** transition\n\n---\n\n**ToName:** opening"
    const parts = content.split('\n\n---\n\n');

    if (parts.length === 2) {
        return (
            <div className="handoff-message space-y-3">
                {/* Transition message from previous persona */}
                <div className="transition-part bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4 text-gray-400">
                    <ReactMarkdown>{parts[0]}</ReactMarkdown>
                </div>

                {/* Visual separator */}
                <div className="flex items-center gap-3 text-gray-500 text-xs my-2">
                    <div className="flex-1 border-t border-gray-700"></div>
                    <span className="flex items-center gap-1">
                        <ArrowRight className="w-3 h-3" />
                        handed off
                    </span>
                    <div className="flex-1 border-t border-gray-700"></div>
                </div>

                {/* New persona's opening message */}
                <div className="opening-part bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4 text-gray-100">
                    <ReactMarkdown>{parts[1]}</ReactMarkdown>
                </div>
            </div>
        );
    }

    // Fallback if format doesn't match
    return (
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4 text-gray-100">
            <ReactMarkdown>{content}</ReactMarkdown>
        </div>
    );
}
