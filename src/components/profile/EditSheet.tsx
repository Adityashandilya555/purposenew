import { useState, useEffect, useRef } from 'react';
import { X, Loader2 } from 'lucide-react';

// CSS Variables matching the HTML reference design
const CSS_VARS = {
    accent: '#2aabee',
    text: '#0f172a',
    muted: '#6b7280',
    border: '#e5e7eb',
    bg: '#f3f4f6',
};

interface EditSheetProps {
    open: boolean;
    onClose: () => void;
    onSave: (data: {
        name: string;
        year: string;
        traits: string[];
        about: string;
        imageFile?: File;
    }) => Promise<void>;
    initialData: {
        name: string;
        year: string;
        traits: string[];
        about: string;
    };
    availableTraits: string[];
    yearOptions: string[];
}

export function EditSheet({
    open,
    onClose,
    onSave,
    initialData,
    availableTraits,
    yearOptions,
}: EditSheetProps) {
    const [name, setName] = useState(initialData.name);
    const [year, setYear] = useState(initialData.year);
    const [traits, setTraits] = useState<string[]>(initialData.traits);
    const [about, setAbout] = useState(initialData.about);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);

    // Reset form data when opened
    useEffect(() => {
        if (open) {
            setName(initialData.name);
            setYear(initialData.year);
            setTraits(initialData.traits);
            setAbout(initialData.about);
            setImageFile(null);
            setImagePreview(null);
        }
    }, [open, initialData]);

    // Haptic feedback helper
    const triggerHaptic = () => {
        try {
            window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('light');
        } catch (e) {
            // Haptic not available
        }
    };

    // Handle Year selection (single-select)
    const handleYearClick = (selectedYear: string) => {
        triggerHaptic();
        setYear(selectedYear);
    };

    // Handle Trait selection with FIFO rotation (max 3)
    const handleTraitClick = (trait: string) => {
        triggerHaptic();

        // If already selected, do nothing (can't deselect in FIFO mode)
        if (traits.includes(trait)) return;

        if (traits.length >= 3) {
            // Remove oldest (first in array), add new at end
            setTraits([...traits.slice(1), trait]);
        } else {
            setTraits([...traits, trait]);
        }
    };

    // Handle Image selection
    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setImageFile(file);

        // Create preview
        const reader = new FileReader();
        reader.onload = () => setImagePreview(reader.result as string);
        reader.readAsDataURL(file);
    };

    // Handle Save
    const handleSave = async () => {
        setSaving(true);
        try {
            await onSave({
                name,
                year,
                traits,
                about,
                imageFile: imageFile || undefined,
            });
        } finally {
            setSaving(false);
        }
    };

    // Handle backdrop click
    const handleBackdropClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            onClose();
        }
    };

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 flex items-end z-50 transition-all"
            style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
            onClick={handleBackdropClick}
        >
            <div
                className="w-full bg-white rounded-t-[28px] p-5 max-h-[85vh] overflow-y-auto shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-semibold" style={{ color: CSS_VARS.text }}>
                        Edit Profile
                    </h2>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-full hover:bg-gray-100 transition-colors"
                    >
                        <X className="w-5 h-5" style={{ color: CSS_VARS.muted }} />
                    </button>
                </div>

                {/* Name Field */}
                <div className="mb-4">
                    <label
                        className="text-xs block mb-2"
                        style={{ color: CSS_VARS.muted }}
                    >
                        Name
                    </label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full p-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-400"
                        style={{
                            border: `1px solid ${CSS_VARS.border}`,
                            fontFamily: 'inherit'
                        }}
                    />
                </div>

                {/* Year Field */}
                <div className="mb-4">
                    <label
                        className="text-xs block mb-2"
                        style={{ color: CSS_VARS.muted }}
                    >
                        Year
                    </label>
                    <div className="flex gap-2.5 flex-wrap">
                        {yearOptions.map((yearOption) => (
                            <button
                                key={yearOption}
                                onClick={() => handleYearClick(yearOption)}
                                className="px-4 py-2 rounded-full text-[13px] font-semibold cursor-pointer select-none transition-all"
                                style={{
                                    backgroundColor: year === yearOption ? CSS_VARS.accent : '#f9fafb',
                                    color: year === yearOption ? 'white' : CSS_VARS.text,
                                    border: `1px solid ${year === yearOption ? CSS_VARS.accent : CSS_VARS.border}`,
                                }}
                            >
                                {yearOption}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Traits Field */}
                <div className="mb-4">
                    <label
                        className="text-xs block mb-2"
                        style={{ color: CSS_VARS.muted }}
                    >
                        Traits (select up to 3)
                    </label>
                    <div className="flex gap-2 flex-wrap">
                        {availableTraits.map((trait) => {
                            const isActive = traits.includes(trait);
                            return (
                                <button
                                    key={trait}
                                    onClick={() => handleTraitClick(trait)}
                                    className="px-4 py-2 rounded-full text-[13px] font-semibold cursor-pointer select-none transition-all"
                                    style={{
                                        backgroundColor: isActive ? CSS_VARS.accent : '#f9fafb',
                                        color: isActive ? 'white' : CSS_VARS.text,
                                        border: `1px solid ${isActive ? CSS_VARS.accent : CSS_VARS.border}`,
                                    }}
                                >
                                    {trait}
                                </button>
                            );
                        })}
                    </div>
                    <p className="text-xs mt-2" style={{ color: CSS_VARS.muted }}>
                        {traits.length}/3 selected. Selecting more will replace the oldest.
                    </p>
                </div>

                {/* About Field */}
                <div className="mb-4">
                    <label
                        className="text-xs block mb-2"
                        style={{ color: CSS_VARS.muted }}
                    >
                        About
                    </label>
                    <textarea
                        value={about}
                        onChange={(e) => setAbout(e.target.value)}
                        rows={3}
                        className="w-full p-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-400 resize-none"
                        style={{
                            border: `1px solid ${CSS_VARS.border}`,
                            fontFamily: 'inherit'
                        }}
                    />
                </div>

                {/* Image Upload Field */}
                <div className="mb-4">
                    <label
                        className="text-xs block mb-2"
                        style={{ color: CSS_VARS.muted }}
                    >
                        Profile Image
                    </label>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleImageChange}
                        className="w-full p-3 rounded-xl"
                        style={{
                            border: `1px solid ${CSS_VARS.border}`,
                        }}
                    />
                    {imagePreview && (
                        <div className="mt-2">
                            <img
                                src={imagePreview}
                                alt="Preview"
                                className="w-20 h-20 object-cover rounded-xl"
                            />
                        </div>
                    )}
                </div>

                {/* Save Button */}
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="w-full py-3.5 rounded-2xl font-bold text-white mt-3 transition-opacity hover:opacity-90 disabled:opacity-50 flex items-center justify-center"
                    style={{
                        backgroundColor: CSS_VARS.accent,
                        border: 'none'
                    }}
                >
                    {saving ? (
                        <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Saving...
                        </>
                    ) : (
                        'Save'
                    )}
                </button>
            </div>
        </div>
    );
}

export default EditSheet;
