import { useState, useRef, useEffect } from 'react';
import { Share2, Loader2, LogOut } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';
import { EditSheet } from './EditSheet';

// CSS Variables matching the HTML reference design
const CSS_VARS = {
    accent: '#2aabee',
    text: '#0f172a',
    muted: '#6b7280',
    border: '#e5e7eb',
    bg: '#f3f4f6',
};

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
    const imageInputRef = useRef<HTMLInputElement>(null);

    // Profile data state
    const [profileData, setProfileData] = useState({
        name: userProfile?.full_name || 'User',
        year: userProfile?.year || '1st Year',
        traits: userProfile?.tags?.slice(0, 3) || ['Passionate', 'Driven'],
        about: userProfile?.bio || 'Focused on growth, creativity, and meaningful collaboration. Always exploring new ideas and building things that matter.',
        imageUrl: userProfile?.avatar_url || 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=1200',
    });

    // Sync with userProfile when it updates
    useEffect(() => {
        if (userProfile) {
            setProfileData({
                name: userProfile.full_name || 'User',
                year: userProfile.year || '1st Year',
                traits: userProfile.tags?.slice(0, 3) || ['Passionate', 'Driven'],
                about: userProfile.bio || 'Focused on growth, creativity, and meaningful collaboration.',
                imageUrl: userProfile.avatar_url || 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=1200',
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
            const updateData = {
                full_name: data.name,
                year: data.year,
                tags: data.traits,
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
        <div
            className="h-full w-full flex flex-col"
            style={{ backgroundColor: 'white', fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' }}
        >
            {/* Full-screen Card - Native feel */}
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Image Section */}
                <div className="flex-[1.1] p-3 bg-white">
                    <img
                        src={profileData.imageUrl}
                        alt="Profile"
                        className="w-full h-full object-cover rounded-3xl block shadow-lg"
                    />
                </div>

                {/* Content Section */}
                <div className="flex-1 p-5 flex flex-col justify-between bg-white">
                    <div>
                        {/* Name */}
                        <h1
                            className="text-[26px] font-extrabold"
                            style={{ color: CSS_VARS.text }}
                        >
                            {profileData.name}
                        </h1>

                        {/* Subtitle */}
                        <p
                            className="mt-1 text-[15px]"
                            style={{ color: CSS_VARS.muted }}
                        >
                            {profileData.year} · Student
                        </p>

                        {/* Trait Pills */}
                        <div className="flex gap-2 flex-wrap my-3">
                            {profileData.traits.map((trait: string) => (
                                <div
                                    key={trait}
                                    className="px-4 py-2 rounded-full text-[13px] font-semibold cursor-default select-none"
                                    style={{
                                        backgroundColor: CSS_VARS.accent,
                                        color: 'white',
                                    }}
                                >
                                    {trait}
                                </div>
                            ))}
                        </div>

                        {/* About Section */}
                        <div className="mt-2">
                            <h2
                                className="text-sm font-bold mb-1"
                                style={{ color: '#111827' }}
                            >
                                About Me
                            </h2>
                            <p
                                className="text-[14px] leading-relaxed"
                                style={{ color: '#374151' }}
                            >
                                {profileData.about}
                            </p>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3 mt-4 pb-2">
                        <button
                            onClick={handleEdit}
                            className="flex-1 py-3 rounded-full font-semibold flex items-center justify-center cursor-pointer transition-opacity hover:opacity-90"
                            style={{
                                backgroundColor: CSS_VARS.accent,
                                color: 'white',
                            }}
                        >
                            Edit
                        </button>
                        <button
                            onClick={handleShare}
                            className="flex-1 py-3 rounded-full font-semibold flex items-center justify-center cursor-pointer transition-opacity hover:opacity-90"
                            style={{
                                backgroundColor: CSS_VARS.accent,
                                color: 'white',
                            }}
                        >
                            Share
                        </button>
                    </div>

                    {/* Sign Out Button */}
                    <div className="mt-2 pb-2">
                        <button
                            onClick={() => {
                                triggerHaptic();
                                onSignOut();
                            }}
                            className="w-full py-3 rounded-full font-semibold flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-90"
                            style={{
                                backgroundColor: '#ef4444',
                                color: 'white',
                            }}
                        >
                            <LogOut className="w-4 h-4" />
                            Sign Out
                        </button>
                    </div>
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

// TypeScript declaration for Telegram WebApp
declare global {
    interface Window {
        Telegram?: {
            WebApp?: {
                BackButton?: {
                    show: () => void;
                    hide: () => void;
                    onClick: (callback: () => void) => void;
                    offClick: (callback: () => void) => void;
                };
                HapticFeedback?: {
                    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
                };
                shareUrl?: (url: string, text?: string) => void;
            };
        };
    }
}

export default ProfileTab;
