/**
 * Anonymous String Card Component
 * 
 * Displays a string from another user (anonymous) with:
 * - Hidden author identity
 * - Connection angle as the main hook
 * - Tags for matching
 * - Thread link if available
 */

import { Hash, Users, MessageSquare } from 'lucide-react';
import { StringData, getUserColor } from '../../lib/stringsService';

interface AnonymousStringCardProps {
    string: StringData;
}

export function AnonymousStringCard({ string }: AnonymousStringCardProps) {
    // Anonymous color - use string ID for consistency
    const cardColor = getUserColor(string.id);
    const hasThread = !!string.thread_room_id;

    return (
        <div className="bg-gradient-to-br from-gray-800/40 to-gray-900/40 backdrop-blur rounded-xl p-5 border border-cyan-500/20 hover:border-cyan-500/40 transition-all">
            <div className="flex items-start gap-3">
                {/* Anonymous icon */}
                <div
                    className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 opacity-80"
                    style={{ backgroundColor: cardColor }}
                >
                    <Users className="w-5 h-5 text-white" />
                </div>

                <div className="flex-1 min-w-0">
                    {/* Anonymous label with thread indicator */}
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-gray-500 text-sm italic">Anonymous</span>
                        {hasThread && (
                            <span className="inline-flex items-center gap-1 text-xs text-cyan-400">
                                <MessageSquare className="w-3 h-3" />
                                In thread
                            </span>
                        )}
                    </div>

                    {/* Title/Connection Angle */}
                    <h3 className="text-base font-medium text-gray-100 mb-2">
                        "{string.title}"
                    </h3>

                    {/* Content preview */}
                    <p className="text-gray-400 text-sm mb-3 line-clamp-2">
                        {string.content}
                    </p>

                    {/* Hashtags */}
                    {string.hashtags && string.hashtags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {string.hashtags.slice(0, 4).map((tag: string) => (
                                <span
                                    key={tag}
                                    className="inline-flex items-center px-2 py-0.5 text-xs rounded-full bg-gray-700/50 text-gray-400"
                                >
                                    <Hash className="w-2.5 h-2.5 mr-0.5" />
                                    {tag.replace('#', '')}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
