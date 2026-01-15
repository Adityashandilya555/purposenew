/**
 * ProfileTab.tsx
 * 
 * Full-bleed profile view for the Social Card shell.
 * Image fills entire screen, glass info panel anchored to bottom.
 * Fits INSIDE the existing SocialCardLayout content area.
 */

import { useState, useRef } from 'react';
import { Pencil, Share2, Camera, Loader2, Settings } from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { compressImage, uploadImage, isImageFile, validateImageSize } from '../../lib/imageUtils';
import { HapticFeedback } from '../../lib/hapticFeedback';
import { toast } from 'sonner';
import { EditSheet } from './EditSheet';

interface Profile {
    id: string;
    full_name?: string;
    avatar_url?: string;
    bio?: string;
    year?: string;
    traits?: string[];
    created_at?: string;
}

interface ProfileTabProps {
    user: User;
    userProfile: Profile | null;
    onProfileUpdate?: () => void;
}

// Pill color variants
const PILL_COLORS = [
    'bg-[#2aabee]/20 border-[#2aabee]/35',      // Cyan
    'bg-purple-500/20 border-purple-500/35',    // Purple
    'bg-green-500/20 border-green-500/35',      // Green
];

export function ProfileTab({ user, userProfile, onProfileUpdate }: ProfileTabProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Profile data with defaults
    const displayName = userProfile?.full_name || user?.user_metadata?.full_name || 'User';
    const avatarUrl = userProfile?.avatar_url || user?.user_metadata?.avatar_url;
    const bio = userProfile?.bio || 'Tap edit to add your bio...';
    const year = userProfile?.year || '1st Year';
    const traits: string[] = userProfile?.traits || [];

    // Profile data for EditSheet
    const profileData = {
        name: displayName,
        year,
        about: userProfile?.bio || '',
        traits,
        avatarUrl: avatarUrl || '',
    };

    // Open edit sheet
    const handleEditOpen = () => {
        HapticFeedback.impact('light');
        setIsEditing(true);
    };

    // Share profile
    const handleShare = async () => {
        HapticFeedback.impact('light');
        const url = window.location.href;

        try {
            const tg = (window as any).Telegram?.WebApp;
            if (tg?.shareUrl) {
                tg.shareUrl(url, 'Check out my profile');
            } else if (navigator.share) {
                await navigator.share({ title: displayName, url });
            } else {
                toast.info('Share is available in Telegram');
            }
        } catch (error) {
            console.error('Share error:', error);
        }
    };

    // Handle image upload
    const handleImageClick = () => {
        if (!uploading) {
            HapticFeedback.impact('light');
            fileInputRef.current?.click();
        }
    };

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

            const compressedFile = await compressImage(file, 1200, 1600, 0.85);
            const timestamp = Date.now();
            const filePath = `${user.id}/${timestamp}.jpg`;
            const newAvatarUrl = await uploadImage(compressedFile, 'avatars', filePath);

            const { error } = await supabase
                .from('profiles')
                .update({ avatar_url: newAvatarUrl })
                .eq('id', user.id);

            if (error) throw error;

            HapticFeedback.notification('success');
            toast.success('Image updated!');
            onProfileUpdate?.();
        } catch (error: any) {
            console.error('Upload error:', error);
            HapticFeedback.notification('error');
            toast.error('Upload failed');
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    // Save profile from EditSheet
    const handleSaveProfile = async (data: typeof profileData) => {
        try {
            const { error } = await supabase
                .from('profiles')
                .update({
                    full_name: data.name,
                    bio: data.about,
                    year: data.year,
                    traits: data.traits,
                    avatar_url: data.avatarUrl || avatarUrl,
                })
                .eq('id', user.id);

            if (error) throw error;

            HapticFeedback.notification('success');
            toast.success('Profile saved!');
            onProfileUpdate?.();
        } catch (error: any) {
            console.error('Save error:', error);
            HapticFeedback.notification('error');
            toast.error('Failed to save');
        }
    };

    // Image upload from EditSheet
    const handleImageUpload = async (file: File): Promise<string> => {
        const compressedFile = await compressImage(file, 1200, 1600, 0.85);
        const timestamp = Date.now();
        const filePath = `${user.id}/${timestamp}.jpg`;
        return await uploadImage(compressedFile, 'avatars', filePath);
    };

    return (
        <div className="relative w-full h-full overflow-hidden">
            {/* Hidden file input */}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
            />

            {/* LAYER 1: Full-bleed Background Image */}
            <div
                className="absolute inset-0 z-0 cursor-pointer"
                onClick={handleImageClick}
            >
                {avatarUrl ? (
                    <img
                        src={avatarUrl}
                        alt={displayName}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-black flex flex-col items-center justify-center gap-4">
                        <Camera className="w-16 h-16 text-slate-600" />
                        <span className="text-slate-500 text-lg">Tap to add photo</span>
                    </div>
                )}

                {/* Upload loading overlay */}
                {uploading && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <Loader2 className="w-12 h-12 animate-spin text-[#2aabee]" />
                    </div>
                )}
            </div>

            {/* LAYER 2: Bottom Gradient Overlay for readability */}
            <div className="absolute inset-0 z-[5] pointer-events-none
                      bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

            {/* LAYER 3: Glass Info Panel - Anchored to bottom */}
            <div
                className="absolute bottom-0 left-0 right-0 z-10 
                   pt-20 pb-24 px-6"
                style={{ textRendering: 'optimizeLegibility' }}
            >
                {/* Name & Meta */}
                <h1 className="text-3xl font-extrabold text-white drop-shadow-lg">
                    {displayName}
                </h1>
                <p className="text-base text-white/70 mt-1">{year} · Student</p>

                {/* Trait Pills */}
                {traits.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-4">
                        {traits.map((trait, index) => (
                            <span
                                key={trait}
                                className={`px-3.5 py-1.5 rounded-full text-sm font-medium 
                           text-white border backdrop-blur-sm
                           ${PILL_COLORS[index % PILL_COLORS.length]}`}
                            >
                                {trait}
                            </span>
                        ))}
                    </div>
                )}

                {/* About */}
                <p className="mt-4 text-sm text-white/60 leading-relaxed line-clamp-3">
                    {bio}
                </p>

                {/* Action Buttons Row */}
                <div className="flex items-center justify-center gap-4 mt-6">
                    {/* Edit Button */}
                    <button
                        onClick={handleEditOpen}
                        className="w-14 h-14 rounded-full 
                       bg-white/10 backdrop-blur-md border border-white/20
                       text-white
                       flex items-center justify-center
                       active:scale-95 transition-transform"
                    >
                        <Pencil className="w-6 h-6" />
                    </button>

                    {/* Share Button (Primary) */}
                    <button
                        onClick={handleShare}
                        className="w-16 h-16 rounded-full 
                       bg-[#2aabee] text-white
                       shadow-[0_8px_30px_rgba(42,171,238,0.4)]
                       flex items-center justify-center
                       active:scale-95 transition-transform"
                    >
                        <Share2 className="w-7 h-7" />
                    </button>

                    {/* Settings Button */}
                    <button
                        onClick={() => {
                            HapticFeedback.impact('light');
                            toast.info('Settings coming soon');
                        }}
                        className="w-14 h-14 rounded-full 
                       bg-white/10 backdrop-blur-md border border-white/20
                       text-white
                       flex items-center justify-center
                       active:scale-95 transition-transform"
                    >
                        <Settings className="w-6 h-6" />
                    </button>
                </div>
            </div>

            {/* Edit Sheet - Slides over entire full-screen view */}
            <EditSheet
                isOpen={isEditing}
                onClose={() => setIsEditing(false)}
                profile={profileData}
                onSave={handleSaveProfile}
                onImageUpload={handleImageUpload}
                uploading={uploading}
            />
        </div>
    );
}

export default ProfileTab;
