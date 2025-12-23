/**
 * InterjectionBubble Component
 * 
 * Renders a persona interjection with avatar and "Continue with X" button.
 * Used in multi-voice chat to show alternative persona perspectives.
 */

import ReactMarkdown from 'react-markdown';
import { ArrowRight } from 'lucide-react';
import { PERSONA_METADATA } from '../../../lib/personaConfigs';
import { PersonaPerspective } from '../../../types/multiVoice';

interface InterjectionBubbleProps {
    interjection: PersonaPerspective;
    onGravitate: () => void;
}

export function InterjectionBubble({ interjection, onGravitate }: InterjectionBubbleProps) {
    const persona = PERSONA_METADATA[interjection.personaId];
    const color = persona?.color || 'from-gray-500 to-gray-600';

    return (
        <div className="ml-8 pl-3 border-l-2 border-cyan-500/30">
            <div className="flex items-start gap-2">
                <div className={`w-6 h-6 rounded-full overflow-hidden flex-shrink-0 bg-gradient-to-br ${color}`}>
                    {persona?.avatar ? (
                        <img src={persona.avatar} alt={interjection.personaName} className="w-full h-full object-cover" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-white text-xs">
                            {persona?.icon || '💬'}
                        </div>
                    )}
                </div>
                <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs text-cyan-400 font-medium">{interjection.personaName}</span>
                        <span className="text-xs text-gray-500">• {interjection.relevanceReason}</span>
                    </div>
                    <div className="bg-white/3 border border-white/5 rounded-xl p-3 text-gray-300 text-sm">
                        <ReactMarkdown>{interjection.message}</ReactMarkdown>
                    </div>
                    <button
                        onClick={onGravitate}
                        className="mt-2 text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors group"
                    >
                        <span>Continue with {interjection.personaName}</span>
                        <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                </div>
            </div>
        </div>
    );
}
