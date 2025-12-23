/**
 * StringEditor Component
 * 
 * Modal for creating a string from detected conversation moments.
 * Pre-fills with exact user quotes and allows editing before posting.
 */

import React, { useState } from 'react';
import { X } from 'lucide-react';

interface StringEditorProps {
    originalQuotes: string[];
    whoRelates: string;
    suggestedTopicTags: string[];
    suggestedExperienceTags: string[];
    onSubmit: (content: string, tags: string[]) => void;
    onCancel: () => void;
}

export const StringEditor: React.FC<StringEditorProps> = ({
    originalQuotes,
    whoRelates,
    suggestedTopicTags,
    suggestedExperienceTags,
    onSubmit,
    onCancel
}) => {
    // Pre-fill with user's own words
    const [content, setContent] = useState(originalQuotes.join('\n\n'));
    const [selectedTags, setSelectedTags] = useState<string[]>([
        ...suggestedTopicTags.slice(0, 2),
        ...suggestedExperienceTags.slice(0, 3)
    ]);
    const [customTag, setCustomTag] = useState('');

    const allSuggestedTags = [...suggestedTopicTags, ...suggestedExperienceTags];

    const toggleTag = (tag: string) => {
        if (selectedTags.includes(tag)) {
            setSelectedTags(selectedTags.filter(t => t !== tag));
        } else if (selectedTags.length < 5) {
            setSelectedTags([...selectedTags, tag]);
        }
    };

    const addCustomTag = () => {
        if (customTag && selectedTags.length < 5) {
            const formatted = customTag.startsWith('#') ? customTag : `#${customTag}`;
            const normalized = formatted.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9#-]/g, '');
            if (!selectedTags.includes(normalized)) {
                setSelectedTags([...selectedTags, normalized]);
            }
            setCustomTag('');
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            addCustomTag();
        }
    };

    const handleSubmit = () => {
        if (content.trim() && selectedTags.length > 0) {
            onSubmit(content.trim(), selectedTags);
        }
    };

    const isValid = content.trim().length > 0 && selectedTags.length > 0;

    return (
        <div className="bg-gray-900/95 backdrop-blur-xl rounded-2xl p-6 space-y-5 border border-white/10 shadow-2xl">
            {/* Header */}
            <div className="flex items-start justify-between">
                <div className="flex-1 pr-4">
                    <h3 className="text-lg font-semibold text-white">This feels like something worth sharing</h3>
                    <p className="text-sm text-gray-400 mt-2 leading-relaxed">
                        As your guide, I can listen and reflect — but I can't truly <em className="text-gray-300">understand</em> what you're going through the way someone who's lived it can.
                    </p>
                    <p className="text-sm text-gray-400 mt-2 leading-relaxed">
                        By sharing this <span className="text-cyan-400 font-medium">anonymously</span>, I can help connect you with <span className="text-cyan-400">{whoRelates}</span> who've been there, who get it.
                    </p>
                </div>
                <button
                    onClick={onCancel}
                    className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors flex-shrink-0"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            {/* Content editor */}
            <div>
                <label className="text-sm text-gray-400 block mb-2">
                    Your words (edit to make it yours):
                </label>
                <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className="w-full h-32 bg-gray-800/80 rounded-xl p-4 text-white resize-none
                     border border-white/10 focus:border-cyan-500 focus:outline-none
                     placeholder:text-gray-500 transition-colors"
                    placeholder="What's the insight you want to share?"
                />
                <p className="text-xs text-gray-500 mt-1">
                    Keep it real — people connect with honesty, not polish
                </p>
            </div>

            {/* Tag selection */}
            <div>
                <label className="text-sm text-gray-400 block mb-2">
                    Tags ({selectedTags.length}/5):
                </label>

                {/* Suggested tags */}
                <div className="flex flex-wrap gap-2 mb-3">
                    {allSuggestedTags.map((tag) => (
                        <button
                            key={tag}
                            onClick={() => toggleTag(tag)}
                            className={`px-3 py-1.5 rounded-full text-sm transition-all
                ${selectedTags.includes(tag)
                                    ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-500'
                                    : 'bg-gray-800 text-gray-400 border border-gray-700 hover:border-gray-500'
                                }`}
                        >
                            {tag}
                        </button>
                    ))}
                </div>

                {/* Custom tag input */}
                <div className="flex gap-2">
                    <input
                        type="text"
                        value={customTag}
                        onChange={(e) => setCustomTag(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="Add custom tag..."
                        className="flex-1 bg-gray-800/80 rounded-lg px-3 py-2 text-sm text-white
                       border border-white/10 focus:border-cyan-500 focus:outline-none
                       placeholder:text-gray-500 transition-colors"
                    />
                    <button
                        onClick={addCustomTag}
                        disabled={!customTag || selectedTags.length >= 5}
                        className="px-4 py-2 bg-gray-700 rounded-lg text-sm text-gray-300
                       hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed
                       transition-colors"
                    >
                        Add
                    </button>
                </div>
            </div>

            {/* Selected tags display */}
            {selectedTags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {selectedTags.map((tag) => (
                        <span
                            key={tag}
                            className="px-3 py-1.5 rounded-full text-sm bg-cyan-500/20 text-cyan-300
                         flex items-center gap-1 border border-cyan-500/30"
                        >
                            {tag}
                            <button
                                onClick={() => toggleTag(tag)}
                                className="ml-1 hover:text-white transition-colors"
                            >
                                ×
                            </button>
                        </span>
                    ))}
                </div>
            )}

            {/* Actions */}
            <div className="flex gap-3 pt-2">
                <button
                    onClick={onCancel}
                    className="flex-1 py-3 rounded-xl bg-gray-800 text-gray-300
                     hover:bg-gray-700 transition-colors font-medium"
                >
                    Cancel
                </button>
                <button
                    onClick={handleSubmit}
                    disabled={!isValid}
                    className="flex-1 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500
                     text-white font-medium hover:opacity-90 transition-opacity
                     disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    Create String
                </button>
            </div>
        </div>
    );
};
