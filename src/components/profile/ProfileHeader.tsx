import { useState, useRef, useEffect } from 'react';
import { MapPin, Users, Camera, GraduationCap } from 'lucide-react';
import { EditProfileDialog } from './EditProfileDialog';
import { AboutMeDialog } from './AboutMeDialog';
import { ConnectionSearchDialog } from './ConnectionSearchDialog';
import { supabase } from '../../lib/supabase';
import { getConnectionCount } from '../../lib/connectionService';
import { toast } from 'sonner';

interface ProfileHeaderProps {
    user: any;
    userProfile: any;
    displayName: string;
    displayInitials: string;
    onProfileUpdate: () => void;
    onCreateRoom: () => void;
    searchQuery?: string;
}

// Tag colors mapping - gradient backgrounds matching design specs
const TAG_COLORS = [
    'bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-300 border border-cyan-500/30',
    'bg-gradient-to-r from-purple-500/20 to-pink-500/20 text-purple-300 border border-purple-500/30',
    'bg-gradient-to-r from-emerald-500/20 to-teal-500/20 text-emerald-300 border border-emerald-500/30'
];

export function ProfileHeader({
    user,
    userProfile,
    displayName,
    displayInitials,
    onProfileUpdate,
    onCreateRoom,
    searchQuery = '',
}: ProfileHeaderProps) {
    const [showEditDialog, setShowEditDialog] = useState(false);
    const [showAboutMeDialog, setShowAboutMeDialog] = useState(false);
    const [showConnectionDialog, setShowConnectionDialog] = useState(false);
    const [coverUploading, setCoverUploading] = useState(false);
    const [avatarUploading, setAvatarUploading] = useState(false);

    const coverInputRef = useRef<HTMLInputElement>(null);
    const avatarInputRef = useRef<HTMLInputElement>(null);

    // Get tags from profile (max 3)
    const tags = userProfile?.tags?.slice(0, 3) || [];

    // Get connection count from database
    const [connectionCount, setConnectionCount] = useState<number>(0);

    useEffect(() => {
        const fetchConnectionCount = async () => {
            if (user?.id) {
                const count = await getConnectionCount(user.id);
                setConnectionCount(count);
            }
        };
        fetchConnectionCount();
    }, [user?.id, showConnectionDialog]); // Refresh when dialog closes

    const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setCoverUploading(true);
        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${user.id}/cover-${Date.now()}.${fileExt}`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(fileName, file, { upsert: true });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(fileName);

            // Update profile with new cover URL
            const { error } = await supabase
                .from('profiles')
                .update({ cover_url: publicUrl, updated_at: new Date().toISOString() })
                .eq('id', user.id);

            if (error) throw error;

            toast.success('Cover photo updated!');
            onProfileUpdate();
        } catch (error: any) {
            console.error('Cover upload error:', error);
            toast.error('Failed to upload cover photo');
        } finally {
            setCoverUploading(false);
        }
    };

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setAvatarUploading(true);
        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${user.id}/avatar-${Date.now()}.${fileExt}`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(fileName, file, { upsert: true });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(fileName);

            // Update profile with new avatar URL
            const { error } = await supabase
                .from('profiles')
                .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
                .eq('id', user.id);

            if (error) throw error;

            toast.success('Profile photo updated!');
            onProfileUpdate();
        } catch (error: any) {
            console.error('Avatar upload error:', error);
            toast.error('Failed to upload profile photo');
        } finally {
            setAvatarUploading(false);
        }
    };

    return (
        <>
            {/* Profile Header Card */}
            <div className="bg-gradient-to-br from-zinc-900 via-zinc-900 to-zinc-800 rounded-3xl mx-4 md:mx-6 mt-6 overflow-hidden shadow-2xl border border-zinc-800/50">
                {/* Cover Photo with Camera Button */}
                <div className="relative h-40 md:h-56 overflow-hidden group">
                    {userProfile?.cover_url ? (
                        <img
                            src={userProfile.cover_url}
                            alt="Cover"
                            className="w-full h-full object-cover opacity-40"
                        />
                    ) : (
                        <div className="w-full h-full bg-gradient-to-br from-zinc-800 via-zinc-700 to-zinc-800" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-zinc-900/20 to-zinc-900"></div>

                    {/* Camera button - APPEARS ON HOVER */}
                    <button
                        onClick={() => coverInputRef.current?.click()}
                        disabled={coverUploading}
                        className="absolute top-4 right-4 p-2.5 bg-zinc-900/80 backdrop-blur-sm rounded-full border border-zinc-700/50 hover:bg-zinc-800/90 transition-all opacity-0 group-hover:opacity-100 shadow-lg disabled:opacity-50"
                    >
                        <Camera className="w-5 h-5 text-cyan-400" />
                    </button>
                    <input
                        ref={coverInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleCoverUpload}
                    />
                </div>

                {/* Profile Info */}
                <div className="px-6 pb-8">
                    <div className="relative -mt-16 md:-mt-20">
                        {/* Profile Picture with Glow and Camera Button */}
                        <div className="relative w-28 h-28 md:w-36 md:h-36 mb-5 group">
                            {/* GLOW EFFECT - Creates cyan halo */}
                            <div className="absolute inset-0 bg-cyan-400/20 rounded-full blur-xl"></div>

                            {/* Profile Picture Container */}
                            <div className="relative w-full h-full rounded-full border-4 border-zinc-900 bg-zinc-800 overflow-hidden shadow-xl ring-2 ring-cyan-400/30">
                                {userProfile?.avatar_url ? (
                                    <img
                                        src={userProfile.avatar_url}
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

                            {/* Camera button - APPEARS ON HOVER */}
                            <button
                                onClick={() => avatarInputRef.current?.click()}
                                disabled={avatarUploading}
                                className="absolute bottom-1 right-1 p-2 bg-cyan-400 rounded-full hover:bg-cyan-300 transition-all shadow-lg opacity-0 group-hover:opacity-100 disabled:opacity-50"
                            >
                                <Camera className="w-4 h-4 text-black" />
                            </button>
                            <input
                                ref={avatarInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleAvatarUpload}
                            />
                        </div>

                        {/* User Info */}
                        <div>
                            {/* NAME - VERY LARGE AND PROMINENT */}
                            <h1 className="text-white text-4xl md:text-5xl font-bold tracking-tight">
                                {displayName.toLowerCase()}
                            </h1>

                            {/* Bio/Subtitle */}
                            <p className="text-gray-300 mt-2 text-lg">
                                {userProfile?.title || userProfile?.bio || 'Add a bio or title'}
                            </p>

                            {/* DESCRIPTIVE TAGS - Three colorful pills */}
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
                                <div className="flex items-center gap-1.5 text-cyan-400">
                                    <MapPin className="w-4 h-4" />
                                    <span>{userProfile?.location || 'Add location'}</span>
                                </div>
                                <div className="flex items-center gap-1.5 text-cyan-400">
                                    <Users className="w-4 h-4" />
                                    <span>{connectionCount} connections</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Action Buttons - Outside the card */}
            <div className="flex flex-wrap gap-3 mt-6 px-4 md:px-6">
                {/* PRIMARY BUTTON - Cyan gradient with glow */}
                <button
                    onClick={() => setShowEditDialog(true)}
                    className="px-9 py-3 bg-gradient-to-r from-cyan-400 to-cyan-500 text-black font-medium rounded-full hover:from-cyan-300 hover:to-cyan-400 transition-all shadow-lg shadow-cyan-400/25 hover:shadow-cyan-400/40 hover:scale-105"
                >
                    Edit
                </button>

                {/* SECONDARY BUTTONS - White background */}
                <button
                    onClick={() => setShowAboutMeDialog(true)}
                    className="px-9 py-3 bg-white text-gray-800 font-medium rounded-full hover:bg-gray-50 transition-all shadow-lg hover:shadow-xl hover:scale-105"
                >
                    About Me
                </button>

                <button
                    onClick={() => setShowConnectionDialog(true)}
                    className="px-9 py-3 bg-white text-gray-800 font-medium rounded-full hover:bg-gray-50 transition-all shadow-lg hover:shadow-xl hover:scale-105"
                >
                    Connect
                </button>

                <button
                    onClick={onCreateRoom}
                    className="px-9 py-3 bg-white text-gray-800 font-medium rounded-full hover:bg-gray-50 transition-all shadow-lg hover:shadow-xl hover:scale-105"
                >
                    Create Room
                </button>
            </div>

            {/* Education Card - Separate */}
            {userProfile?.education && (
                <div className="mt-6 px-4 md:px-6">
                    <div className="bg-gradient-to-br from-zinc-900 to-zinc-900/80 rounded-2xl p-6 border border-zinc-800/50 shadow-xl hover:border-zinc-700/50 transition-all">
                        <div className="flex items-center gap-4">
                            {/* Icon Container with gradient background */}
                            <div className="p-3.5 bg-gradient-to-br from-zinc-800 to-zinc-800/80 rounded-xl shadow-lg">
                                <GraduationCap className="w-6 h-6 text-cyan-400" />
                            </div>
                            <span className="text-white">{userProfile.education}</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Profile Dialog */}
            <EditProfileDialog
                open={showEditDialog}
                onOpenChange={setShowEditDialog}
                userProfile={userProfile}
                userId={user?.id}
                onSave={onProfileUpdate}
            />

            {/* About Me Dialog */}
            <AboutMeDialog
                open={showAboutMeDialog}
                onOpenChange={setShowAboutMeDialog}
                userProfile={userProfile}
                userId={user?.id}
                displayName={displayName}
                onSave={onProfileUpdate}
            />

            {/* Connection Search Dialog */}
            <ConnectionSearchDialog
                open={showConnectionDialog}
                onOpenChange={setShowConnectionDialog}
                searchQuery={searchQuery}
            />
        </>
    );
}
