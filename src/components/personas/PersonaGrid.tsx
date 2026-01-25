/**
 * PersonaGrid.tsx
 * 
 * Responsive grid of persona cards.
 * Supports loading states and empty states.
 */

import { Persona } from '../../types/persona';
import { PersonaCard } from './PersonaCard';
import '../../styles/persona-grid.css';

interface PersonaGridProps {
    personas: Persona[];
    isLoading: boolean;
    onPersonaSelect: (persona: Persona) => void;
    onRefresh?: () => void;
}

function SkeletonCard() {
    return <div className="persona-skeleton" />;
}

export function PersonaGrid({ personas, isLoading, onPersonaSelect, onRefresh }: PersonaGridProps) {
    // Loading state
    if (isLoading) {
        return (
            <div className="native-profile-container">
                <div className="persona-grid-header">
                    <h1 className="persona-grid-title">AI Personas</h1>
                    <p className="persona-grid-subtitle">Choose a character to chat with</p>
                </div>
                <div className="persona-grid">
                    {[1, 2, 3, 4].map((i) => (
                        <SkeletonCard key={i} />
                    ))}
                </div>
            </div>
        );
    }

    // Empty state
    if (personas.length === 0) {
        return (
            <div className="native-profile-container">
                <div className="persona-grid-header">
                    <h1 className="persona-grid-title">AI Personas</h1>
                    <p className="persona-grid-subtitle">Choose a character to chat with</p>
                </div>
                <div className="persona-empty-state">
                    <div className="persona-empty-state__icon">🤖</div>
                    <h2 className="persona-empty-state__title">No Personas Available</h2>
                    <p className="persona-empty-state__text">Check back later for new AI companions</p>
                </div>
            </div>
        );
    }

    // Grid of personas
    return (
        <div className="native-profile-container">
            <div className="persona-grid-header">
                <h1 className="persona-grid-title">AI Personas</h1>
                <p className="persona-grid-subtitle">Choose a character to chat with</p>
            </div>
            <div className="persona-grid">
                {personas.map((persona) => (
                    <PersonaCard
                        key={persona.id}
                        persona={persona}
                        onClick={onPersonaSelect}
                    />
                ))}
            </div>
        </div>
    );
}

export default PersonaGrid;
