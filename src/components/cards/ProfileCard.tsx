/**
 * ProfileCard.tsx
 * 
 * Mobile-first profile card for the Social Card shell.
 * Displays user profile info with interactive avatar upload.
 */

import { useState, useRef } from 'react';
import { Loader2, Camera, Share2 } from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { compressImage, uploadImage, isImageFile, validateImageSize } from '../../lib/imageUtils';
import { HapticFeedback } from '../../lib/hapticFeedback';
import { toast } from 'sonner';
import '../../components/layout/social-card-layout.css';

interface Profile {
    id: string;
    full_name?: string;
    avatar_url?: string;
    bio?: string;
    created_at?: string;
}

interface ProfileCardProps {
    user: User;
    userProfile: Profile | null;
    onAvatarUpload: (url: string) => void;
}

export function ProfileCard({ user, userProfile, onAvatarUpload }: ProfileCardProps) {
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const displayName = userProfile?.full_name || user?.user_metadata?.full_name || 'User';
    const avatarUrl = userProfile?.avatar_url || user?.user_metadata?.avatar_url;
    const bio = userProfile?.bio || 'About Me';
    const joinDate = userProfile?.created_at
        ? new Date(userProfile.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
        : 'Member';

    // Handle image selection and upload
    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file
        if (!isImageFile(file)) {
            toast.error('Please select an image file');
            return;
        }

        if (!validateImageSize(file, 10)) {
            toast.error('Image size must be less than 10MB');
            return;
        }

        try {
            setUploading(true);
            HapticFeedback.impact('medium');

            // Compress image (600x600 for profile card)
            const compressedFile = await compressImage(file, 600, 600, 0.85);

            // Upload to storage
            const timestamp = Date.now();
            const filePath = `${user.id}/${timestamp}.jpg`;
            const newAvatarUrl = await uploadImage(compressedFile, 'avatars', filePath);

            // Update profile in database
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
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    // Trigger file picker
    const handleImageClick = () => {
        if (!uploading) {
            HapticFeedback.impact('light');
            fileInputRef.current?.click();
        }
    };

    // Native Telegram share
    const handleShare = () => {
        HapticFeedback.impact('light');
        try {
            // Access Telegram WebApp for inline share
            const tg = (window as any).Telegram?.WebApp;
            if (tg?.switchInlineQuery) {
                tg.switchInlineQuery(`Check out my profile!`, ['users', 'groups', 'channels']);
            } else {
                // Fallback for non-Telegram environments
                if (navigator.share) {
                    navigator.share({
                        title: displayName,
                        text: `Check out ${displayName}'s profile!`,
                        url: window.location.href,
                    });
                } else {
                    toast.info('Share is available in Telegram');
                }
            }
        } catch (error) {
            console.error('Share error:', error);
            toast.error('Could not share');
        }
    };

    return (
        <div className="social-card">
            {/* Hidden file input */}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
            />

            {/* Card Image - Clickable for upload */}
            <div
                className="social-card-image cursor-pointer group"
                onClick={handleImageClick}
            >
                {uploading ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
                        <Loader2 className="w-10 h-10 animate-spin text-cyan-400" />
                    </div>
                ) : null}

                {avatarUrl ? (
                    <img src={avatarUrl} alt={displayName} />
                ) : (
                    <div className="card-image-placeholder flex flex-col items-center gap-2">
                        <Camera className="w-8 h-8 text-slate-500" />
                        <span className="text-slate-500 text-sm">Tap to add photo</span>
                    </div>
                )}

                {/* Upload overlay on hover/focus */}
                {!uploading && avatarUrl && (
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Camera className="w-8 h-8 text-white" />
                    </div>
                )}
            </div>

            {/* Card Content */}
            <div className="social-card-content">
                <div>
                    {/* Header */}
                    <div className="social-card-header">
                        <div className="social-card-title">{displayName}</div>
                        <div className="social-card-subtitle">Purpose Member</div>
                    </div>

                    {/* Description / Bio */}
                    <div className="social-card-description">
                        {bio}
                    </div>

                    {/* Meta Info */}
                    <div className="social-card-meta">
                        <div className="meta-item">
                            <div className="meta-icon">📅</div>
                            <span>Joined {joinDate}</span>
                        </div>
                    </div>
                </div>

                {/* Actions */}
                <div className="social-card-actions">
                    <button
                        className="social-btn social-btn-primary"
                        onClick={handleShare}
                    >
                        <Share2 className="w-4 h-4 inline-block mr-2" />
                        Share
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ProfileCard;
