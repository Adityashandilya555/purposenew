import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { WallPostEditor } from './WallPostEditor';
import { WallPost } from './WallPost';
import { useWallPosts, WallPost as WallPostType } from '../../hooks/useWallPosts';
import { supabase } from '../../lib/supabase';

interface FeedProps {
    userId: string;
    userInitials: string;
}

export function Feed({ userId, userInitials }: FeedProps) {
    const [posts, setPosts] = useState<WallPostType[]>([]);
    const [loading, setLoading] = useState(true);
    const { fetchPosts } = useWallPosts();

    // Load posts
    const loadPosts = async () => {
        setLoading(true);
        // Pass userId to filter posts by this user and check likes
        const fetchedPosts = await fetchPosts(userId, 50, userId);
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
            .channel('wall_posts_changes')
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
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [userId]);

    const handlePostCreated = () => {
        loadPosts();
    };

    const handlePostDeleted = () => {
        loadPosts();
    };

    return (
        <div className="space-y-4">
            {/* Post Editor */}
            <WallPostEditor
                userId={userId}
                userInitials={userInitials}
                onPostCreated={handlePostCreated}
            />

            {/* Posts */}
            {loading && posts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-cyan-400 mb-3" />
                    <p className="text-gray-400">Loading posts...</p>
                </div>
            ) : posts.length === 0 ? (
                <div className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-xl p-12 border border-gray-800/50 text-center">
                    <div className="max-w-md mx-auto">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center">
                            <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                        </div>
                        <h3 className="text-xl font-bold text-gray-100 mb-2">No posts yet</h3>
                        <p className="text-gray-400">
                            Share your first post with your connections! Click the editor above to get started.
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
