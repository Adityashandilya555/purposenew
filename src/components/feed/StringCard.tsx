/**
 * String Card Component
 * 
 * Displays an individual string (shared insight) with:
 * - Circular user icon with user-specific color fill
 * - Title and content
 * - Anonymous author name and timestamp
 */

import { MessageCircle, Share2, Trash2, User, Hash } from 'lucide-react';
import { StringData, getUserColor, getAnonymousName } from '../../lib/stringsService';
import { formatDistanceToNow } from '../../lib/dateUtils';
import { useAuth } from '../../contexts/AuthContext';

interface StringCardProps {
    string: StringData;
    onDelete?: (id: string) => void;
}

export function StringCard({ string, onDelete }: StringCardProps) {
    const { user } = useAuth();
    const userColor = getUserColor(string.user_id);
    // Use anonymous name instead of real name for privacy
    const authorName = getAnonymousName(string.user_id);
    const isOwner = user?.id === string.user_id;

    return (
        <div className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-xl p-6 border border-gray-800/50 hover:border-gray-700/50 transition-all animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="flex items-start gap-4">
                {/* Circular User Icon with Color Fill */}
                <div
                    className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 shadow-lg"
                    style={{ backgroundColor: userColor }}
                >
                    <User className="w-7 h-7 text-white" />
                </div>

                <div className="flex-1 min-w-0">
                    {/* Author and Time */}
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h4 className="text-gray-100 font-medium">{authorName}</h4>
                            <p className="text-gray-500 text-sm">
                                {formatDistanceToNow(string.created_at)}
                            </p>
                        </div>
                        {isOwner && onDelete && (
                            <button
                                onClick={() => onDelete(string.id)}
                                className="p-2 rounded-lg hover:bg-red-500/10 text-gray-500 hover:text-red-400 transition-colors"
                                title="Delete string"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                    {/* Title */}
                    <h3 className="text-lg font-medium text-gray-100 mb-2">
                        "{string.title}"
                    </h3>

                    {/* Content */}
                    <p className="text-gray-400 mb-3 line-clamp-3">
                        {string.content}
                    </p>

                    {/* Hashtags */}
                    {string.hashtags && string.hashtags.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-4">
                            {string.hashtags.map((tag: string) => (
                                <span
                                    key={tag}
                                    className="inline-flex items-center px-2 py-1 text-xs rounded-full bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20 cursor-pointer transition-colors"
                                >
                                    <Hash className="w-3 h-3 mr-1" />
                                    {tag}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Engagement Actions (placeholders for future) */}
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                        <button className="flex items-center gap-1.5 hover:text-cyan-400 transition-colors">
                            <MessageCircle className="w-4 h-4" />
                            <span>0</span>
                        </button>
                        <button className="flex items-center gap-1.5 hover:text-cyan-400 transition-colors">
                            <Share2 className="w-4 h-4" />
                            <span>Share</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
