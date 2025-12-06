import { useState, useRef } from 'react';
import { Camera, Loader2, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { compressImage, uploadImage, isImageFile, validateImageSize } from '../../lib/imageUtils';
import { toast } from 'sonner';
import { Button } from '../ui/button';

interface ProfilePictureUploadProps {
    userId: string;
    currentAvatarUrl?: string;
    onUploadComplete: (url: string) => void;
}

export function ProfilePictureUpload({
    userId,
    currentAvatarUrl,
    onUploadComplete,
}: ProfilePictureUploadProps) {
    const [preview, setPreview] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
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

        setSelectedFile(file);

        // Create preview
        const reader = new FileReader();
        reader.onloadend = () => {
            setPreview(reader.result as string);
        };
        reader.readAsDataURL(file);
    };

    const handleUpload = async () => {
        if (!selectedFile) return;

        try {
            setUploading(true);

            // Compress image (400x400 for avatar)
            const compressedFile = await compressImage(selectedFile, 400, 400, 0.85);

            // Upload to storage
            const timestamp = Date.now();
            const filePath = `${userId}/${timestamp}.jpg`;
            const avatarUrl = await uploadImage(compressedFile, 'avatars', filePath);

            // Update profile
            const { error } = await supabase
                .from('profiles')
                .update({ avatar_url: avatarUrl })
                .eq('id', userId);

            if (error) throw error;

            toast.success('Profile picture updated!');
            onUploadComplete(avatarUrl);
            setPreview(null);
            setSelectedFile(null);
        } catch (error: any) {
            console.error('Upload error:', error);
            toast.error('Failed to upload: ' + error.message);
        } finally {
            setUploading(false);
        }
    };

    const handleCancel = () => {
        setPreview(null);
        setSelectedFile(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const triggerFileInput = () => {
        fileInputRef.current?.click();
    };

    return (
        <div className="relative">
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
            />

            {/* Avatar Display */}
            <div className="relative group">
                {preview ? (
                    <img
                        src={preview}
                        alt="Preview"
                        className="w-24 h-24 rounded-xl object-cover shadow-xl"
                    />
                ) : currentAvatarUrl ? (
                    <img
                        src={currentAvatarUrl}
                        alt="Avatar"
                        className="w-24 h-24 rounded-xl object-cover shadow-xl"
                    />
                ) : (
                    <div className="w-24 h-24 rounded-xl bg-gradient-to-br from-cyan-400 to-cyan-600 flex items-center justify-center text-gray-900 text-3xl shadow-xl">
                        <Camera className="w-8 h-8" />
                    </div>
                )}

                {/* Upload Button Overlay */}
                {!preview && (
                    <button
                        onClick={triggerFileInput}
                        className="absolute inset-0 bg-black/50 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                    >
                        <Camera className="w-8 h-8 text-white" />
                    </button>
                )}
            </div>

            {/* Action Buttons for Preview */}
            {preview && (
                <div className="mt-3 flex gap-2">
                    <Button
                        onClick={handleUpload}
                        disabled={uploading}
                        className="bg-cyan-400 hover:bg-cyan-500 text-gray-900 flex-1"
                        size="sm"
                    >
                        {uploading ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Uploading...
                            </>
                        ) : (
                            'Upload'
                        )}
                    </Button>
                    <Button
                        onClick={handleCancel}
                        disabled={uploading}
                        variant="outline"
                        className="border-white/10 text-gray-300 hover:bg-white/5"
                        size="sm"
                    >
                        <X className="w-4 h-4" />
                    </Button>
                </div>
            )}
        </div>
    );
}
