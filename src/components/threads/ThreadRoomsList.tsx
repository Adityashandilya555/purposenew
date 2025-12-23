/**
 * Thread Rooms List Component
 * 
 * Displays a list of thread rooms.
 * - If parentRoomId is provided, filters by that room (legacy mode)
 * - If parentRoomId is not provided, shows ALL threads (unified mode)
 */

import { useEffect, useState } from 'react';
import { Hash, MessageSquare, ChevronRight, Loader2, Eye, Users, BarChart3, Sparkles } from 'lucide-react';
import { getThreadRooms, getAllThreadRooms, subscribeToThreadRooms, ThreadRoom, getThreadStrings } from '../../lib/threadService';
import { getUserColor, getAnonymousName, StringData } from '../../lib/stringsService';
import { getThreadAccentBar, getHashtagColor, getVibrantHashtagStyles, getThreadCardStyles, getThreadColorSchemeFromHashtags } from '../../lib/threadColors';
import { User } from 'lucide-react';

interface ThreadRoomsListProps {
    parentRoomId?: string; // Optional - if not provided, loads ALL threads
    onSelectThread: (threadId: string) => void;
}

export function ThreadRoomsList({ parentRoomId, onSelectThread }: ThreadRoomsListProps) {
    const [threads, setThreads] = useState<ThreadRoom[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [expandedStrings, setExpandedStrings] = useState<string | null>(null);
    const [stringsData, setStringsData] = useState<Record<string, StringData[]>>({});
    const [loadingStrings, setLoadingStrings] = useState<string | null>(null);

    useEffect(() => {
        async function loadThreads() {
            try {
                setIsLoading(true);
                setError(null);
                // Use getAllThreadRooms when no parentRoomId (unified mode)
                const data = parentRoomId
                    ? await getThreadRooms(parentRoomId)
                    : await getAllThreadRooms();
                setThreads(data);
            } catch (err: any) {
                console.error('Error loading thread rooms:', err);
                setError(err.message || 'Failed to load threads');
            } finally {
                setIsLoading(false);
            }
        }

        loadThreads();

        // Subscribe to real-time updates only if parentRoomId is provided
        let unsubscribe: (() => void) | undefined;
        if (parentRoomId) {
            unsubscribe = subscribeToThreadRooms(
                parentRoomId,
                (newThread) => {
                    setThreads(prev => [newThread, ...prev]);
                },
                (updatedThread) => {
                    setThreads(prev =>
                        prev.map(t => t.id === updatedThread.id ? updatedThread : t)
                    );
                }
            );
        }

        return () => {
            if (unsubscribe) unsubscribe();
        };
    }, [parentRoomId]);

    const handleShowStrings = async (e: React.MouseEvent, threadId: string) => {
        e.stopPropagation();

        if (expandedStrings === threadId) {
            setExpandedStrings(null);
            return;
        }

        // Load strings if not cached
        if (!stringsData[threadId]) {
            setLoadingStrings(threadId);
            try {
                const strings = await getThreadStrings(threadId);
                setStringsData(prev => ({ ...prev, [threadId]: strings }));
            } catch (error) {
                console.error('Error loading strings:', error);
            } finally {
                setLoadingStrings(null);
            }
        }

        setExpandedStrings(threadId);
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-8 text-zinc-500">
                <Loader2 className="w-6 h-6 animate-spin mr-2" />
                <span>Loading threads...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-8 text-red-400">
                <p>{error}</p>
            </div>
        );
    }

    if (!threads || threads.length === 0) {
        return (
            <div className="text-center py-8 text-zinc-500">
                <MessageSquare className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>No threads yet</p>
                <p className="text-sm">Threads will be auto-created from similar strings</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {threads.map((thread) => {
                const cardStyles = getThreadCardStyles(thread.primary_hashtags);
                const scheme = getThreadColorSchemeFromHashtags(thread.primary_hashtags);

                return (
                    <div
                        key={thread.id}
                        className="bg-gradient-to-br from-zinc-900/80 via-zinc-900/60 to-zinc-950/80 backdrop-blur rounded-xl border border-zinc-800/50 hover:border-zinc-600/50 transition-all duration-300 overflow-hidden hover:shadow-lg"
                        style={{
                            ...cardStyles,
                            boxShadow: `0 0 20px ${scheme.primary}08`,
                        }}
                    >
                        {/* Color Accent Bar - shows thread's color identity based on hashtags */}
                        {thread.primary_hashtags && thread.primary_hashtags.length > 0 && (
                            <div
                                className="h-1.5 rounded-t-xl"
                                style={{
                                    background: getThreadAccentBar(thread.primary_hashtags),
                                    boxShadow: `0 2px 8px ${scheme.primary}40`,
                                }}
                            />
                        )}
                        {/* Main Thread Card */}
                        <div className="p-4">
                            <div className="flex items-start justify-between mb-3">
                                <div className="flex-1">
                                    <h3 className="font-semibold text-lg text-white mb-1 line-clamp-2">
                                        {thread.title}
                                    </h3>
                                    <div className="flex items-center gap-3 text-sm text-zinc-400">
                                        <span className="flex items-center gap-1">
                                            <Users className="w-3.5 h-3.5" />
                                            {thread.string_count} strings
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Hashtags - each with vibrant glow effect */}
                            <div className="flex flex-wrap gap-1.5 mb-4">
                                {thread.primary_hashtags.slice(0, 4).map((tag) => {
                                    const vibrantStyles = getVibrantHashtagStyles(tag, 'low');
                                    return (
                                        <span
                                            key={tag}
                                            className="inline-flex items-center px-2.5 py-1 text-xs rounded-full font-medium transition-all hover:scale-105"
                                            style={vibrantStyles}
                                        >
                                            <Hash className="w-3 h-3 mr-0.5" />
                                            {tag}
                                        </span>
                                    );
                                })}
                            </div>

                            {/* Action Buttons */}
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={(e) => handleShowStrings(e, thread.id)}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg transition-colors ${expandedStrings === thread.id
                                        ? 'bg-cyan-500/20 text-cyan-400'
                                        : 'bg-zinc-800/50 text-zinc-400 hover:bg-zinc-700/50 hover:text-zinc-300'
                                        }`}
                                >
                                    <Eye className="w-4 h-4" />
                                    <span>Strings</span>
                                </button>
                                <button
                                    onClick={() => onSelectThread(thread.id)}
                                    className="flex items-center gap-1.5 px-4 py-1.5 text-sm rounded-lg text-white hover:opacity-90 transition-all shadow-lg"
                                    style={{
                                        background: `linear-gradient(135deg, ${scheme.primary}, ${scheme.secondary})`,
                                        boxShadow: `0 4px 12px ${scheme.primary}40`,
                                    }}
                                >
                                    <Sparkles className="w-4 h-4" />
                                    <span>Join</span>
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Expanded Strings Section */}
                        {expandedStrings === thread.id && (
                            <div className="border-t border-zinc-800 bg-zinc-950/50 p-4">
                                {loadingStrings === thread.id ? (
                                    <div className="flex items-center justify-center py-4 text-zinc-500">
                                        <Loader2 className="w-5 h-5 animate-spin mr-2" />
                                        <span>Loading strings...</span>
                                    </div>
                                ) : stringsData[thread.id]?.length === 0 ? (
                                    <p className="text-center text-zinc-500 py-4">No strings found</p>
                                ) : (
                                    <div className="space-y-2 max-h-64 overflow-y-auto">
                                        {stringsData[thread.id]?.map((str: StringData) => {
                                            const userColor = getUserColor(str.user_id);
                                            const authorName = getAnonymousName(str.user_id);

                                            return (
                                                <div
                                                    key={str.id}
                                                    className="p-3 bg-zinc-900/50 rounded-lg border border-zinc-800/50"
                                                >
                                                    <div className="flex items-center gap-2 mb-1.5">
                                                        <div
                                                            className="w-6 h-6 rounded-full flex items-center justify-center"
                                                            style={{ backgroundColor: userColor }}
                                                        >
                                                            <User className="w-3 h-3 text-white" />
                                                        </div>
                                                        <span className="text-gray-400 text-xs">{authorName}</span>
                                                    </div>
                                                    <h4 className="text-white text-sm font-medium mb-0.5">"{str.title}"</h4>
                                                    <p className="text-gray-500 text-xs line-clamp-2">{str.content}</p>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

