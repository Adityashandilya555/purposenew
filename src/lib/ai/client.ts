/**
 * AI Client Configuration
 * 
 * Centralized Gemini AI client setup.
 */

import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize the Gemini client
const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

if (!apiKey) {
    console.warn('VITE_GEMINI_API_KEY is not set. AI features will not work.');
}

export const genAI = new GoogleGenerativeAI(apiKey || '');

// Model configurations
export const MODELS = {
    // Main text generation model
    PRO: 'gemini-2.0-flash',

    // Embedding model for semantic search
    EMBEDDING: 'text-embedding-004',

    // Flash model for faster responses (same as PRO currently)
    FLASH: 'gemini-2.0-flash',
} as const;

export type ModelType = keyof typeof MODELS;
