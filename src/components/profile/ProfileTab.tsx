/**
 * ProfileTab.tsx
 * 
 * Main profile view component for the Social Card shell.
 * Features hero image, glassmorphism info card, and edit sheet.
 * Fits INSIDE the existing SocialCardLayout content area.
 */

import { useState, useRef, useEffect } from 'react';
import { Pencil, Share2, Camera, Loader2 } from 'lucide-react';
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
    'bg-[#2aabee]/20 border-[#2aabee]/35 text-white',      // Cyan
    'bg-purple-500/20 border-purple-500/35 text-white',    // Purple (alt)
    'bg-green-500/20 border-green-500/35 text-white',      // Green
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

    // Handle image upload from hero
    const handleHeroClick = () => {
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

            const compressedFile = await compressImage(file, 800, 800, 0.85);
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
        const compressedFile = await compressImage(file, 800, 800, 0.85);
        const timestamp = Date.now();
        const filePath = `${user.id}/${timestamp}.jpg`;
        return await uploadImage(compressedFile, 'avatars', filePath);
    };

    return (
        <div
            className="relative flex flex-col h-full overflow-y-auto bg-gradient-to-b from-[#020617] to-[#0b1220]"
            style={{ textRendering: 'optimizeLegibility' }}
        >
            {/* Hidden file input */}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
            />

            {/* Hero Section */}
            <section className="h-[360px] pt-6 flex justify-center px-4">
                <div
                    className="w-full h-full rounded-[36px] overflow-hidden relative cursor-pointer
                     shadow-[0_30px_90px_rgba(0,0,0,0.85)] group"
                    onClick={handleHeroClick}
                >
                    {/* Image */}
                    {avatarUrl ? (
                        <img
                            src={avatarUrl}
                            alt={displayName}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <div className="w-full h-full bg-gradient-to-br from-slate-700 to-slate-900 flex flex-col items-center justify-center gap-3">
                            <Camera className="w-12 h-12 text-slate-500" />
                            <span className="text-slate-500">Tap to add photo</span>
                        </div>
                    )}

                    {/* Gradient overlay */}
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/85" />

                    {/* Upload overlay */}
                    {avatarUrl && (
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity flex items-center justify-center">
                            {uploading ? (
                                <Loader2 className="w-10 h-10 animate-spin text-white" />
                            ) : (
                                <Camera className="w-10 h-10 text-white" />
                            )}
                        </div>
                    )}

                    {/* Loading overlay */}
                    {uploading && (
                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                            <Loader2 className="w-10 h-10 animate-spin text-[#2aabee]" />
                        </div>
                    )}
                </div>
            </section>

            {/* Profile Info Card - Glass effect */}
            <div
                className="relative -mt-[90px] mx-[18px] p-[18px] pb-5 rounded-[28px]
                   bg-gradient-to-b from-white/10 to-white/[0.04]
                   backdrop-blur-xl
                   shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12),0_25px_60px_rgba(0,0,0,0.65)]"
            >
                {/* Name */}
                <h1 className="text-[26px] font-extrabold text-white">{displayName}</h1>

                {/* Meta - Year */}
                <p className="text-sm text-white/80 mt-1">{year} · Student</p>

                {/* Trait Pills */}
                {traits.length > 0 && (
                    <div className="flex flex-wrap gap-2.5 mt-3.5">
                        {traits.map((trait, index) => (
                            <span
                                key={trait}
                                className={`px-3.5 py-2 rounded-full text-[13px] font-semibold border
                           ${PILL_COLORS[index % PILL_COLORS.length]}`}
                            >
                                {trait}
                            </span>
                        ))}
                    </div>
                )}

                {/* About */}
                <p className="mt-4 text-sm text-gray-400 leading-relaxed">{bio}</p>

                {/* Action FABs */}
                <div className="flex justify-center gap-5 mt-[18px]">
                    {/* Edit Button */}
                    <button
                        onClick={handleEditOpen}
                        className="w-[60px] h-[60px] rounded-full 
                       bg-[#111827] text-white
                       shadow-[0_18px_45px_rgba(0,0,0,0.7)]
                       flex items-center justify-center
                       active:scale-95 hover:-translate-y-1 hover:scale-105
                       transition-transform duration-200"
                    >
                        <Pencil className="w-[26px] h-[26px]" />
                    </button>

                    {/* Share Button (Primary) */}
                    <button
                        onClick={handleShare}
                        className="w-[60px] h-[60px] rounded-full 
                       bg-[#2aabee] text-white
                       shadow-[0_18px_45px_rgba(42,171,238,0.45)]
                       flex items-center justify-center
                       active:scale-95 hover:-translate-y-1 hover:scale-105
                       transition-transform duration-200"
                    >
                        <Share2 className="w-[26px] h-[26px]" />
                    </button>
                </div>
            </div>

            {/* Spacer for bottom nav */}
            <div className="h-24" />

            {/* Edit Sheet */}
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
