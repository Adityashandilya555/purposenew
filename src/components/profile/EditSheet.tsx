/**
 * EditSheet.tsx
 * 
 * Native-Grade slide-up edit sheet for Telegram Mini App.
 * Uses Telegram theme CSS variables for consistent theming.
 * Implements FIFO trait rotation logic (max 3 traits).
 */

import { useState, useEffect, useRef } from 'react';
import { X, Loader2 } from 'lucide-react';
import '../../styles/native-overrides.css';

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

    // Reset form data when sheet opens (not on every render)
    useEffect(() => {
        if (open) {
            setName(initialData.name);
            setYear(initialData.year);
            setTraits(initialData.traits);
            setAbout(initialData.about);
            setImageFile(null);
            setImagePreview(null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]); // Only depend on 'open' - initialData is read when sheet opens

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

    // Handle Trait selection with toggle behavior (max 3)
    const handleTraitClick = (trait: string) => {
        triggerHaptic();

        // If already selected, deselect it
        if (traits.includes(trait)) {
            setTraits(traits.filter(t => t !== trait));
            return;
        }

        // If not selected and we have room, add it
        if (traits.length < 3) {
            setTraits([...traits, trait]);
        }
        // If at max (3), do nothing - user must deselect one first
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
            className="native-edit-sheet-backdrop"
            onClick={handleBackdropClick}
        >
            <div
                className="native-edit-sheet"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="native-edit-sheet-header">
                    <h2 className="native-edit-sheet-title">Edit Profile</h2>
                    <button
                        onClick={onClose}
                        style={{
                            padding: '8px',
                            borderRadius: '50%',
                            border: 'none',
                            background: 'var(--tg-theme-secondary-bg-color)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <X style={{ width: '20px', height: '20px', color: 'var(--tg-theme-hint-color)' }} />
                    </button>
                </div>

                {/* Name Field */}
                <div className="native-edit-field">
                    <label className="native-edit-label">Name</label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="native-edit-input"
                        placeholder="Enter your name"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="words"
                        spellCheck={false}
                        readOnly={false}
                        inputMode="text"
                        style={{
                            WebkitUserSelect: 'text',
                            userSelect: 'text',
                        }}
                    />
                </div>

                {/* Year Field */}
                <div className="native-edit-field">
                    <label className="native-edit-label">Year</label>
                    <div className="native-pill-grid">
                        {yearOptions.map((yearOption) => (
                            <button
                                key={yearOption}
                                onClick={() => handleYearClick(yearOption)}
                                className={`native-pill-option ${year === yearOption ? 'native-pill-option--active' : ''}`}
                            >
                                {yearOption}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Traits Field */}
                <div className="native-edit-field">
                    <label className="native-edit-label">Traits (select up to 3)</label>
                    <div className="native-pill-grid">
                        {availableTraits.map((trait) => {
                            const isActive = traits.includes(trait);
                            return (
                                <button
                                    key={trait}
                                    onClick={() => handleTraitClick(trait)}
                                    className={`native-pill-option ${isActive ? 'native-pill-option--active' : ''}`}
                                >
                                    {trait}
                                </button>
                            );
                        })}
                    </div>
                    <p style={{ fontSize: '12px', color: 'var(--tg-theme-hint-color)', marginTop: '8px' }}>
                        {traits.length}/3 selected. Tap to select or deselect.
                    </p>
                </div>

                {/* About Field */}
                <div className="native-edit-field">
                    <label className="native-edit-label">About</label>
                    <textarea
                        value={about}
                        onChange={(e) => setAbout(e.target.value)}
                        rows={3}
                        className="native-edit-textarea"
                        placeholder="Tell us about yourself..."
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck={false}
                        readOnly={false}
                        inputMode="text"
                        style={{
                            WebkitUserSelect: 'text',
                            userSelect: 'text',
                        }}
                    />
                </div>

                {/* Image Upload Field */}
                <div className="native-edit-field">
                    <label className="native-edit-label">Profile Image</label>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleImageChange}
                        className="native-edit-input"
                        style={{ padding: '10px' }}
                    />
                    {imagePreview && (
                        <div style={{ marginTop: '8px' }}>
                            <img
                                src={imagePreview}
                                alt="Preview"
                                style={{
                                    width: '80px',
                                    height: '80px',
                                    objectFit: 'cover',
                                    borderRadius: '12px',
                                }}
                            />
                        </div>
                    )}
                </div>

                {/* Save Button */}
                <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="native-save-btn"
                >
                    {saving ? (
                        <>
                            <Loader2 style={{ width: '18px', height: '18px', animation: 'spin 1s linear infinite' }} />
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
