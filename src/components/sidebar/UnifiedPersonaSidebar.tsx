/**
 * UnifiedPersonaSidebar Component
 * 
 * Shows the unified persona sidebar for the new architecture:
 * - Active persona indicator at top
 * - Unlocked personas (tappable to switch)
 * - Locked personas (grayed out, not tappable)
 */

import React from 'react';
import { Lock, TrendingUp, Loader2 } from 'lucide-react';
import { PERSONA_METADATA } from '../../lib/personaConfigs';

// All persona IDs (excluding kai who is always the default)
const ALL_PERSONA_IDS = ['priya', 'marcus', 'aisha', 'javi', 'nadia', 'sage', 'zain', 'luna', 'dev'];

interface UnifiedPersonaSidebarProps {
    activePersonaId: string;
    unlockedPersonas: string[];
    isLoading: boolean;
    onSwitchPersona: (personaId: string) => void;
}

export function UnifiedPersonaSidebar({
    activePersonaId,
    unlockedPersonas,
    isLoading,
    onSwitchPersona
}: UnifiedPersonaSidebarProps) {
    // Kai is always first and always active
    const kaiMetadata = PERSONA_METADATA['kai'];
    const isKaiActive = activePersonaId === 'kai';

    // Split personas into unlocked and locked
    const unlockedList = ALL_PERSONA_IDS.filter(id => unlockedPersonas.includes(id));
    const lockedList = ALL_PERSONA_IDS.filter(id => !unlockedPersonas.includes(id));

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full overflow-hidden pt-6">
            {/* Section Header - Fixed */}
            <div className="flex items-center gap-2 pb-4 flex-shrink-0">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                <span className="text-cyan-400 text-sm uppercase tracking-wider">The Collective</span>
            </div>

            {/* Scrollable Persona List */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1" style={{ overscrollBehavior: 'contain' }}>


                {/* Active Persona - KAI (Default) */}
                <div
                    className={`relative w-full text-left p-3 rounded-lg transition-all backdrop-blur-sm border shadow-sm cursor-pointer ${isKaiActive
                        ? 'bg-cyan-400/10 border-cyan-400/50'
                        : 'border-transparent hover:border-cyan-400/30 hover:bg-white/5'
                        }`}
                    onClick={() => onSwitchPersona('kai')}
                >
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg overflow-hidden shadow-lg">
                            {kaiMetadata?.avatar ? (
                                <img
                                    src={kaiMetadata.avatar}
                                    alt="Kai"
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <div className="w-full h-full bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-white text-lg">
                                    {kaiMetadata?.icon || '🧭'}
                                </div>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="text-gray-100 font-medium truncate">Kai</span>
                                {isKaiActive && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-400/20 text-cyan-400 uppercase tracking-wider">
                                        Active
                                    </span>
                                )}
                            </div>
                            <div className="text-gray-500 text-xs truncate">The Gatekeeper</div>
                        </div>
                    </div>
                </div>

                {/* Unlocked Personas Section */}
                {unlockedList.length > 0 && (
                    <>
                        <div className="text-gray-500 text-xs uppercase tracking-wider pt-2">
                            Unlocked Personas
                        </div>
                        <div className="space-y-2">
                            {unlockedList.map(personaId => {
                                const metadata = PERSONA_METADATA[personaId];
                                if (!metadata) return null;

                                const isActive = activePersonaId === personaId;

                                return (
                                    <div
                                        key={personaId}
                                        className={`relative w-full text-left p-3 rounded-lg transition-all backdrop-blur-sm border shadow-sm cursor-pointer group ${isActive
                                            ? `bg-gradient-to-r ${metadata.color}/10 border-white/20`
                                            : 'border-transparent hover:border-white/20 hover:bg-white/5'
                                            }`}
                                        onClick={() => onSwitchPersona(personaId)}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-lg overflow-hidden shadow-lg transition-transform group-hover:scale-105 bg-gradient-to-br ${metadata.color}`}>
                                                {metadata.avatar ? (
                                                    <img
                                                        src={metadata.avatar}
                                                        alt={metadata.name}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-white text-lg">
                                                        {metadata.icon}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-gray-100 font-medium truncate">{metadata.name}</span>
                                                    {isActive && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white uppercase tracking-wider">
                                                            Active
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-gray-500 text-xs truncate">{metadata.description}</div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}

                {/* Locked Personas Section */}
                {lockedList.length > 0 && (
                    <>
                        <div className="text-gray-500 text-xs uppercase tracking-wider pt-2 flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>Other Personas</span>
                        </div>
                        <div className="space-y-2 opacity-50">
                            {lockedList.map(personaId => {
                                const metadata = PERSONA_METADATA[personaId];
                                if (!metadata) return null;

                                return (
                                    <div
                                        key={personaId}
                                        className="relative w-full text-left p-3 rounded-lg backdrop-blur-sm border border-transparent cursor-not-allowed"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-lg overflow-hidden shadow-lg bg-gray-700/50 grayscale">
                                                {metadata.avatar ? (
                                                    <img
                                                        src={metadata.avatar}
                                                        alt={metadata.name}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-gray-400 text-lg">
                                                        {metadata.icon}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-gray-500 font-medium truncate">{metadata.name}</span>
                                                    <Lock className="w-3 h-3 text-gray-600" />
                                                </div>
                                                <div className="text-gray-600 text-xs truncate">{metadata.description}</div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
