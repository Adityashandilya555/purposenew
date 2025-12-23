/**
 * PersonaHopDialog Component
 * 
 * Dialog to suggest a persona switch during conversation.
 */

import { X, ArrowRight } from 'lucide-react';
import { PERSONA_METADATA } from '../../lib/personaConfigs';

interface PersonaHopSuggestion {
    personaId: string;
    personaName: string;
    reason: string;
    score: number;
    introMessage: string;
}

interface PersonaHopDialogProps {
    suggestion: PersonaHopSuggestion;
    onAccept: () => void;
    onDismiss: () => void;
}

export function PersonaHopDialog({ suggestion, onAccept, onDismiss }: PersonaHopDialogProps) {
    const metadata = PERSONA_METADATA[suggestion.personaId];
    const avatar = metadata?.avatar;
    const icon = metadata?.icon || '✨';

    return (
        <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-cyan-500/20 rounded-xl p-4 shadow-lg shadow-cyan-500/10">
            <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full overflow-hidden flex-shrink-0 bg-gradient-to-br from-cyan-500 to-purple-500">
                        {avatar ? (
                            <img src={avatar} alt={suggestion.personaName} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-2xl">
                                {icon}
                            </div>
                        )}
                    </div>
                    <div>
                        <h3 className="font-semibold text-white">{suggestion.personaName}</h3>
                        <p className="text-sm text-gray-400">wants to join the conversation</p>
                    </div>
                </div>
                <button
                    onClick={onDismiss}
                    className="p-1 rounded-lg hover:bg-white/5 transition-colors"
                >
                    <X className="w-4 h-4 text-gray-400" />
                </button>
            </div>

            <p className="text-gray-300 text-sm mb-4 leading-relaxed">
                "{suggestion.reason}"
            </p>

            <div className="flex gap-2">
                <button
                    onClick={onAccept}
                    className="flex-1 flex items-center justify-center gap-2 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 rounded-lg transition-colors"
                >
                    <span>Continue with {suggestion.personaName}</span>
                    <ArrowRight className="w-4 h-4" />
                </button>
                <button
                    onClick={onDismiss}
                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-gray-300 rounded-lg transition-colors"
                >
                    Stay
                </button>
            </div>
        </div>
    );
}
