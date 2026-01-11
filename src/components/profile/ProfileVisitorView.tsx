import { useState, useEffect } from 'react';
import { logger } from '../../lib/logger';
import { MapPin, Users, ArrowLeft, UserPlus, Clock, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getConnectionCount, sendConnectionRequest, removeConnection, getConnectionStatus } from '../../lib/connectionService';
import { toast } from 'sonner';

interface ProfileVisitorViewProps {
    userId: string;
    onBack: () => void;
    currentUserId: string | null;
}

interface ProfileData {
    id: string;
    full_name: string;
    avatar_url: string | null;
    cover_url: string | null;
    about: string | null;
    title: string | null;
    bio: string | null;
    location: string | null;
    education: string | null;
    tags: string[] | null;
}

interface WallPost {
    id: string;
    content: string;
    created_at: string;
    images: string[] | null;
}

// Tag colors matching ProfileHeader
const TAG_COLORS = [
    'bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-300 border border-cyan-500/30',
    'bg-gradient-to-r from-purple-500/20 to-pink-500/20 text-purple-300 border border-purple-500/30',
    'bg-gradient-to-r from-emerald-500/20 to-teal-500/20 text-emerald-300 border border-emerald-500/30'
];

export function ProfileVisitorView({ userId, onBack, currentUserId }: ProfileVisitorViewProps) {
    const [profile, setProfile] = useState<ProfileData | null>(null);
    const [wallPosts, setWallPosts] = useState<WallPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [connectionCount, setConnectionCount] = useState(0);
    const [connectionStatus, setConnectionStatus] = useState<string>('none');
    const [connecting, setConnecting] = useState(false);

    const isSelf = userId === currentUserId;

    useEffect(() => {
        const fetchProfileData = async () => {
            setLoading(true);
            logger.debug('ProfileVisitorView: Fetching profile for userId:', userId);

            try {
                // Fetch profile - use select('*') to get all available columns
                const { data: profileData, error: profileError } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', userId)
                    .maybeSingle();

                logger.debug('ProfileVisitorView: Profile fetch result:', { profileData, profileError });

                if (profileError) {
                    console.error('Profile fetch error:', profileError);
                    // If RLS blocks access, the error code will indicate it
                    if (profileError.code === 'PGRST301' || profileError.code === '42501') {
                        console.error('RLS is blocking access to this profile. Please run the SQL policy.');
                    }
                }

                if (profileData) {
                    // Map the data to our interface, using safe defaults
                    setProfile({
                        id: profileData.id,
                        full_name: profileData.full_name || 'User',
                        avatar_url: profileData.avatar_url || null,
                        cover_url: profileData.cover_url || null,
                        about: profileData.about || null,
                        title: profileData.title || null,
                        bio: profileData.bio || null,
                        location: profileData.location || null,
                        education: profileData.education || null,
                        tags: profileData.tags || null,
                    });
                } else {
                    console.warn('ProfileVisitorView: No profile found for userId:', userId);
                }

                // Fetch wall posts - these might not exist for all users
                const { data: posts, error: postsError } = await supabase
                    .from('wall_posts')
                    .select('id, content, created_at, images')
                    .eq('user_id', userId)
                    .order('created_at', { ascending: false })
                    .limit(20);

                if (postsError) {
                    logger.debug('Wall posts fetch (may not exist):', postsError);
                }
                setWallPosts(posts || []);

                // Fetch connection count
                const count = await getConnectionCount(userId);
                setConnectionCount(count);

                // Fetch connection status with current user
                if (currentUserId && currentUserId !== userId) {
                    const status = await getConnectionStatus(userId);
                    logger.debug('Connection status:', status);
                    setConnectionStatus(status.status);
                }
            } catch (error) {
                console.error('Error fetching profile:', error);
            }
            setLoading(false);
        };

        if (userId) {
            fetchProfileData();
        }
    }, [userId, currentUserId]);

    const handleConnect = async () => {
        setConnecting(true);
        const result = await sendConnectionRequest(userId);
        if (result.success) {
            toast.success(`Connection request sent to ${profile?.full_name}!`);
            setConnectionStatus('pending');
        } else {
            toast.error(result.error || 'Failed to send connection request');
        }
        setConnecting(false);
    };

    const handleRemoveConnection = async () => {
        setConnecting(true);
        const result = await removeConnection(userId);
        if (result.success) {
            toast.success(`Removed connection with ${profile?.full_name}`);
            setConnectionStatus('none');
            setConnectionCount(prev => Math.max(0, prev - 1));
        } else {
            toast.error(result.error || 'Failed to remove connection');
        }
        setConnecting(false);
    };

    const getUserInitials = (name: string) => {
        return name
            ?.split(' ')
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2) || 'U';
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="max-w-4xl mx-auto p-8 text-center">
                <h2 className="text-xl text-gray-400">Profile not found</h2>
                <button onClick={onBack} className="mt-4 text-cyan-400 hover:text-cyan-300">← Back</button>
            </div>
        );
    }

    const displayName = profile.full_name || 'User';
    const displayInitials = getUserInitials(displayName);
    const tags = profile.tags?.slice(0, 3) || [];

    return (
        <div className="max-w-4xl mx-auto p-4 md:p-8">
            {/* Back Button */}
            <button
                onClick={onBack}
                className="flex items-center gap-2 text-gray-400 hover:text-white mb-6 transition-colors"
            >
                <ArrowLeft className="w-5 h-5" />
                <span>Back</span>
            </button>

            {/* Profile Header Card - Matching existing design */}
            <div className="bg-gradient-to-br from-zinc-900 via-zinc-900 to-zinc-800 rounded-3xl overflow-hidden shadow-2xl border border-zinc-800/50">
                {/* Cover Photo */}
                <div className="relative h-40 md:h-56 overflow-hidden">
                    {profile.cover_url ? (
                        <img
                            src={profile.cover_url}
                            alt="Cover"
                            className="w-full h-full object-cover opacity-40"
                        />
                    ) : (
                        <div className="w-full h-full bg-gradient-to-br from-zinc-800 via-zinc-700 to-zinc-800" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-zinc-900/20 to-zinc-900"></div>
                </div>

                {/* Profile Info */}
                <div className="px-6 pb-8">
                    <div className="relative -mt-16 md:-mt-20">
                        {/* Profile Picture with Glow */}
                        <div className="relative w-28 h-28 md:w-36 md:h-36 mb-5">
                            {/* GLOW EFFECT */}
                            <div className="absolute inset-0 bg-cyan-400/20 rounded-full blur-xl"></div>

                            {/* Profile Picture Container */}
                            <div className="relative w-full h-full rounded-full border-4 border-zinc-900 bg-zinc-800 overflow-hidden shadow-xl ring-2 ring-cyan-400/30">
                                {profile.avatar_url ? (
                                    <img
                                        src={profile.avatar_url}
                                        alt="Profile"
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="w-full h-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
                                        <span className="text-white text-4xl md:text-5xl font-bold">
                                            {displayInitials}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* User Info */}
                        <div>
                            {/* NAME */}
                            <h1 className="text-white text-4xl md:text-5xl font-bold tracking-tight">
                                {displayName.toLowerCase()}
                            </h1>

                            {/* Bio/Subtitle */}
                            <p className="text-gray-300 mt-2 text-lg">
                                {profile.title || profile.bio || ''}
                            </p>

                            {/* DESCRIPTIVE TAGS */}
                            {tags.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2 mt-4">
                                    {tags.map((tag: string, index: number) => (
                                        <span
                                            key={index}
                                            className={`px-4 py-1.5 rounded-full text-sm font-medium ${TAG_COLORS[index % TAG_COLORS.length]}`}
                                        >
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                            )}

                            {/* Location and Connections */}
                            <div className="flex items-center gap-5 mt-5">
                                {profile.location && (
                                    <div className="flex items-center gap-1.5 text-cyan-400">
                                        <MapPin className="w-4 h-4" />
                                        <span>{profile.location}</span>
                                    </div>
                                )}
                                <div className="flex items-center gap-1.5 text-cyan-400">
                                    <Users className="w-4 h-4" />
                                    <span>{connectionCount} connections</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Action Buttons - For visitors */}
            {!isSelf && (
                <div className="flex flex-wrap gap-3 mt-6">
                    {connectionStatus === 'accepted' ? (
                        <button
                            onClick={handleRemoveConnection}
                            disabled={connecting}
                            className="px-9 py-3 bg-zinc-700 text-gray-300 font-medium rounded-full hover:bg-red-500/20 hover:text-red-400 transition-all shadow-lg border border-zinc-600 flex items-center gap-2"
                        >
                            {connecting ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <>
                                    <UserPlus className="w-4 h-4" />
                                    <span>Connected · Remove</span>
                                </>
                            )}
                        </button>
                    ) : connectionStatus === 'pending' ? (
                        <button
                            disabled
                            className="px-9 py-3 bg-zinc-700 text-gray-500 font-medium rounded-full border border-zinc-600 flex items-center gap-2 cursor-not-allowed"
                        >
                            <Clock className="w-4 h-4" />
                            <span>Pending</span>
                        </button>
                    ) : (
                        <button
                            onClick={handleConnect}
                            disabled={connecting}
                            className="px-9 py-3 bg-gradient-to-r from-cyan-400 to-cyan-500 text-black font-medium rounded-full hover:from-cyan-300 hover:to-cyan-400 transition-all shadow-lg shadow-cyan-400/25 hover:shadow-cyan-400/40 hover:scale-105 flex items-center gap-2"
                        >
                            {connecting ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <>
                                    <UserPlus className="w-4 h-4" />
                                    <span>Connect</span>
                                </>
                            )}
                        </button>
                    )}
                </div>
            )}

            {/* About Section */}
            {profile.about && (
                <div className="mt-6 bg-gradient-to-br from-zinc-900 to-zinc-900/80 rounded-2xl p-6 border border-zinc-800/50 shadow-xl">
                    <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">About</h3>
                    <p className="text-gray-300 leading-relaxed">{profile.about}</p>
                </div>
            )}

            {/* Wall Posts Section */}
            <div className="mt-6">
                <h3 className="text-lg font-semibold text-white mb-4">Wall Posts ({wallPosts.length})</h3>
                {wallPosts.length === 0 ? (
                    <div className="bg-zinc-900/50 rounded-xl p-8 text-center text-gray-500">
                        <p>No posts yet</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {wallPosts.map(post => (
                            <div key={post.id} className="bg-gradient-to-br from-zinc-900 to-zinc-900/80 rounded-xl p-5 border border-zinc-800/50 shadow-lg">
                                <p className="text-gray-300">{post.content}</p>
                                {/* Display images if present */}
                                {post.images && post.images.length > 0 && (
                                    <div className={`mt-4 grid gap-2 ${post.images.length === 1 ? 'grid-cols-1' : post.images.length === 2 ? 'grid-cols-2' : 'grid-cols-2'}`}>
                                        {post.images.map((url, idx) => (
                                            <img
                                                key={idx}
                                                src={url}
                                                alt={`Post image ${idx + 1}`}
                                                className="rounded-lg w-full object-cover max-h-80 hover:opacity-90 transition-opacity cursor-pointer"
                                                onClick={() => window.open(url, '_blank')}
                                            />
                                        ))}
                                    </div>
                                )}
                                <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                                    <span>{new Date(post.created_at).toLocaleDateString()}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Bottom spacer for fixed nav */}
            <div className="h-24"></div>
        </div>
    );
}
