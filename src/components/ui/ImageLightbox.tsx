/**
 * ImageLightbox Component
 * 
 * A beautiful modal lightbox for viewing full-size images.
 * Click on avatar or image to open, click outside or X to close.
 */

import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ImageLightboxProps {
    isOpen: boolean;
    imageUrl: string;
    altText?: string;
    personaName?: string;
    onClose: () => void;
}

export function ImageLightbox({
    isOpen,
    imageUrl,
    altText = "Image",
    personaName,
    onClose
}: ImageLightboxProps) {
    // Handle ESC key to close
    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };

        if (isOpen) {
            document.addEventListener('keydown', handleEsc);
            document.body.style.overflow = 'hidden';
        }

        return () => {
            document.removeEventListener('keydown', handleEsc);
            document.body.style.overflow = 'unset';
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center animate-in fade-in duration-200"
            onClick={onClose}
        >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/80 backdrop-blur-md" />

            {/* Content */}
            <div
                className="relative z-10 max-w-lg w-full mx-4 animate-in zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Close button */}
                <button
                    onClick={onClose}
                    className="absolute -top-12 right-0 p-2 text-white/70 hover:text-white transition-colors"
                    aria-label="Close"
                >
                    <X className="w-6 h-6" />
                </button>

                {/* Image container */}
                <div className="bg-gradient-to-br from-gray-900 to-black rounded-3xl overflow-hidden shadow-2xl border border-white/10">
                    {/* Image */}
                    <div className="aspect-square relative">
                        <img
                            src={imageUrl}
                            alt={altText}
                            className="w-full h-full object-cover"
                        />

                        {/* Gradient overlay at bottom */}
                        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 to-transparent" />
                    </div>

                    {/* Name/caption */}
                    {personaName && (
                        <div className="px-6 py-4 text-center">
                            <h3 className="text-xl font-semibold text-white">{personaName}</h3>
                            <p className="text-gray-400 text-sm mt-1">Your guide</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default ImageLightbox;
