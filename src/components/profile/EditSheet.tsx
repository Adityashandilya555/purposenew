/**
 * EditSheet.tsx
 * 
 * Slide-up edit sheet modal for profile editing.
 * Handles name, year (single select), traits (max 3), about, and image upload.
 */

import { useState, useEffect, useRef } from 'react';
import { X, Camera, Loader2 } from 'lucide-react';
import { HapticFeedback } from '../../lib/hapticFeedback';

// Available traits for selection
const AVAILABLE_TRAITS = [
    'Passionate', 'Driven', 'Dynamic', 'Creative', 'Analytical',
    'Leader', 'Team Player', 'Innovative', 'Strategic', 'Empathetic'
];

const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];

interface ProfileData {
    name: string;
    year: string;
    about: string;
    traits: string[];
    avatarUrl: string;
}

interface EditSheetProps {
    isOpen: boolean;
    onClose: () => void;
    profile: ProfileData;
    onSave: (data: ProfileData) => void;
    onImageUpload?: (file: File) => Promise<string>;
    uploading?: boolean;
}

export function EditSheet({
    isOpen,
    onClose,
    profile,
    onSave,
    onImageUpload,
    uploading = false
}: EditSheetProps) {
    const [name, setName] = useState(profile.name);
    const [year, setYear] = useState(profile.year);
    const [about, setAbout] = useState(profile.about);
    const [traits, setTraits] = useState<string[]>(profile.traits);
    const [localImage, setLocalImage] = useState<string | null>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Reset form when profile changes or sheet opens
    useEffect(() => {
        if (isOpen) {
            setName(profile.name);
            setYear(profile.year);
            setAbout(profile.about);
            setTraits([...profile.traits]);
            setLocalImage(null);
            setSelectedFile(null);
        }
    }, [isOpen, profile]);

    // Toggle trait selection (max 3)
    const handleTraitToggle = (trait: string) => {
        HapticFeedback.impact('light');
        if (traits.includes(trait)) {
            setTraits(traits.filter(t => t !== trait));
        } else if (traits.length < 3) {
            setTraits([...traits, trait]);
        } else {
            // Already 3 selected, do nothing (could show toast)
        }
    };

    // Year selection (single)
    const handleYearSelect = (y: string) => {
        HapticFeedback.impact('light');
        setYear(y);
    };

    // Handle image file selection
    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setSelectedFile(file);
            const reader = new FileReader();
            reader.onload = () => setLocalImage(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    // Save changes
    const handleSave = async () => {
        HapticFeedback.impact('medium');

        let avatarUrl = profile.avatarUrl;

        // Upload image if selected
        if (selectedFile && onImageUpload) {
            try {
                avatarUrl = await onImageUpload(selectedFile);
            } catch (error) {
                console.error('Image upload failed:', error);
            }
        }

        onSave({
            name,
            year,
            about,
            traits,
            avatarUrl
        });
        onClose();
    };

    if (!isOpen) return null;

    return (
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black/60 z-40 transition-opacity duration-300"
                onClick={onClose}
            />

            {/* Sheet */}
            <div
                className={`fixed bottom-0 left-0 right-0 z-50 
                    bg-[#020617] rounded-t-[28px] p-5
                    max-h-[90vh] overflow-y-auto
                    transform transition-transform duration-300 ease-out
                    ${isOpen ? 'translate-y-0' : 'translate-y-full'}`}
            >
                {/* Header */}
                <div className="flex items-center justify-between mb-5">
                    <h2 className="text-lg font-semibold text-white">Edit Profile</h2>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center
                       active:scale-95 transition-transform"
                    >
                        <X className="w-4 h-4 text-white/70" />
                    </button>
                </div>

                {/* Name Field */}
                <div className="mb-4">
                    <label className="block text-xs text-gray-400 mb-1.5">Name</label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full bg-transparent border border-white/10 rounded-[14px] 
                       px-3 py-3 text-white text-sm
                       focus:outline-none focus:border-[#2aabee]/50"
                    />
                </div>

                {/* Year Selection */}
                <div className="mb-4">
                    <label className="block text-xs text-gray-400 mb-1.5">Year</label>
                    <div className="flex flex-wrap gap-2.5">
                        {YEARS.map((y) => (
                            <button
                                key={y}
                                onClick={() => handleYearSelect(y)}
                                className={`px-4 py-2.5 rounded-full text-sm border transition-all
                           active:scale-95
                           ${year === y
                                        ? 'bg-[#2aabee]/20 border-[#2aabee] text-sky-300'
                                        : 'border-white/10 text-gray-300'
                                    }`}
                            >
                                {y}
                            </button>
                        ))}
                    </div>
                </div>

                {/* About Field */}
                <div className="mb-4">
                    <label className="block text-xs text-gray-400 mb-1.5">About</label>
                    <textarea
                        value={about}
                        onChange={(e) => setAbout(e.target.value)}
                        rows={4}
                        className="w-full bg-transparent border border-white/10 rounded-[14px] 
                       px-3 py-3 text-white text-sm resize-none
                       focus:outline-none focus:border-[#2aabee]/50"
                    />
                </div>

                {/* Traits Selection */}
                <div className="mb-4">
                    <label className="block text-xs text-gray-400 mb-1.5">
                        Tags / Traits <span className="text-gray-500">(select up to 3)</span>
                    </label>
                    <div className="flex flex-wrap gap-2.5">
                        {AVAILABLE_TRAITS.map((trait) => (
                            <button
                                key={trait}
                                onClick={() => handleTraitToggle(trait)}
                                className={`px-4 py-2.5 rounded-full text-sm border transition-all
                           active:scale-95
                           ${traits.includes(trait)
                                        ? 'bg-[#2aabee]/20 border-[#2aabee] text-sky-300'
                                        : 'border-white/10 text-gray-300'
                                    }`}
                            >
                                {trait}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Profile Image */}
                <div className="mb-5">
                    <label className="block text-xs text-gray-400 mb-1.5">Profile Image</label>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="hidden"
                    />
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full border border-white/10 border-dashed rounded-[14px] 
                       py-4 flex items-center justify-center gap-2
                       text-gray-400 text-sm
                       active:scale-[0.98] transition-transform"
                    >
                        {localImage ? (
                            <img src={localImage} alt="Preview" className="w-10 h-10 rounded-lg object-cover" />
                        ) : (
                            <Camera className="w-5 h-5" />
                        )}
                        <span>{localImage ? 'Change Image' : 'Choose Image'}</span>
                    </button>
                </div>

                {/* Save Button */}
                <button
                    onClick={handleSave}
                    disabled={uploading}
                    className="w-full py-3.5 rounded-2xl bg-[#2aabee] text-white font-bold text-[15px]
                     active:scale-[0.98] transition-transform
                     disabled:opacity-50"
                >
                    {uploading ? (
                        <span className="flex items-center justify-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Saving...
                        </span>
                    ) : (
                        'Save Changes'
                    )}
                </button>
            </div>
        </>
    );
}

export default EditSheet;
