/**
 * StringCreationModal Component
 * 
 * Modal for creating a String from a detected "string moment" in conversation.
 * Emphasizes CONNECTION (finding others who relate) over advice-seeking.
 */

import React, { useState, useCallback } from 'react';
import { X, Sparkles, Plus, Check, Loader2, ExternalLink, Link } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { StringMoment } from '../types/multiVoice';
import {
    StringMomentData,
    createStringFromMoment
} from '../lib/stringMomentService';
import { toast } from 'sonner';

// Support both StringMoment (type) and StringMomentData (service) interfaces
interface StringCreationModalProps {
    isOpen: boolean;
    // Accept either StringMoment or StringMomentData
    momentData?: StringMomentData;
    stringMoment?: StringMoment;
    userId: string;
    onClose: () => void;
    onSuccess?: (stringId: string) => void;
    // Alternative simpler callbacks
    onConfirm?: (edits: { title?: string; tags?: string[]; additionalThought?: string }) => void;
    onDismiss?: () => void;
    // Navigate to view string within the app (instead of opening new tab)
    onViewString?: (stringId: string) => void;
}

export function StringCreationModal({
    isOpen,
    momentData,
    stringMoment,
    userId,
    onClose,
    onSuccess,
    onConfirm,
    onDismiss,
    onViewString
}: StringCreationModalProps) {
    // Normalize data from either input
    const data = momentData || (stringMoment ? {
        suggestedTitle: stringMoment.suggestedTitle || '',
        tags: stringMoment.tags || [],
        triggerQuote: stringMoment.triggerQuote || '',
        ownerPersonaId: stringMoment.ownerPersonaId || 'kai',
        ownerPersonaName: stringMoment.ownerPersonaId || 'Kai',
        connectionAngle: stringMoment.connectionAngle || null,
        conversationContext: []
    } : null);

    // Editable state
    const [title, setTitle] = useState(data?.suggestedTitle || '');
    const [tags, setTags] = useState<string[]>(data?.tags || []);
    const [additionalThought, setAdditionalThought] = useState('');
    const [newTag, setNewTag] = useState('');

    // UI state
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [successState, setSuccessState] = useState<{ stringId: string } | null>(null);

    // Get connection angle from either source
    const connectionAngle = stringMoment?.connectionAngle ||
        (data as any)?.connectionAngle ||
        "Find others who've been exactly here";

    // Add a new tag
    const handleAddTag = useCallback(() => {
        if (!newTag.trim()) return;

        const formattedTag = newTag.startsWith('#') ? newTag : `#${newTag}`;
        if (!tags.includes(formattedTag)) {
            setTags(prev => [...prev, formattedTag]);
        }
        setNewTag('');
    }, [newTag, tags]);

    // Remove a tag
    const handleRemoveTag = useCallback((tagToRemove: string) => {
        setTags(prev => prev.filter(t => t !== tagToRemove));
    }, []);

    // Handle form submission
    const handleSubmit = useCallback(async () => {
        if (!title.trim() || title.length < 3) {
            toast.error('Title must be at least 3 characters');
            return;
        }

        // If simple callback provided, use it
        if (onConfirm) {
            onConfirm({
                title: title.trim(),
                tags: tags.length > 0 ? tags : undefined,
                additionalThought: additionalThought.trim() || undefined
            });
            return;
        }

        // Otherwise use the service
        if (!momentData) {
            toast.error('Missing moment data');
            return;
        }

        setIsSubmitting(true);

        try {
            const result = await createStringFromMoment(
                userId,
                momentData,
                {
                    title: title.trim(),
                    tags,
                    additionalThought: additionalThought.trim() || undefined
                }
            );

            if (result.success && result.stringId) {
                setSuccessState({ stringId: result.stringId });
                onSuccess?.(result.stringId);
            } else {
                toast.error(result.error || 'Failed to create string');
            }
        } catch (error) {
            console.error('Error creating string:', error);
            toast.error('Something went wrong');
        } finally {
            setIsSubmitting(false);
        }
    }, [title, tags, additionalThought, userId, momentData, onSuccess, onConfirm]);

    // Handle key press for tag input
    const handleTagKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleAddTag();
        }
    };

    // Handle close
    const handleClose = () => {
        if (onDismiss) {
            onDismiss();
        } else {
            onClose();
        }
    };

    if (!isOpen || !data) return null;

    // Success state
    if (successState) {
        return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center">
                {/* Backdrop */}
                <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={handleClose} />

                {/* Modal */}
                <div className="relative bg-gradient-to-br from-gray-900 via-gray-900 to-gray-800 border border-white/10 rounded-2xl p-8 max-w-md w-full mx-4 shadow-2xl">
                    {/* Subtle glow effect */}
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-cyan-500/5 to-purple-500/5 pointer-events-none" />

                    <div className="relative text-center py-6">
                        {/* Success icon with animation */}
                        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center shadow-lg shadow-cyan-500/30 animate-pulse">
                            <Check className="w-10 h-10 text-white" />
                        </div>

                        <h3 className="text-2xl font-bold text-white mb-3">
                            You're connected! 🔗
                        </h3>
                        <p className="text-gray-400 mb-8 text-lg">
                            Others who relate can now find you.
                        </p>

                        <div className="flex gap-4 justify-center">
                            <Button
                                onClick={handleClose}
                                variant="ghost"
                                className="text-gray-400 hover:text-white px-6 py-3 text-base"
                            >
                                Continue Chatting
                            </Button>
                            <Button
                                onClick={() => {
                                    if (onViewString) {
                                        // Navigate within the app
                                        onViewString(successState.stringId);
                                        handleClose();
                                    } else {
                                        // Fallback to external link
                                        window.open(`/strings/${successState.stringId}`, '_blank');
                                    }
                                }}
                                className="bg-gradient-to-r from-cyan-500 to-blue-500 text-white px-6 py-3 text-base shadow-lg shadow-cyan-500/20 hover:shadow-cyan-500/40 transition-shadow"
                            >
                                <Link className="w-4 h-4 mr-2" />
                                View String
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />

            {/* Modal - ensure it's above backdrop and can receive input */}
            <div
                className="relative z-10 bg-gray-900 border border-white/10 rounded-2xl max-w-lg w-full mx-4 shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
            >
                {/* Close button */}
                <button
                    onClick={handleClose}
                    className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors z-10"
                >
                    <X className="w-5 h-5" />
                </button>

                {/* Content */}
                <div className="p-6 space-y-5">

                    {/* Connection framing - THE KEY PART */}
                    <div className="flex items-start gap-3 p-4 bg-gray-800 rounded-xl border border-cyan-500/20">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center flex-shrink-0">
                            <Link className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <p className="text-gray-200 text-sm leading-relaxed">
                                {connectionAngle}
                            </p>
                            <p className="text-gray-500 text-xs mt-1">
                                Not asking for advice — finding your people.
                            </p>
                        </div>
                    </div>

                    {/* Trigger Quote */}
                    {data.triggerQuote && (
                        <div>
                            <label className="block text-sm text-gray-400 mb-2">
                                What you said
                            </label>
                            <blockquote className="border-l-4 border-cyan-500 pl-4 py-2 bg-white/5 rounded-r-lg">
                                <p className="text-gray-200 italic">
                                    "{data.triggerQuote}"
                                </p>
                            </blockquote>
                        </div>
                    )}

                    {/* Editable Title */}
                    <div>
                        <label className="block text-sm text-gray-400 mb-2">
                            Give it a title (what's the tension?)
                        </label>
                        <Input
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="What's the tension in one line?"
                            className="bg-gray-800 border-gray-700 text-white placeholder:text-gray-500 focus:border-cyan-500"
                            maxLength={100}
                        />
                    </div>

                    {/* Editable Tags */}
                    <div>
                        <label className="block text-sm text-gray-400 mb-2">
                            Tags (helps others find this)
                        </label>
                        <div className="flex flex-wrap gap-2 mb-2">
                            {tags.map((tag, i) => (
                                <button
                                    key={i}
                                    onClick={() => handleRemoveTag(tag)}
                                    className="text-sm bg-gray-800 text-gray-200 px-3 py-1 rounded-full hover:bg-red-500/20 hover:text-red-300 transition-colors flex items-center gap-1"
                                >
                                    {tag}
                                    <span className="text-gray-500 hover:text-red-300">×</span>
                                </button>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <Input
                                value={newTag}
                                onChange={(e) => setNewTag(e.target.value)}
                                onKeyPress={handleTagKeyPress}
                                placeholder="Add a tag..."
                                className="flex-1 bg-gray-800 border-gray-700 text-white placeholder:text-gray-500 text-sm focus:border-cyan-500"
                            />
                            <Button
                                onClick={handleAddTag}
                                disabled={!newTag.trim()}
                                variant="ghost"
                                className="text-cyan-400 hover:text-cyan-300 hover:bg-cyan-400/10"
                            >
                                <Plus className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>

                    {/* Additional Thought - with anonymity encouragement */}
                    <div>
                        <label className="block text-sm text-gray-400 mb-2">
                            Share what's really on your mind
                        </label>
                        <textarea
                            value={additionalThought}
                            onChange={(e) => setAdditionalThought(e.target.value)}
                            placeholder="This is completely anonymous — be honest, be real..."
                            className="w-full bg-gray-800/50 border border-gray-700/50 rounded-xl p-4 text-white placeholder:text-gray-500 resize-none h-24 focus:outline-none focus:border-cyan-500/50 focus:bg-gray-800/70 transition-all"
                            maxLength={500}
                        />
                    </div>

                    {/* Anonymity assurance - prominent banner */}
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r from-emerald-500/10 to-cyan-500/10 border border-emerald-500/20">
                        <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                            <span className="text-sm">🔒</span>
                        </div>
                        <div>
                            <p className="text-emerald-400 text-sm font-medium">
                                100% Anonymous
                            </p>
                            <p className="text-gray-400 text-xs">
                                Feel free to share openly — no one will ever know it's you.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="border-t border-white/10 px-6 py-4 flex justify-end gap-3">
                    <Button
                        onClick={handleClose}
                        variant="ghost"
                        disabled={isSubmitting}
                        className="text-gray-400 hover:text-white"
                    >
                        Not now
                    </Button>
                    <Button
                        onClick={handleSubmit}
                        disabled={isSubmitting || title.trim().length < 3}
                        className="bg-gradient-to-r from-cyan-500 to-blue-500 text-white px-6"
                    >
                        {isSubmitting ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Connecting...
                            </>
                        ) : (
                            <>
                                <Link className="w-4 h-4 mr-2" />
                                Find others who relate
                            </>
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
}

export default StringCreationModal;
