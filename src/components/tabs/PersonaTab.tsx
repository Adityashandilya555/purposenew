/**
 * PersonaTab.tsx
 * 
 * Main PersonaTab component that shows a grid of AI personas.
 * Clicking a persona opens a full-page chat interface.
 */

import { useState } from 'react';
import { PersonaGrid } from '../personas/PersonaGrid';
import { PersonaChat } from '../personas/PersonaChat';
import { usePersonas } from '../../hooks/usePersonas';
import { Persona } from '../../types/persona';
import '../../styles/native-overrides.css';
import '../../types/telegram.d';

type ViewMode = 'grid' | 'chat';

// Environment flag for using mock vs real API
// Default: use real backend API (set VITE_USE_MOCK_API=true to use mock data)
const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API === 'true';

export function PersonaTab() {
    const [viewMode, setViewMode] = useState<ViewMode>('grid');
    const [selectedPersona, setSelectedPersona] = useState<Persona | null>(null);

    // Use the usePersonas hook with mock fallback
    const { personas, loading, error, refresh } = usePersonas(USE_MOCK_API);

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
                useMock={USE_MOCK_API}
            />
        );
    }

    // Show error state
    if (error && personas.length === 0) {
        return (
            <div className="persona-error">
                <p>Failed to load personas</p>
                <button onClick={refresh}>Retry</button>
            </div>
        );
    }

    // Show persona grid
    return (
        <PersonaGrid
            personas={personas}
            isLoading={loading}
            onPersonaSelect={handlePersonaSelect}
            onRefresh={refresh}
        />
    );
}

export default PersonaTab;
