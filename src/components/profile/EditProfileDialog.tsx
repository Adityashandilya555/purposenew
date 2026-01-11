import { useState, useRef } from 'react';
import { logger } from '../../lib/logger';
import { Camera, X, Loader2, Check } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';
import { PROFILE_ADJECTIVES } from '../../lib/constants';

interface EditProfileDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    userProfile: any;
    userId: string;
    onSave: () => void;
}

export function EditProfileDialog({
    open,
    onOpenChange,
    userProfile,
    userId,
    onSave,
}: EditProfileDialogProps) {
    const [loading, setLoading] = useState(false);
    const [coverUploading, setCoverUploading] = useState(false);
    const [avatarUploading, setAvatarUploading] = useState(false);

    const [formData, setFormData] = useState({
        full_name: userProfile?.full_name || '',
        title: userProfile?.title || '',
        location: userProfile?.location || '',
        company: userProfile?.company || '',
        education: userProfile?.education || '',
    });

    const [selectedTags, setSelectedTags] = useState<string[]>(
        userProfile?.tags || []
    );

    const [coverPreview, setCoverPreview] = useState<string | null>(userProfile?.cover_url || null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(userProfile?.avatar_url || null);

    const coverInputRef = useRef<HTMLInputElement>(null);
    const avatarInputRef = useRef<HTMLInputElement>(null);

    // Reset form when dialog opens
    const handleOpenChange = (newOpen: boolean) => {
        if (newOpen) {
            setFormData({
                full_name: userProfile?.full_name || '',
                title: userProfile?.title || '',
                location: userProfile?.location || '',
                company: userProfile?.company || '',
                education: userProfile?.education || '',
            });
            setSelectedTags(userProfile?.tags || []);
            setCoverPreview(userProfile?.cover_url || null);
            setAvatarPreview(userProfile?.avatar_url || null);
        }
        onOpenChange(newOpen);
    };

    const toggleTag = (tag: string) => {
        if (selectedTags.includes(tag)) {
            setSelectedTags(selectedTags.filter(t => t !== tag));
        } else if (selectedTags.length < 3) {
            setSelectedTags([...selectedTags, tag]);
        } else {
            toast.error('You can only select up to 3 tags');
        }
    };

    const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Show preview immediately
        const reader = new FileReader();
        reader.onload = (e) => setCoverPreview(e.target?.result as string);
        reader.readAsDataURL(file);

        setCoverUploading(true);
        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${userId}/cover-${Date.now()}.${fileExt}`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(fileName, file, { upsert: true });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(fileName);

            setCoverPreview(publicUrl);
            toast.success('Cover photo uploaded!');
        } catch (error: any) {
            console.error('Cover upload error:', error);
            toast.error('Failed to upload cover photo');
            setCoverPreview(userProfile?.cover_url || null);
        } finally {
            setCoverUploading(false);
        }
    };

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Show preview immediately
        const reader = new FileReader();
        reader.onload = (e) => setAvatarPreview(e.target?.result as string);
        reader.readAsDataURL(file);

        setAvatarUploading(true);
        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${userId}/avatar-${Date.now()}.${fileExt}`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(fileName, file, { upsert: true });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(fileName);

            setAvatarPreview(publicUrl);
            toast.success('Profile photo uploaded!');
        } catch (error: any) {
            console.error('Avatar upload error:', error);
            toast.error('Failed to upload profile photo');
            setAvatarPreview(userProfile?.avatar_url || null);
        } finally {
            setAvatarUploading(false);
        }
    };

    const handleSave = async () => {
        setLoading(true);
        try {
            const updateData: any = {
                full_name: formData.full_name,
                title: formData.title,
                location: formData.location,
                company: formData.company,
                education: formData.education,
                tags: selectedTags,
                updated_at: new Date().toISOString(),
            };

            // Add cover URL if changed
            if (coverPreview && coverPreview !== userProfile?.cover_url && !coverPreview.startsWith('data:')) {
                updateData.cover_url = coverPreview;
            }

            // Add avatar URL if changed
            if (avatarPreview && avatarPreview !== userProfile?.avatar_url && !avatarPreview.startsWith('data:')) {
                updateData.avatar_url = avatarPreview;
            }

            logger.debug('📝 Updating profile with data:', updateData);
            logger.debug('📝 User ID:', userId);

            const { data, error } = await supabase
                .from('profiles')
                .update(updateData)
                .eq('id', userId)
                .select();

            logger.debug('📝 Update result - data:', data, 'error:', error);

            if (error) {
                console.error('📝 Profile update error:', error);
                throw error;
            }

            toast.success('Profile updated successfully!');
            onSave();
            onOpenChange(false);
        } catch (error: any) {
            console.error('Save error:', error);
            // More specific error message
            if (error.message?.includes('column')) {
                toast.error('Database schema needs update. Please run the migration SQL.');
            } else {
                toast.error(error.message || 'Failed to update profile');
            }
        } finally {
            setLoading(false);
        }
    };

    const getInitials = (name: string) => {
        return name
            ?.split(' ')
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2) || 'U';
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="bg-[#0d1219] border-gray-800 text-gray-100 max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-xl font-bold text-gray-100">Edit Profile</DialogTitle>
                </DialogHeader>

                <div className="space-y-6 py-4">
                    {/* Cover Photo & Profile Photo Section - LinkedIn Style */}
                    <div>
                        <label className="text-sm font-medium text-gray-300 mb-3 block">Profile Photos</label>

                        {/* Container for overlapping photos */}
                        <div className="relative">
                            {/* Cover Photo - Rectangular background */}
                            <div
                                className="relative h-40 rounded-xl overflow-hidden cursor-pointer group"
                                onClick={() => coverInputRef.current?.click()}
                                style={{
                                    background: coverPreview
                                        ? `url(${coverPreview}) center/cover no-repeat`
                                        : 'linear-gradient(135deg, #1a2942 0%, #0d1f35 50%, #0a1628 100%)',
                                }}
                            >
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    {coverUploading ? (
                                        <Loader2 className="w-8 h-8 text-white animate-spin" />
                                    ) : (
                                        <div className="flex flex-col items-center gap-2">
                                            <Camera className="w-8 h-8 text-white" />
                                            <span className="text-white text-xs font-medium">Change Cover</span>
                                        </div>
                                    )}
                                </div>
                                <input
                                    ref={coverInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleCoverUpload}
                                />
                            </div>
                        </div>

                        {/* Helper text */}
                        <p className="text-xs text-gray-500 mt-2">Click on the cover photo to upload a new image</p>
                    </div>

                    {/* Name */}
                    <div>
                        <label className="text-sm font-medium text-gray-300 mb-2 block">Full Name</label>
                        <Input
                            value={formData.full_name}
                            onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                            placeholder="Enter your full name"
                            className="bg-white/5 border-gray-700 text-gray-100 focus:border-cyan-400"
                        />
                    </div>

                    {/* Title/Description */}
                    <div>
                        <label className="text-sm font-medium text-gray-300 mb-2 block">Title / Description</label>
                        <Input
                            value={formData.title}
                            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            placeholder="e.g., Product Designer & Creative Technologist"
                            className="bg-white/5 border-gray-700 text-gray-100 focus:border-cyan-400"
                        />
                    </div>

                    {/* Location */}
                    <div>
                        <label className="text-sm font-medium text-gray-300 mb-2 block">Location</label>
                        <Input
                            value={formData.location}
                            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                            placeholder="e.g., San Francisco, United States"
                            className="bg-white/5 border-gray-700 text-gray-100 focus:border-cyan-400"
                        />
                    </div>

                    {/* Company */}
                    <div>
                        <label className="text-sm font-medium text-gray-300 mb-2 block">Company</label>
                        <Input
                            value={formData.company}
                            onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                            placeholder="e.g., Prosera"
                            className="bg-white/5 border-gray-700 text-gray-100 focus:border-cyan-400"
                        />
                    </div>

                    {/* Education */}
                    <div>
                        <label className="text-sm font-medium text-gray-300 mb-2 block">Education</label>
                        <Input
                            value={formData.education}
                            onChange={(e) => setFormData({ ...formData, education: e.target.value })}
                            placeholder="e.g., University of Missouri-Rolla"
                            className="bg-white/5 border-gray-700 text-gray-100 focus:border-cyan-400"
                        />
                    </div>

                    {/* Tags Selection */}
                    <div>
                        <label className="text-sm font-medium text-gray-300 mb-2 block">
                            Tags / Traits (Select up to 3)
                        </label>
                        <div className="bg-white/5 border border-gray-700 rounded-lg p-4">
                            <div className="flex flex-wrap gap-2">
                                {PROFILE_ADJECTIVES.map((tag) => {
                                    const isSelected = selectedTags.includes(tag);
                                    return (
                                        <button
                                            key={tag}
                                            type="button"
                                            onClick={() => toggleTag(tag)}
                                            className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                                                isSelected
                                                    ? 'bg-cyan-400 text-gray-900 border-2 border-cyan-400'
                                                    : 'bg-white/5 text-gray-400 border border-gray-700 hover:border-cyan-400/50 hover:text-gray-300'
                                            }`}
                                        >
                                            {isSelected && <Check className="w-3 h-3 inline mr-1" />}
                                            {tag}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                        <p className="text-xs text-gray-500 mt-2">
                            {selectedTags.length}/3 selected. These will appear as colored badges on your profile.
                        </p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex justify-end gap-3 pt-4 border-t border-gray-800">
                        <Button
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="border-gray-700 text-gray-300 hover:bg-gray-800"
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleSave}
                            disabled={loading || coverUploading || avatarUploading}
                            className="bg-cyan-400 hover:bg-cyan-500 text-gray-900"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Saving...
                                </>
                            ) : (
                                'Save Changes'
                            )}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
