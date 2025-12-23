/**
 * StringMomentIndicator Component
 * 
 * Subtle button to create a string from a detected moment.
 * Shows when AI detects a potential shareable insight.
 */

import { Sparkles } from 'lucide-react';
import { StringMoment } from '../../../types/multiVoice';

interface StringMomentIndicatorProps {
    stringMoment: StringMoment;
    onCreateString: () => void;
}

export function StringMomentIndicator({ stringMoment, onCreateString }: StringMomentIndicatorProps) {
    if (!stringMoment.detected) return null;

    return (
        <div className="mt-3 flex justify-start">
            <button
                onClick={onCreateString}
                className="group flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-purple-500/10 to-cyan-500/10 border border-purple-500/20 hover:border-cyan-400/40 transition-all duration-200 hover:scale-105"
                title="Create a String from this moment"
            >
                <Sparkles className="w-4 h-4 text-purple-400 group-hover:text-cyan-400 transition-colors" />
                <span className="text-xs text-gray-300 group-hover:text-white transition-colors">
                    Capture this moment ✨
                </span>
            </button>
        </div>
    );
}
