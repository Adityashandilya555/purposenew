/**
 * usePersonas Hook
 * Fetches and manages persona data from the backend API
 */

import { useState, useEffect, useCallback } from 'react';
import { Persona } from '../types/persona';
import { fetchPersonas } from '../services/api';

interface UsePersonasResult {
    personas: Persona[];
    loading: boolean;
    error: string | null;
    refresh: () => Promise<void>;
}

// Mock data for development/fallback
const MOCK_PERSONAS: Persona[] = [
    {
        id: 'atlas',
        name: 'Atlas',
        tagline: 'Your Personal Travel Companion',
        description: 'AI-powered travel expert ready to help you plan the perfect trip.',
        image_url: 'https://images.unsplash.com/photo-1488085061387-422e29b40080?w=800',
        character_type: 'travel',
        traits: ['adventurous', 'knowledgeable', 'helpful'],
        is_active: true,
        display_order: 1,
    },
    {
        id: 'foody',
        name: 'Foody',
        tagline: 'Your Culinary Guide & Recipe Expert',
        description: 'Personal chef and food critic rolled into one.',
        image_url: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800',
        character_type: 'food',
        traits: ['passionate', 'playful', 'encouraging'],
        is_active: true,
        display_order: 2,
    },
    {
        id: 'cinemax',
        name: 'Cinemax',
        tagline: 'Your Entertainment Expert & Movie Buff',
        description: 'Guide for movies, TV shows, and entertainment.',
        image_url: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800',
        character_type: 'movies',
        traits: ['charismatic', 'opinionated', 'entertaining'],
        is_active: true,
        display_order: 3,
    },
];

export function usePersonas(useMock = false): UsePersonasResult {
    const [personas, setPersonas] = useState<Persona[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadPersonas = useCallback(async () => {
        setLoading(true);
        setError(null);

        try {
            if (useMock) {
                // Use mock data
                await new Promise((resolve) => setTimeout(resolve, 500));
                setPersonas(MOCK_PERSONAS);
            } else {
                // Fetch from API
                const data = await fetchPersonas();
                setPersonas(data);
            }
        } catch (err) {
            console.error('Failed to fetch personas:', err);
            setError(err instanceof Error ? err.message : 'Failed to load personas');
            // Fallback to mock data on error
            setPersonas(MOCK_PERSONAS);
        } finally {
            setLoading(false);
        }
    }, [useMock]);

    useEffect(() => {
        loadPersonas();
    }, [loadPersonas]);

    return {
        personas,
        loading,
        error,
        refresh: loadPersonas,
    };
}

export default usePersonas;
