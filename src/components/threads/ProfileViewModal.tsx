/**
 * ProfileViewModal Component
 * 
 * Modal for viewing a user's profile within thread context.
 * Shows avatar, about section, wall posts, and connection actions.
 */

import { useState, useEffect } from 'react';
import { X, User, Loader2, UserPlus, Clock } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getUserColor } from '../../lib/stringsService';

interface ProfileViewModalProps {
    userId: string;
    userName: string;
    onClose: () => void;
    currentUserId: string | null;
    canConnect: boolean;
    connectionStatus: string;
    onConnect: () => void;
    onRemoveConnection: () => void;
}

interface WallPost {
    id: string;
    content: string;
    created_at: string;
}

interface ProfileData {
    full_name: string;
    avatar_url: string | null;
    about: string | null;
    title: string | null;
    location: string | null;
}

export function ProfileViewModal({
    userId,
    userName,
    onClose,
    currentUserId,
    canConnect,
    connectionStatus,
    onConnect,
    onRemoveConnection
}: ProfileViewModalProps) {
    const [profile, setProfile] = useState<ProfileData | null>(null);
    const [wallPosts, setWallPosts] = useState<WallPost[]>([]);
    const [loading, setLoading] = useState(true);
    const isSelf = userId === currentUserId;

    useEffect(() => {
        const fetchProfileData = async () => {
            setLoading(true);
            try {
                // Fetch profile
                const { data: profileData } = await supabase
                    .from('profiles')
                    .select('full_name, avatar_url, about, title, location')
                    .eq('id', userId)
                    .single();

                if (profileData) {
                    setProfile(profileData);
                }

                // Fetch wall posts
                const { data: posts } = await supabase
                    .from('wall_posts')
                    .select('id, content, created_at')
                    .eq('user_id', userId)
                    .order('created_at', { ascending: false })
                    .limit(10);

                setWallPosts(posts || []);
            } catch (error) {
                console.error('Error fetching profile:', error);
            }
            setLoading(false);
        };

        fetchProfileData();
    }, [userId]);

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-zinc-900 rounded-2xl border border-zinc-800 max-w-md w-full max-h-[80vh] overflow-hidden" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="relative p-6 border-b border-zinc-800">
                    <button
                        onClick={onClose}
                        className="absolute top-4 right-4 p-2 rounded-lg hover:bg-zinc-800 text-gray-400 hover:text-white transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>

                    <div className="flex items-center gap-4">
                        {/* Avatar */}
                        <div
                            className="w-20 h-20 rounded-2xl flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: getUserColor(userId) }}
                        >
                            <User className="w-10 h-10 text-white" />
                        </div>

                        <div>
                            <h2 className="text-xl font-bold text-white">{profile?.full_name || userName}</h2>
                            {profile?.title && <p className="text-sm text-gray-400">{profile.title}</p>}
                            {profile?.location && (
                                <p className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                                    📍 {profile.location}
                                </p>
                            )}
                            {isSelf && (
                                <span className="inline-block mt-2 px-2 py-0.5 text-xs rounded-full bg-purple-500/20 text-purple-400 border border-purple-500/30">
                                    You
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Connection button for non-self */}
                    {!isSelf && (
                        <div className="mt-4">
                            {connectionStatus === 'accepted' ? (
                                <button
                                    onClick={onRemoveConnection}
                                    className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-zinc-700 text-gray-300 hover:bg-red-500/20 hover:text-red-400 border border-zinc-600 transition-all"
                                >
                                    <UserPlus className="w-4 h-4" />
                                    <span>Connected · Remove</span>
                                </button>
                            ) : connectionStatus === 'pending' ? (
                                <button disabled className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-zinc-700 text-gray-500 border border-zinc-600 cursor-not-allowed">
                                    <Clock className="w-4 h-4" />
                                    <span>Pending</span>
                                </button>
                            ) : canConnect ? (
                                <button onClick={onConnect} className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-white hover:bg-cyan-400 transition-colors">
                                    <UserPlus className="w-4 h-4" />
                                    <span>Connect</span>
                                </button>
                            ) : (
                                <button disabled className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-zinc-800 text-gray-500 border border-zinc-700 cursor-not-allowed">
                                    <UserPlus className="w-4 h-4" />
                                    <span>Contribute a string to connect</span>
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto max-h-[50vh] space-y-6">
                    {loading ? (
                        <div className="flex items-center justify-center py-8">
                            <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
                        </div>
                    ) : (
                        <>
                            {/* About Section */}
                            {profile?.about && (
                                <div>
                                    <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-2">About</h3>
                                    <p className="text-gray-300 text-sm leading-relaxed">{profile.about}</p>
                                </div>
                            )}

                            {/* Wall Posts */}
                            <div>
                                <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Wall Posts ({wallPosts.length})</h3>
                                {wallPosts.length === 0 ? (
                                    <p className="text-gray-500 text-sm">No posts yet</p>
                                ) : (
                                    <div className="space-y-3">
                                        {wallPosts.slice(0, 5).map(post => (
                                            <div key={post.id} className="p-3 bg-zinc-800/50 rounded-lg border border-zinc-700/50">
                                                <p className="text-gray-300 text-sm">{post.content}</p>
                                                <p className="text-xs text-gray-500 mt-2">
                                                    {new Date(post.created_at).toLocaleDateString()}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
