/**
 * ProfileTab.tsx
 * 
 * Native-Grade Profile component for Telegram Mini App.
 * Uses Telegram theme CSS variables for consistent theming.
 * Implements proper scroll physics and safe area handling.
 */

import { useState, useRef, useEffect } from 'react';
import { Loader2, LogOut } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';
import { EditSheet } from './EditSheet';
import '../../styles/native-overrides.css';
import '../../types/telegram.d';

// Available traits for selection (20+ professional/student adjectives)
const AVAILABLE_TRAITS = [
    'Passionate', 'Driven', 'Dynamic', 'Creative', 'Analytical',
    'Innovative', 'Strategic', 'Resilient', 'Empathetic', 'Technical',
    'Visionary', 'Stoic', 'Leader', 'Collaborative', 'Ambitious',
    'Adaptable', 'Dedicated', 'Resourceful', 'Inspiring', 'Thoughtful',
    'Curious', 'Authentic', 'Focused', 'Entrepreneurial', 'Methodical'
];

const YEAR_OPTIONS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];

interface ProfileTabProps {
    userId: string;
    userProfile: any;
    onProfileUpdate: () => void;
    onSignOut: () => void;
}

export function ProfileTab({ userId, userProfile, onProfileUpdate, onSignOut }: ProfileTabProps) {
    const [showEditSheet, setShowEditSheet] = useState(false);
    const [imageUploading, setImageUploading] = useState(false);

    // Profile data state
    const [profileData, setProfileData] = useState({
        name: userProfile?.full_name || 'User',
        year: userProfile?.year || '1st Year',
        traits: userProfile?.tags?.slice(0, 3) || userProfile?.traits?.slice(0, 3) || [],
        about: userProfile?.bio || 'Focused on growth, creativity, and meaningful collaboration.',
        imageUrl: userProfile?.avatar_url || 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800',
    });

    // Sync with userProfile when it updates
    useEffect(() => {
        if (userProfile) {
            setProfileData({
                name: userProfile.full_name || 'User',
                year: userProfile.year || '1st Year',
                traits: userProfile.tags?.slice(0, 3) || userProfile.traits?.slice(0, 3) || [],
                about: userProfile.bio || 'Focused on growth, creativity, and meaningful collaboration.',
                imageUrl: userProfile.avatar_url || 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800',
            });
        }
    }, [userProfile]);

    // Handle Telegram BackButton
    useEffect(() => {
        const tg = window.Telegram?.WebApp;
        if (!tg) return;

        if (showEditSheet) {
            tg.BackButton?.show();
            const handleBack = () => setShowEditSheet(false);
            tg.BackButton?.onClick(handleBack);
            return () => tg.BackButton?.offClick(handleBack);
        } else {
            tg.BackButton?.hide();
        }
    }, [showEditSheet]);

    // Haptic feedback helper
    const triggerHaptic = () => {
        try {
            window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('light');
        } catch (e) {
            // Haptic not available
        }
    };

    // Handle Share
    const handleShare = async () => {
        triggerHaptic();
        const url = window.location.href;

        try {
            if (window.Telegram?.WebApp) {
                window.Telegram.WebApp.shareUrl?.(url, 'Check out my profile');
            } else if (navigator.share) {
                await navigator.share({ title: 'My Profile', url });
            } else {
                await navigator.clipboard.writeText(url);
                toast.success('Profile link copied to clipboard!');
            }
        } catch (error) {
            console.error('Share error:', error);
        }
    };

    // Handle Edit button
    const handleEdit = () => {
        triggerHaptic();
        setShowEditSheet(true);
    };

    // Handle Save from EditSheet
    const handleSaveProfile = async (data: {
        name: string;
        year: string;
        traits: string[];
        about: string;
        imageFile?: File;
    }) => {
        try {
            let imageUrl = profileData.imageUrl;

            // Upload new image if provided
            if (data.imageFile) {
                setImageUploading(true);
                try {
                    const fileExt = data.imageFile.name.split('.').pop();
                    const fileName = `${userId}/avatar-${Date.now()}.${fileExt}`;

                    const { error: uploadError } = await supabase.storage
                        .from('avatars')
                        .upload(fileName, data.imageFile, { upsert: true });

                    if (uploadError) throw uploadError;

                    const { data: urlData } = supabase.storage
                        .from('avatars')
                        .getPublicUrl(fileName);

                    imageUrl = urlData.publicUrl;
                } catch (error) {
                    console.error('Image upload error:', error);
                    toast.error('Failed to upload image. Other changes will be saved.');
                } finally {
                    setImageUploading(false);
                }
            }

            // Update profile in Supabase
            // Note: new schema uses 'traits' column, old schema used 'tags'
            const updateData = {
                full_name: data.name,
                year: data.year,
                traits: data.traits,
                bio: data.about,
                avatar_url: imageUrl,
                updated_at: new Date().toISOString(),
            };

            const { error } = await supabase
                .from('profiles')
                .update(updateData)
                .eq('id', userId);

            if (error) throw error;

            // Update local state
            setProfileData({
                name: data.name,
                year: data.year,
                traits: data.traits,
                about: data.about,
                imageUrl,
            });

            toast.success('Profile updated successfully!');
            setShowEditSheet(false);
            onProfileUpdate();
        } catch (error: any) {
            console.error('Profile save error:', error);
            toast.error(error.message || 'Failed to update profile');
        }
    };

    return (
        <div className="native-profile-container">
            {/* Profile Card */}
            <div className="native-profile-card">
                {/* Image Section */}
                <div className="native-profile-image">
                    <img
                        src={profileData.imageUrl}
                        alt="Profile"
                    />
                </div>

                {/* Content Section */}
                <div className="native-profile-content">
                    {/* Name */}
                    <div>
                        <h1 className="native-profile-name">
                            {profileData.name}
                        </h1>
                        <p className="native-profile-subtitle">
                            {profileData.year} · Student
                        </p>
                    </div>

                    {/* Trait Pills */}
                    {profileData.traits.length > 0 && (
                        <div className="native-pill-grid">
                            {profileData.traits.map((trait: string) => (
                                <span key={trait} className="native-trait-pill">
                                    {trait}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* About Section */}
                    <div>
                        <h2 className="native-profile-about-title">About Me</h2>
                        <p className="native-profile-about-text">
                            {profileData.about}
                        </p>
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
                        <button
                            onClick={handleEdit}
                            className="native-action-btn native-action-btn--primary"
                        >
                            Edit
                        </button>
                        <button
                            onClick={handleShare}
                            className="native-action-btn native-action-btn--primary"
                        >
                            Share
                        </button>
                    </div>

                    {/* Sign Out Button */}
                    <button
                        onClick={() => {
                            triggerHaptic();
                            onSignOut();
                        }}
                        className="native-action-btn native-action-btn--danger"
                        style={{ marginTop: '8px' }}
                    >
                        <LogOut style={{ width: '18px', height: '18px' }} />
                        Sign Out
                    </button>
                </div>
            </div>

            {/* Edit Sheet */}
            <EditSheet
                open={showEditSheet}
                onClose={() => setShowEditSheet(false)}
                onSave={handleSaveProfile}
                initialData={{
                    name: profileData.name,
                    year: profileData.year,
                    traits: profileData.traits,
                    about: profileData.about,
                }}
                availableTraits={AVAILABLE_TRAITS}
                yearOptions={YEAR_OPTIONS}
            />
        </div>
    );
}

export default ProfileTab;

