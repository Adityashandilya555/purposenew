/**
 * ProfileTab.tsx
 * 
 * Native-Grade Profile component for Telegram Mini App.
 * Uses UserContext for global profile state.
 * No local fetching - profile is persisted globally.
 */

import { useState, useEffect } from 'react';
import { Loader2, LogOut, Smartphone } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';
import { EditSheet } from './EditSheet';
import { useUser } from '../../contexts/UserContext';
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
    onSignOut: () => void;
}

export function ProfileTab({ onSignOut }: ProfileTabProps) {
    const { user, profile, updateProfile, isLoading } = useUser();
    const [showEditSheet, setShowEditSheet] = useState(false);
    const [imageUploading, setImageUploading] = useState(false);
    const [canAddToHomeScreen, setCanAddToHomeScreen] = useState(false);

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

    // Check Add to Home Screen status
    useEffect(() => {
        const tg = window.Telegram?.WebApp;
        if (!tg?.checkHomeScreenStatus) return;

        tg.checkHomeScreenStatus((status) => {
            // Show button if status is 'missed' or 'unknown'
            setCanAddToHomeScreen(status === 'missed' || status === 'unknown');
        });
    }, []);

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

    // Handle Add to Home Screen
    const handleAddToHomeScreen = () => {
        triggerHaptic();
        const tg = window.Telegram?.WebApp;
        if (tg?.addToHomeScreen) {
            tg.addToHomeScreen();
            toast.success('Adding to home screen...');
            // Hide button after prompt
            setCanAddToHomeScreen(false);
        } else {
            toast.error('Add to Home Screen not supported');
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
        if (!user) return;

        try {
            let imageUrl = profile?.avatar_url;

            // Upload new image if provided
            if (data.imageFile) {
                setImageUploading(true);
                try {
                    const fileExt = data.imageFile.name.split('.').pop();
                    const fileName = `${user.id}/avatar-${Date.now()}.${fileExt}`;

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

            // Update profile via context (handles optimistic update and Supabase)
            await updateProfile({
                full_name: data.name,
                year: data.year,
                traits: data.traits,
                bio: data.about,
                avatar_url: imageUrl,
            });

            setShowEditSheet(false);
        } catch (error: any) {
            console.error('Profile save error:', error);
            // Error toast is already shown by updateProfile
        }
    };

    // Loading state
    if (isLoading) {
        return (
            <div className="native-profile-container" style={{ justifyContent: 'center', alignItems: 'center' }}>
                <Loader2 className="w-8 h-8 animate-spin" style={{ color: 'var(--tg-theme-button-color)' }} />
            </div>
        );
    }

    // Derive display values from profile
    const displayName = profile?.full_name || 'User';
    const displayYear = profile?.year || '1st Year';
    const displayTraits = profile?.traits || [];
    const displayBio = profile?.bio || 'Focused on growth, creativity, and meaningful collaboration.';
    const displayImage = profile?.avatar_url || 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800';

    return (
        <div className="native-profile-container">
            {/* Profile Card */}
            <div className="native-profile-card">
                {/* Image Section */}
                <div className="native-profile-image">
                    <img
                        src={displayImage}
                        alt="Profile"
                    />
                </div>

                {/* Content Section */}
                <div className="native-profile-content">
                    {/* Name */}
                    <div>
                        <h1 className="native-profile-name">
                            {displayName}
                        </h1>
                        <p className="native-profile-subtitle">
                            {displayYear} · Student
                        </p>
                    </div>

                    {/* Trait Pills */}
                    {displayTraits.length > 0 && (
                        <div className="native-pill-grid">
                            {displayTraits.map((trait: string) => (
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
                            {displayBio}
                        </p>
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
                        <button
                            type="button"
                            onClick={handleEdit}
                            className="native-action-btn native-action-btn--primary"
                        >
                            Edit
                        </button>
                        <button
                            type="button"
                            onClick={handleShare}
                            className="native-action-btn native-action-btn--primary"
                        >
                            Share
                        </button>
                    </div>

                    {/* Add to Home Screen Button */}
                    {canAddToHomeScreen && (
                        <button
                            type="button"
                            onClick={handleAddToHomeScreen}
                            className="native-action-btn native-action-btn--secondary"
                            style={{ marginTop: '8px' }}
                        >
                            <Smartphone style={{ width: '18px', height: '18px' }} />
                            Add to Home Screen
                        </button>
                    )}

                    {/* Sign Out Button */}
                    <button
                        type="button"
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
                    name: displayName,
                    year: displayYear,
                    traits: displayTraits,
                    about: displayBio,
                }}
                availableTraits={AVAILABLE_TRAITS}
                yearOptions={YEAR_OPTIONS}
            />
        </div>
    );
}

export default ProfileTab;
