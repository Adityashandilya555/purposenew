/**
 * ProfileCard.tsx
 * 
 * Glassmorphism profile card with edit mode for the Social Card shell.
 * Optimized for Android WebView - no nested blurs, touch-first interactions.
 */

import { useState, useRef } from 'react';
import { Loader2, Camera, Share2, Pencil, Settings, Check, X } from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { compressImage, uploadImage, isImageFile, validateImageSize } from '../../lib/imageUtils';
import { HapticFeedback } from '../../lib/hapticFeedback';
import { toast } from 'sonner';

interface Profile {
    id: string;
    full_name?: string;
    avatar_url?: string;
    bio?: string;
    created_at?: string;
    username?: string;
}

interface ProfileCardProps {
    user: User;
    userProfile: Profile | null;
    onAvatarUpload: (url: string) => void;
    onProfileUpdate?: () => void;
}

export function ProfileCard({ user, userProfile, onAvatarUpload, onProfileUpdate }: ProfileCardProps) {
    const [uploading, setUploading] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editBio, setEditBio] = useState('');
    const [saving, setSaving] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const displayName = userProfile?.full_name || user?.user_metadata?.full_name || 'User';
    const username = userProfile?.username || user?.email?.split('@')[0] || 'user';
    const avatarUrl = userProfile?.avatar_url || user?.user_metadata?.avatar_url;
    const bio = userProfile?.bio || '';
    const joinDate = userProfile?.created_at
        ? new Date(userProfile.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
        : 'Member';

    // Enter edit mode
    const handleEditToggle = () => {
        if (isEditing) {
            // Cancel edit
            setIsEditing(false);
            setEditBio('');
        } else {
            // Start editing
            HapticFeedback.impact('light');
            setEditBio(bio);
            setIsEditing(true);
        }
    };

    // Save bio changes
    const handleSave = async () => {
        if (editBio === bio) {
            setIsEditing(false);
            return;
        }

        try {
            setSaving(true);
            HapticFeedback.impact('medium');

            const { error } = await supabase
                .from('profiles')
                .update({ bio: editBio })
                .eq('id', user.id);

            if (error) throw error;

            HapticFeedback.notification('success');
            toast.success('Profile updated!');
            setIsEditing(false);
            onProfileUpdate?.();
        } catch (error: any) {
            console.error('Save error:', error);
            HapticFeedback.notification('error');
            toast.error('Failed to save: ' + error.message);
        } finally {
            setSaving(false);
        }
    };

    // Handle image selection and upload
    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!isImageFile(file)) {
            toast.error('Please select an image file');
            return;
        }

        if (!validateImageSize(file, 10)) {
            toast.error('Image must be less than 10MB');
            return;
        }

        try {
            setUploading(true);
            HapticFeedback.impact('medium');

            const compressedFile = await compressImage(file, 600, 600, 0.85);
            const timestamp = Date.now();
            const filePath = `${user.id}/${timestamp}.jpg`;
            const newAvatarUrl = await uploadImage(compressedFile, 'avatars', filePath);

            const { error } = await supabase
                .from('profiles')
                .update({ avatar_url: newAvatarUrl })
                .eq('id', user.id);

            if (error) throw error;

            HapticFeedback.notification('success');
            toast.success('Profile picture updated!');
            onAvatarUpload(newAvatarUrl);
        } catch (error: any) {
            console.error('Upload error:', error);
            HapticFeedback.notification('error');
            toast.error('Failed to upload: ' + error.message);
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleImageClick = () => {
        if (!uploading) {
            HapticFeedback.impact('light');
            fileInputRef.current?.click();
        }
    };

    // Telegram share
    const handleShare = () => {
        HapticFeedback.impact('light');
        try {
            const tg = (window as any).Telegram?.WebApp;
            if (tg?.switchInlineQuery) {
                tg.switchInlineQuery(`Check out my profile!`, ['users', 'groups', 'channels']);
            } else if (navigator.share) {
                navigator.share({
                    title: displayName,
                    text: `Check out ${displayName}'s profile!`,
                    url: window.location.href,
                });
            } else {
                toast.info('Share is available in Telegram');
            }
        } catch (error) {
            console.error('Share error:', error);
        }
    };

    const handleSettings = () => {
        HapticFeedback.impact('light');
        toast.info('Settings coming soon');
    };

    return (
        // Gradient background wrapper
        <div className="h-full w-full bg-gradient-to-br from-indigo-900 via-purple-900 to-slate-900 p-4 flex items-center justify-center">
            {/* Hidden file input */}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
            />

            {/* Glass Card - backdrop-blur ONLY here, not on children */}
            <div
                className="glass-card w-full max-w-sm relative overflow-hidden rounded-3xl 
                   border border-white/10 shadow-2xl
                   bg-white/10 backdrop-blur-md
                   supports-[not(backdrop-filter)]:bg-slate-900/95"
                style={{
                    willChange: 'transform',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                }}
            >
                {/* Avatar Image Area */}
                <div
                    className="relative h-48 overflow-hidden cursor-pointer group"
                    onClick={handleImageClick}
                >
                    {uploading && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
                            <Loader2 className="w-10 h-10 animate-spin text-cyan-400" />
                        </div>
                    )}

                    {avatarUrl ? (
                        <img
                            src={avatarUrl}
                            alt={displayName}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <div className="w-full h-full bg-gradient-to-br from-slate-700 to-slate-800 flex flex-col items-center justify-center gap-2">
                            <Camera className="w-10 h-10 text-slate-500" />
                            <span className="text-slate-500 text-sm">Tap to add photo</span>
                        </div>
                    )}

                    {/* Upload overlay */}
                    {!uploading && avatarUrl && (
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity flex items-center justify-center">
                            <Camera className="w-10 h-10 text-white" />
                        </div>
                    )}
                </div>

                {/* Content Area */}
                <div className="p-5 space-y-4">
                    {/* Header: Name + Actions */}
                    <div className="flex items-start justify-between">
                        <div>
                            <h2 className="text-xl font-bold text-white">{displayName}</h2>
                            <p className="text-white/60 text-sm">@{username}</p>
                        </div>

                        {/* Action Buttons - NO blur, simple opacity */}
                        <div className="flex gap-2">
                            {isEditing ? (
                                <>
                                    <button
                                        onClick={handleSave}
                                        disabled={saving}
                                        className="w-9 h-9 rounded-full bg-green-500/20 text-green-400 
                             flex items-center justify-center
                             active:scale-95 transition-transform"
                                    >
                                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                                    </button>
                                    <button
                                        onClick={handleEditToggle}
                                        disabled={saving}
                                        className="w-9 h-9 rounded-full bg-red-500/20 text-red-400
                             flex items-center justify-center
                             active:scale-95 transition-transform"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        onClick={handleEditToggle}
                                        className="w-9 h-9 rounded-full bg-white/5 text-white/70 hover:text-white
                             flex items-center justify-center
                             active:scale-95 transition-transform"
                                    >
                                        <Pencil className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={handleShare}
                                        className="w-9 h-9 rounded-full bg-white/5 text-white/70 hover:text-white
                             flex items-center justify-center
                             active:scale-95 transition-transform"
                                    >
                                        <Share2 className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={handleSettings}
                                        className="w-9 h-9 rounded-full bg-white/5 text-white/70 hover:text-white
                             flex items-center justify-center
                             active:scale-95 transition-transform"
                                    >
                                        <Settings className="w-4 h-4" />
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    {/* About Me Section */}
                    <div className="space-y-2">
                        <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider">About</h3>
                        {isEditing ? (
                            <textarea
                                value={editBio}
                                onChange={(e) => setEditBio(e.target.value)}
                                placeholder="Tell us about yourself..."
                                className="w-full h-24 px-3 py-2 rounded-xl 
                         bg-black/20 border border-white/20
                         text-white placeholder-white/40
                         resize-none focus:outline-none focus:border-cyan-400/50"
                            />
                        ) : (
                            <p className="text-white/80 text-sm leading-relaxed min-h-[3rem]">
                                {bio || 'Tap edit to add your bio...'}
                            </p>
                        )}
                    </div>

                    {/* Meta Info */}
                    <div className="flex items-center gap-4 text-xs text-white/50">
                        <span className="flex items-center gap-1.5">
                            <span>📅</span>
                            <span>Joined {joinDate}</span>
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default ProfileCard;
