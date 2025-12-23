/**
 * Mentions Feed Component
 * 
 * Displays posts where the current user was @mentioned.
 * Used in the Profile section under the Threads tab.
 */

import { useState, useEffect } from 'react';
import { MessageSquare, User, ArrowRight, Loader2, AtSign } from 'lucide-react';
import { MentionFeedItem, getMentionsForUser, subscribeToMentions } from '../../lib/mentionsService';
import { getUserColor } from '../../lib/stringsService';
import { formatDistanceToNow } from '../../lib/dateUtils';
import { supabase } from '../../lib/supabase';

interface MentionsFeedProps {
    onThreadClick?: (threadId: string) => void;
}

export function MentionsFeed({ onThreadClick }: MentionsFeedProps) {
    const [mentions, setMentions] = useState<MentionFeedItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState<string | null>(null);

    useEffect(() => {
        const fetchMentions = async () => {
            setLoading(true);

            // Get current user
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                setUserId(user.id);
                const data = await getMentionsForUser(20);
                setMentions(data);
            }

            setLoading(false);
        };

        fetchMentions();
    }, []);

    // Subscribe to real-time mentions
    useEffect(() => {
        if (!userId) return;

        const unsubscribe = subscribeToMentions(userId, (newMention) => {
            setMentions(prev => [newMention, ...prev]);
        });

        return () => unsubscribe();
    }, [userId]);

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
            </div>
        );
    }

    if (mentions.length === 0) {
        return (
            <div className="text-center py-12">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center">
                    <AtSign className="w-8 h-8 text-purple-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-300 mb-2">No mentions yet</h3>
                <p className="text-gray-500 text-sm max-w-sm mx-auto">
                    When someone mentions you with @ in a thread discussion, their post will appear here.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
                <AtSign className="w-5 h-5 text-purple-400" />
                <h3 className="text-lg font-medium text-white">Posts mentioning you</h3>
                <span className="px-2 py-0.5 text-xs rounded-full bg-purple-500/20 text-purple-400">
                    {mentions.length}
                </span>
            </div>

            {mentions.map((mention) => (
                <div
                    key={mention.mention_id}
                    className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-xl p-5 border border-gray-800/50 hover:border-purple-500/30 transition-all cursor-pointer group"
                    onClick={() => mention.thread_room_id && onThreadClick?.(mention.thread_room_id)}
                >
                    {/* Thread Title */}
                    {mention.thread_title && (
                        <div className="flex items-center gap-2 mb-3">
                            <MessageSquare className="w-4 h-4 text-cyan-400" />
                            <span className="text-sm text-cyan-400 font-medium">{mention.thread_title}</span>
                        </div>
                    )}

                    {/* Author Info */}
                    <div className="flex items-center gap-3 mb-3">
                        <div
                            className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: getUserColor(mention.mentioned_by_user_id) }}
                        >
                            {mention.mentioned_by_avatar ? (
                                <img
                                    src={mention.mentioned_by_avatar}
                                    alt={mention.mentioned_by_name}
                                    className="w-10 h-10 rounded-full object-cover"
                                />
                            ) : (
                                <User className="w-5 h-5 text-white" />
                            )}
                        </div>
                        <div>
                            <span className="font-medium text-white">{mention.mentioned_by_name}</span>
                            <span className="text-gray-500 mx-2">mentioned you</span>
                            <span className="text-sm text-gray-500">{formatDistanceToNow(mention.created_at)}</span>
                        </div>
                    </div>

                    {/* Comment Content */}
                    {mention.comment_content && (
                        <p className="text-gray-300 line-clamp-3 mb-3">
                            {mention.comment_content}
                        </p>
                    )}

                    {/* View Thread Link */}
                    <div className="flex items-center gap-1 text-sm text-cyan-400 group-hover:text-cyan-300 transition-colors">
                        <span>View in thread</span>
                        <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
                    </div>
                </div>
            ))}
        </div>
    );
}
