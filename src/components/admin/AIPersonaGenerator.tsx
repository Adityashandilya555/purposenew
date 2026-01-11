/**
 * AI Persona Generator
 * 
 * Generates 3 personas from questionnaires using AI.
 * Uses research-backed meta-prompt optimized for indirect extraction and group formation.
 */

import { useState } from 'react';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { EventPersona, EventQuestionnaire, ConversationStyle } from '../../lib/eventService';
import { generatePersonaPrompt } from '../../lib/personaPromptGenerator';

// Initialize with expensive model for one-time generation
const genAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY || '');

interface AIPersonaGeneratorProps {
    eventTheme: string;
    questionnaires: EventQuestionnaire[];
    eventConfig: {
        name: string;
        theme: string;
        day_number: number;
        total_days: number;
        style: ConversationStyle;
        target_duration_minutes: number;
    };
    onComplete: (personas: Omit<EventPersona, 'id' | 'event_id' | 'created_at'>[]) => void;
    onCancel: () => void;
}

interface GeneratedPersona {
    name: string;
    style_description: string;
    system_prompt: string;
    opening_message: string;
    handoff_template: string;
    objectives: string[];
    extraction_schema: Record<string, any>;
}

export default function AIPersonaGenerator({
    eventTheme,
    questionnaires,
    eventConfig,
    onComplete,
    onCancel
}: AIPersonaGeneratorProps) {
    const [status, setStatus] = useState<'idle' | 'generating' | 'preview' | 'error'>('idle');
    const [generatedPersonas, setGeneratedPersonas] = useState<GeneratedPersona[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);

    async function generatePersonas() {
        setStatus('generating');
        setError(null);

        try {
            const model = genAI.getGenerativeModel({
                model: 'gemini-2.0-flash-exp',
                generationConfig: {
                    responseMimeType: 'application/json'
                }
            });

            // Use the new research-backed prompt generator
            const prompt = generatePersonaPrompt({
                name: eventConfig.name,
                theme: eventConfig.theme,
                day_number: eventConfig.day_number,
                total_days: eventConfig.total_days,
                style: eventConfig.style,
                target_duration_minutes: eventConfig.target_duration_minutes,
                questionnaires: questionnaires
            });

            const result = await model.generateContent(prompt);
            const responseText = result.response.text();
            const personas = JSON.parse(responseText);

            if (!Array.isArray(personas) || personas.length !== 3) {
                throw new Error('Expected 3 personas');
            }

            // Validate persona structure
            personas.forEach((p: any, i: number) => {
                if (!p.name || !p.system_prompt) {
                    throw new Error(`Persona ${i + 1} missing required fields`);
                }
            });

            setGeneratedPersonas(personas);
            setStatus('preview');

        } catch (err: any) {
            console.error('Error generating personas:', err);
            setError(err.message || 'Failed to generate personas');
            setStatus('error');
        }
    }

    function handlePersonaEdit(index: number, field: keyof GeneratedPersona, value: any) {
        const updated = [...generatedPersonas];
        updated[index] = { ...updated[index], [field]: value };
        setGeneratedPersonas(updated);
    }

    function handleConfirm() {
        const formatted = generatedPersonas.map((p, index) => ({
            display_order: index + 1,
            name: p.name,
            avatar_url: null,
            style_description: p.style_description,
            system_prompt: p.system_prompt,
            extraction_schema: p.extraction_schema,
            handoff_template: p.handoff_template,
            opening_message: p.opening_message || null,
            objectives: p.objectives
        }));
        onComplete(formatted);
    }

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
            <div className="bg-slate-900 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
                {/* Header */}
                <div className="p-6 border-b border-slate-800">
                    <h2 className="text-xl font-bold text-white">Generate Event Personas</h2>
                    <p className="text-slate-400 text-sm mt-1">
                        AI will create 3 personas using {eventConfig.style} style
                        (Day {eventConfig.day_number} of {eventConfig.total_days})
                    </p>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6">
                    {/* Idle State */}
                    {status === 'idle' && (
                        <div className="text-center py-8">
                            <div className="text-6xl mb-4">🤖</div>
                            <h3 className="text-lg font-semibold text-white mb-2">Ready to Generate</h3>
                            <p className="text-slate-400 mb-6 max-w-md mx-auto">
                                Based on your {questionnaires.length} questionnaire(s), we'll create 3 personas
                                with distinct personalities optimized for {eventConfig.target_duration_minutes}-minute sessions.
                            </p>

                            {/* Event Config Summary */}
                            <div className="bg-slate-800 rounded-lg p-4 text-left mb-6 max-w-md mx-auto">
                                <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                                    <div className="text-slate-400">Style:</div>
                                    <div className="text-white capitalize">{eventConfig.style}</div>
                                    <div className="text-slate-400">Duration:</div>
                                    <div className="text-white">{eventConfig.target_duration_minutes} min</div>
                                    <div className="text-slate-400">Day:</div>
                                    <div className="text-white">{eventConfig.day_number} of {eventConfig.total_days}</div>
                                </div>
                                <p className="text-sm text-slate-400 mb-2">Questionnaires:</p>
                                <ul className="space-y-1">
                                    {questionnaires.map((q, i) => (
                                        <li key={i} className="text-sm text-white flex items-start gap-2">
                                            <span className={`text-xs px-1.5 py-0.5 rounded ${q.weight === 'high' ? 'bg-pink-500/20 text-pink-400' :
                                                    q.weight === 'medium' ? 'bg-yellow-500/20 text-yellow-400' :
                                                        'bg-slate-600/20 text-slate-400'
                                                }`}>
                                                {q.weight === 'high' ? '⭐' : q.weight === 'medium' ? '●' : '○'}
                                            </span>
                                            <span className="flex-1">{q.question}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            <button
                                onClick={generatePersonas}
                                className="px-6 py-3 bg-purple-600 hover:bg-purple-500 rounded-lg text-white font-medium transition-colors"
                            >
                                ✨ Generate Personas
                            </button>
                        </div>
                    )}

                    {/* Generating State */}
                    {status === 'generating' && (
                        <div className="text-center py-12">
                            <div className="w-12 h-12 border-3 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                            <p className="text-white">Creating personas...</p>
                            <p className="text-slate-400 text-sm mt-1">This may take a few seconds</p>
                        </div>
                    )}

                    {/* Error State */}
                    {status === 'error' && (
                        <div className="text-center py-8">
                            <div className="text-6xl mb-4">😕</div>
                            <h3 className="text-lg font-semibold text-white mb-2">Generation Failed</h3>
                            <p className="text-red-400 mb-6">{error}</p>
                            <button
                                onClick={generatePersonas}
                                className="px-6 py-3 bg-purple-600 hover:bg-purple-500 rounded-lg text-white transition-colors"
                            >
                                Try Again
                            </button>
                        </div>
                    )}

                    {/* Preview State */}
                    {status === 'preview' && (
                        <div className="space-y-4">
                            <p className="text-slate-400 text-sm mb-4">
                                Review and edit the generated personas. You can modify any field.
                            </p>

                            {generatedPersonas.map((persona, index) => (
                                <div
                                    key={index}
                                    className="bg-slate-800 rounded-xl p-4 border border-slate-700"
                                >
                                    <div className="flex items-start justify-between mb-3">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-lg">
                                                {['👋', '🤔', '✨'][index]}
                                            </div>
                                            <div>
                                                <input
                                                    type="text"
                                                    value={persona.name}
                                                    onChange={(e) => handlePersonaEdit(index, 'name', e.target.value)}
                                                    className="bg-transparent text-white font-semibold focus:outline-none focus:border-b focus:border-purple-500"
                                                />
                                                <span className="text-slate-500 text-xs ml-2">Persona {index + 1}</span>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => setEditingIndex(editingIndex === index ? null : index)}
                                            className="text-slate-400 hover:text-white text-sm"
                                        >
                                            {editingIndex === index ? 'Collapse' : 'Expand'}
                                        </button>
                                    </div>

                                    <textarea
                                        value={persona.style_description}
                                        onChange={(e) => handlePersonaEdit(index, 'style_description', e.target.value)}
                                        className="w-full bg-slate-900 text-slate-300 text-sm p-2 rounded-lg resize-none focus:outline-none focus:ring-1 focus:ring-purple-500"
                                        rows={2}
                                        placeholder="Style description..."
                                    />

                                    {/* Opening Message Preview */}
                                    {persona.opening_message && (
                                        <div className="mt-2 p-2 bg-slate-900/50 rounded-lg">
                                            <p className="text-xs text-slate-400">Opening:</p>
                                            <p className="text-sm text-white italic">"{persona.opening_message}"</p>
                                        </div>
                                    )}

                                    <div className="flex flex-wrap gap-1 mt-2">
                                        {persona.objectives.map((obj, objIndex) => (
                                            <span
                                                key={objIndex}
                                                className="px-2 py-0.5 bg-purple-600/20 text-purple-300 text-xs rounded"
                                            >
                                                {obj}
                                            </span>
                                        ))}
                                    </div>

                                    {editingIndex === index && (
                                        <div className="mt-4 space-y-3">
                                            <div>
                                                <label className="text-xs text-slate-400 block mb-1">Opening Message</label>
                                                <input
                                                    type="text"
                                                    value={persona.opening_message}
                                                    onChange={(e) => handlePersonaEdit(index, 'opening_message', e.target.value)}
                                                    className="w-full bg-slate-900 text-slate-300 text-sm p-2 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500"
                                                    placeholder="First message (hook in <15 words)"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-xs text-slate-400 block mb-1">System Prompt</label>
                                                <textarea
                                                    value={persona.system_prompt}
                                                    onChange={(e) => handlePersonaEdit(index, 'system_prompt', e.target.value)}
                                                    className="w-full bg-slate-900 text-slate-300 text-sm p-3 rounded-lg resize-none focus:outline-none focus:ring-1 focus:ring-purple-500"
                                                    rows={6}
                                                />
                                            </div>
                                            <div>
                                                <label className="text-xs text-slate-400 block mb-1">Handoff Template</label>
                                                <input
                                                    type="text"
                                                    value={persona.handoff_template}
                                                    onChange={(e) => handlePersonaEdit(index, 'handoff_template', e.target.value)}
                                                    className="w-full bg-slate-900 text-slate-300 text-sm p-2 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500"
                                                    placeholder="Let me bring in {next_persona}..."
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-slate-800 flex gap-2 justify-end">
                    <button
                        onClick={onCancel}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-white transition-colors"
                    >
                        Cancel
                    </button>
                    {status === 'preview' && (
                        <>
                            <button
                                onClick={generatePersonas}
                                className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-white transition-colors"
                            >
                                🔄 Regenerate
                            </button>
                            <button
                                onClick={handleConfirm}
                                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-lg text-white transition-colors"
                            >
                                ✓ Save Personas
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
