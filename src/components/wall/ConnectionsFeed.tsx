import { useState, useEffect } from 'react';
import { Loader2, Users } from 'lucide-react';
import { WallPost } from './WallPost';
import { useWallPosts, WallPost as WallPostType } from '../../hooks/useWallPosts';
import { supabase } from '../../lib/supabase';

interface ConnectionsFeedProps {
    userId: string;
    userInitials: string;
}

export function ConnectionsFeed({ userId, userInitials }: ConnectionsFeedProps) {
    const [posts, setPosts] = useState<WallPostType[]>([]);
    const [loading, setLoading] = useState(true);
    const { fetchConnectionsFeed } = useWallPosts();

    // Load posts from connections
    const loadPosts = async () => {
        setLoading(true);
        const fetchedPosts = await fetchConnectionsFeed(userId, 50);
        setPosts(fetchedPosts);
        setLoading(false);
    };

    // Load on mount
    useEffect(() => {
        loadPosts();
    }, [userId]);

    // Real-time subscription for changes
    useEffect(() => {
        const channel = supabase
            .channel('connections_feed_changes')
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'wall_posts',
                },
                () => {
                    loadPosts();
                }
            )
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'connections',
                },
                () => {
                    // Refresh when connections change
                    loadPosts();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [userId]);

    const handlePostDeleted = () => {
        loadPosts();
    };

    return (
        <div className="space-y-4">
            {/* Posts */}
            {loading && posts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-cyan-400 mb-3" />
                    <p className="text-gray-400">Loading connections feed...</p>
                </div>
            ) : posts.length === 0 ? (
                <div className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-xl p-12 border border-gray-800/50 text-center">
                    <div className="max-w-md mx-auto">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center">
                            <Users className="w-8 h-8 text-white" />
                        </div>
                        <h3 className="text-xl font-bold text-gray-100 mb-2">No posts from connections</h3>
                        <p className="text-gray-400">
                            When your connections post on their wall, their posts will appear here.
                            Start connecting with people to see their updates!
                        </p>
                    </div>
                </div>
            ) : (
                <>
                    {posts.map((post) => (
                        <WallPost
                            key={post.id}
                            post={post}
                            currentUserId={userId}
                            onDeleted={handlePostDeleted}
                        />
                    ))}
                </>
            )}
        </div>
    );
}
