/**
 * PersonaTab.tsx
 * 
 * Main PersonaTab component that shows a grid of AI personas.
 * Clicking a persona opens a full-page chat interface.
 */

import { useState } from 'react';
import { PersonaGrid } from '../personas/PersonaGrid';
import { PersonaChat } from '../personas/PersonaChat';
import { Persona } from '../../types/persona';
import '../../styles/native-overrides.css';
import '../../types/telegram.d';

// Mock persona data (will be replaced by API)
const MOCK_PERSONAS: Persona[] = [
    {
        id: '1',
        name: 'Atlas',
        tagline: 'Your Personal Travel Guide',
        description: 'I help you discover amazing destinations, plan trips, and find hidden gems around the world.',
        image_url: 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=800&auto=format&fit=crop',
        character_type: 'travel',
        is_active: true,
        display_order: 1,
        traits: ['Adventurous', 'Knowledgeable', 'Friendly', 'Detail-oriented'],
    },
    {
        id: '2',
        name: 'Foody',
        tagline: 'Culinary Explorer & Food Critic',
        description: 'From street food to fine dining, I\'ll help you discover delicious experiences everywhere.',
        image_url: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&auto=format&fit=crop',
        character_type: 'food',
        is_active: true,
        display_order: 2,
        traits: ['Passionate', 'Descriptive', 'Inclusive', 'Adventurous'],
    },
    {
        id: '3',
        name: 'Cinemax',
        tagline: 'Movie Buff & Entertainment Guide',
        description: 'Your personal film critic ready to help you find your next favorite movie.',
        image_url: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800&auto=format&fit=crop',
        character_type: 'movies',
        is_active: true,
        display_order: 3,
        traits: ['Enthusiastic', 'Knowledgeable', 'No-spoilers', 'Eclectic'],
    },
];

type ViewMode = 'grid' | 'chat';

export function PersonaTab() {
    const [viewMode, setViewMode] = useState<ViewMode>('grid');
    const [selectedPersona, setSelectedPersona] = useState<Persona | null>(null);
    const [isLoading] = useState(false);

    const handlePersonaSelect = (persona: Persona) => {
        setSelectedPersona(persona);
        setViewMode('chat');
    };

    const handleBackToGrid = () => {
        setViewMode('grid');
        setSelectedPersona(null);
    };

    // Show chat view if persona is selected
    if (viewMode === 'chat' && selectedPersona) {
        return (
            <PersonaChat
                persona={selectedPersona}
                onBack={handleBackToGrid}
            />
        );
    }

    // Show persona grid
    return (
        <PersonaGrid
            personas={MOCK_PERSONAS}
            isLoading={isLoading}
            onPersonaSelect={handlePersonaSelect}
        />
    );
}

export default PersonaTab;
