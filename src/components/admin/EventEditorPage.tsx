/**
 * Event Editor Page (Admin)
 * 
 * Edit event details, questionnaires, and personas.
 * Enhanced with: Series Position, Conversation Style, Duration, Group Formation Settings
 * Flow: Configure Event → Generate Personas → Upload Images → Save
 */

import { useEffect, useState } from 'react';
import {
    StartupEvent,
    EventPersona,
    EventQuestionnaire,
    EventGroupConfig,
    ConversationStyle,
    getActiveEvent,
    getAllEvents,
    updateEvent,
    getEventPersonas,
    saveEventPersonas,
    saveEventParamSchema,
    updatePersonaAvatar
} from '../../lib/eventService';
import AIPersonaGenerator from './AIPersonaGenerator';
import { compressImage, uploadImage } from '../../lib/imageUtils';
import { toast } from 'sonner';

interface EventEditorPageProps {
    eventId: string;
    onBack: () => void;
}

// Default questionnaire structure
const createDefaultQuestionnaire = (): EventQuestionnaire => ({
    question: '',
    weight: 'medium',
    type: 'freetext',
    param_key: ''
});

// Generate param_key from question text
const generateParamKey = (question: string): string => {
    return question
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .split(' ')
        .filter(w => w.length > 0)
        .slice(0, 4)
        .join('_') || 'param';
};

// Validation function
const validateEvent = (data: {
    eventName: string;
    eventTheme: string;
    questionnaires: EventQuestionnaire[];
    dayNumber: number;
    totalDays: number;
}): string[] => {
    const errors: string[] = [];

    if (!data.eventName?.trim()) errors.push('Event name is required');
    if (!data.eventTheme?.trim()) errors.push('Theme is required');
    if (data.questionnaires.filter(q => q.question.trim()).length < 2) {
        errors.push('Add at least 2 questionnaires');
    }
    if (data.questionnaires.length > 6) {
        errors.push('Maximum 6 questionnaires allowed');
    }

    const hasHighWeight = data.questionnaires.some(q => q.weight === 'high' && q.question.trim());
    if (!hasHighWeight) {
        errors.push('At least one questionnaire should be High weight for matching');
    }

    if (data.dayNumber > data.totalDays) {
        errors.push('Day number cannot exceed total days');
    }

    return errors;
};

export default function EventEditorPage({ eventId, onBack }: EventEditorPageProps) {

    const [event, setEvent] = useState<StartupEvent | null>(null);
    const [personas, setPersonas] = useState<EventPersona[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Form state - Basic Info
    const [eventName, setEventName] = useState('');
    const [eventTheme, setEventTheme] = useState('');

    // Form state - Series Position
    const [dayNumber, setDayNumber] = useState(1);
    const [totalDays, setTotalDays] = useState(5);

    // Form state - Conversation Style
    const [style, setStyle] = useState<ConversationStyle>('reflective');

    // Form state - Duration
    const [targetDuration, setTargetDuration] = useState(5);

    // Form state - Questionnaires
    const [questionnaires, setQuestionnaires] = useState<EventQuestionnaire[]>([createDefaultQuestionnaire()]);

    // Form state - Group Formation
    const [groupConfig, setGroupConfig] = useState<EventGroupConfig>({
        min_size: 3,
        max_size: 6,
        similarity_threshold: 0.5
    });

    // UI state
    const [activeTab, setActiveTab] = useState<'details' | 'personas'>('details');
    const [showGenerator, setShowGenerator] = useState(false);
    const [validationErrors, setValidationErrors] = useState<string[]>([]);

    useEffect(() => {
        if (eventId) {
            loadEvent(eventId);
        }
    }, [eventId]);

    async function loadEvent(id: string) {
        setLoading(true);

        const allEvents = await getAllEvents();
        const foundEvent = allEvents.find(e => e.id === id);

        if (foundEvent) {
            setEvent(foundEvent);
            setEventName(foundEvent.event_name);
            setEventTheme(foundEvent.event_theme);
            setDayNumber(foundEvent.day_number || 1);
            setTotalDays(foundEvent.total_days || 5);
            setStyle(foundEvent.style || 'reflective');
            setTargetDuration(foundEvent.target_duration_minutes || 5);

            // Handle questionnaires - convert from old format if needed
            if (foundEvent.questionnaires && Array.isArray(foundEvent.questionnaires)) {
                if (foundEvent.questionnaires.length > 0) {
                    // Check if old format (array of strings)
                    if (typeof foundEvent.questionnaires[0] === 'string') {
                        setQuestionnaires(
                            (foundEvent.questionnaires as unknown as string[]).map(q => ({
                                question: q,
                                weight: 'medium' as const,
                                type: 'freetext' as const,
                                param_key: generateParamKey(q)
                            }))
                        );
                    } else {
                        setQuestionnaires(foundEvent.questionnaires);
                    }
                } else {
                    setQuestionnaires([createDefaultQuestionnaire()]);
                }
            }

            // Handle group config
            if (foundEvent.group_config) {
                setGroupConfig(foundEvent.group_config);
            }

            const eventPersonas = await getEventPersonas(id);
            setPersonas(eventPersonas);
        }

        setLoading(false);
    }

    async function handleSaveDetails() {
        if (!eventId) return;

        // Validate
        const filteredQuestionnaires = questionnaires.filter(q => q.question.trim() !== '');
        const errors = validateEvent({
            eventName,
            eventTheme,
            questionnaires: filteredQuestionnaires,
            dayNumber,
            totalDays
        });

        if (errors.length > 0) {
            setValidationErrors(errors);
            toast.error(errors[0]);
            return;
        }

        setValidationErrors([]);
        setSaving(true);

        // Auto-generate param_keys for any missing ones
        const processedQuestionnaires = filteredQuestionnaires.map(q => ({
            ...q,
            param_key: q.param_key || generateParamKey(q.question)
        }));

        await updateEvent(eventId, {
            event_name: eventName,
            event_theme: eventTheme,
            day_number: dayNumber,
            total_days: totalDays,
            style,
            target_duration_minutes: targetDuration,
            questionnaires: processedQuestionnaires,
            group_config: groupConfig
        } as Partial<StartupEvent>);

        toast.success('Event details saved!');
        setSaving(false);
    }

    function handleAddQuestionnaire() {
        if (questionnaires.length >= 6) {
            toast.error('Maximum 6 questionnaires allowed');
            return;
        }
        setQuestionnaires([...questionnaires, createDefaultQuestionnaire()]);
    }

    function handleQuestionnaireChange(
        index: number,
        field: keyof EventQuestionnaire,
        value: string
    ) {
        const updated = [...questionnaires];
        updated[index] = { ...updated[index], [field]: value };

        // Auto-generate param_key when question changes
        if (field === 'question') {
            updated[index].param_key = generateParamKey(value);
        }

        setQuestionnaires(updated);
    }

    function handleRemoveQuestionnaire(index: number) {
        if (questionnaires.length === 1) return;
        setQuestionnaires(questionnaires.filter((_, i) => i !== index));
    }

    async function handlePersonasGenerated(generatedPersonas: Omit<EventPersona, 'id' | 'event_id' | 'created_at'>[]) {
        if (!eventId) return;

        setSaving(true);
        await saveEventPersonas(eventId, generatedPersonas);

        // Also save param schema based on questionnaires with proper weights
        const paramSchema = questionnaires
            .filter(q => q.question.trim())
            .map((q, index) => ({
                param_key: q.param_key || generateParamKey(q.question),
                param_type: q.type,
                param_weight: q.weight === 'high' ? 2.0 : q.weight === 'medium' ? 1.0 : 0.5,
                possible_values: null,
                scale_max: 5,
                display_order: index
            }));

        await saveEventParamSchema(eventId, paramSchema);

        const updated = await getEventPersonas(eventId);
        setPersonas(updated);
        setSaving(false);
        setShowGenerator(false);
        setActiveTab('personas');
        toast.success('Personas generated successfully!');
    }

    async function handlePersonaAvatarUpload(personaIndex: number, file: File) {
        try {
            setSaving(true);

            // Compress image before upload
            const compressedFile = await compressImage(file, 400, 400, 0.8);

            // Generate unique path
            const timestamp = Date.now();
            const path = `event-avatars/${eventId}/${timestamp}-persona-${personaIndex}.jpg`;

            // Upload to Supabase Storage
            const publicUrl = await uploadImage(compressedFile, 'avatars', path);

            // Update persona in DB
            const persona = personas[personaIndex];
            if (persona?.id) {
                await updatePersonaAvatar(persona.id, publicUrl);

                // Update local state
                setPersonas(prev => prev.map((p, i) =>
                    i === personaIndex ? { ...p, avatar_url: publicUrl } : p
                ));

                toast.success('Avatar uploaded successfully!');
            }
        } catch (error) {
            console.error('Error uploading avatar:', error);
            toast.error('Failed to upload avatar. Check storage permissions.');
        } finally {
            setSaving(false);
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!event) {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
                <p>Event not found</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-950 text-white p-8 overflow-y-auto">
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <button
                        onClick={onBack}
                        className="text-slate-400 hover:text-white mb-2"
                    >
                        ← Back to Events
                    </button>
                    <h1 className="text-2xl font-bold">{event.event_name}</h1>
                    <p className="text-slate-400">Configure event details, questionnaires, and personas</p>
                </div>

                {/* Tabs */}
                <div className="flex gap-2 mb-6">
                    <button
                        onClick={() => setActiveTab('details')}
                        className={`px-4 py-2 rounded-lg transition-colors ${activeTab === 'details'
                            ? 'bg-purple-600 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                    >
                        Details & Questionnaires
                    </button>
                    <button
                        onClick={() => setActiveTab('personas')}
                        className={`px-4 py-2 rounded-lg transition-colors ${activeTab === 'personas'
                            ? 'bg-purple-600 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                    >
                        Personas ({personas.length})
                    </button>
                </div>

                {/* Validation Errors */}
                {validationErrors.length > 0 && (
                    <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                        <ul className="text-red-400 text-sm space-y-1">
                            {validationErrors.map((error, i) => (
                                <li key={i}>• {error}</li>
                            ))}
                        </ul>
                    </div>
                )}

                {/* Details Tab */}
                {activeTab === 'details' && (
                    <div className="space-y-6">
                        {/* Basic Info */}
                        <div className="bg-slate-900 rounded-xl p-6 border border-slate-800">
                            <h2 className="text-lg font-semibold mb-4">Event Details</h2>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm text-slate-400 mb-1">Event Name</label>
                                    <input
                                        type="text"
                                        value={eventName}
                                        onChange={(e) => setEventName(e.target.value)}
                                        className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg focus:border-purple-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm text-slate-400 mb-1">Theme</label>
                                    <input
                                        type="text"
                                        value={eventTheme}
                                        onChange={(e) => setEventTheme(e.target.value)}
                                        className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg focus:border-purple-500 focus:outline-none"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Series Position */}
                        <div className="bg-slate-900 rounded-xl p-6 border border-slate-800">
                            <h2 className="text-lg font-semibold mb-4">Day in Series</h2>
                            <div className="flex gap-4 items-center">
                                <div>
                                    <label className="block text-sm text-slate-400 mb-1">Day</label>
                                    <select
                                        value={dayNumber}
                                        onChange={(e) => setDayNumber(Number(e.target.value))}
                                        className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg focus:border-purple-500 focus:outline-none"
                                    >
                                        {[1, 2, 3, 4, 5, 6, 7].map(n => (
                                            <option key={n} value={n}>{n}</option>
                                        ))}
                                    </select>
                                </div>
                                <span className="text-slate-400 mt-6">of</span>
                                <div>
                                    <label className="block text-sm text-slate-400 mb-1">Total</label>
                                    <select
                                        value={totalDays}
                                        onChange={(e) => setTotalDays(Number(e.target.value))}
                                        className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg focus:border-purple-500 focus:outline-none"
                                    >
                                        {[3, 4, 5, 6, 7].map(n => (
                                            <option key={n} value={n}>{n}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <p className="text-xs text-slate-500 mt-2">
                                Day 1-2: More warmth, safety-building. Day 4+: Direct friction, group formation seeds.
                            </p>
                        </div>

                        {/* Conversation Style */}
                        <div className="bg-slate-900 rounded-xl p-6 border border-slate-800">
                            <h2 className="text-lg font-semibold mb-4">Conversation Style</h2>
                            <div className="grid grid-cols-3 gap-3">
                                <button
                                    type="button"
                                    onClick={() => setStyle('reflective')}
                                    className={`flex flex-col items-center p-4 rounded-lg border transition-all cursor-pointer ${style === 'reflective'
                                        ? 'border-pink-500 bg-pink-500/10'
                                        : 'border-slate-700 hover:border-pink-500/50'
                                        }`}
                                >
                                    <span className="text-2xl mb-2">🪞</span>
                                    <span className="font-semibold text-white">Reflective</span>
                                    <span className="text-xs text-slate-400 text-center mt-1">Contemplative, spacious</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setStyle('provocative')}
                                    className={`flex flex-col items-center p-4 rounded-lg border transition-all cursor-pointer ${style === 'provocative'
                                        ? 'border-pink-500 bg-pink-500/10'
                                        : 'border-slate-700 hover:border-pink-500/50'
                                        }`}
                                >
                                    <span className="text-2xl mb-2">⚡</span>
                                    <span className="font-semibold text-white">Provocative</span>
                                    <span className="text-xs text-slate-400 text-center mt-1">Direct, challenges assumptions</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setStyle('supportive')}
                                    className={`flex flex-col items-center p-4 rounded-lg border transition-all cursor-pointer ${style === 'supportive'
                                        ? 'border-pink-500 bg-pink-500/10'
                                        : 'border-slate-700 hover:border-pink-500/50'
                                        }`}
                                >
                                    <span className="text-2xl mb-2">🤝</span>
                                    <span className="font-semibold text-white">Supportive</span>
                                    <span className="text-xs text-slate-400 text-center mt-1">Warm, normalizing</span>
                                </button>
                            </div>
                        </div>

                        {/* Session Duration */}
                        <div className="bg-slate-900 rounded-xl p-6 border border-slate-800">
                            <h2 className="text-lg font-semibold mb-4">Target Duration</h2>
                            <div className="flex items-center gap-4">
                                <input
                                    type="range"
                                    min={3}
                                    max={7}
                                    step={1}
                                    value={targetDuration}
                                    onChange={(e) => setTargetDuration(Number(e.target.value))}
                                    className="flex-1 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                                />
                                <span className="text-lg font-mono bg-slate-800 px-3 py-1 rounded">{targetDuration} min</span>
                            </div>
                            <p className="text-xs text-slate-500 mt-2">
                                Recommended: 4-5 min. Shorter = higher completion. Longer = deeper insights.
                            </p>
                        </div>

                        {/* Questionnaires */}
                        <div className="bg-slate-900 rounded-xl p-6 border border-slate-800">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-semibold">Questionnaires</h2>
                                <button
                                    onClick={handleAddQuestionnaire}
                                    className="text-pink-400 hover:text-pink-300 text-sm font-medium"
                                >
                                    + Add Question
                                </button>
                            </div>
                            <p className="text-slate-400 text-sm mb-4">
                                What do you want to learn? High-weight questions drive group matching.
                            </p>
                            <div className="space-y-3">
                                {questionnaires.map((q, index) => (
                                    <div key={index} className="flex gap-2 items-center p-3 bg-slate-800/50 rounded-lg">
                                        <div className="flex-1">
                                            <input
                                                type="text"
                                                value={q.question}
                                                onChange={(e) => handleQuestionnaireChange(index, 'question', e.target.value)}
                                                placeholder={`Question ${index + 1}: e.g., What's your biggest fear about starting?`}
                                                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg focus:border-purple-500 focus:outline-none text-sm"
                                            />
                                        </div>
                                        <select
                                            value={q.weight}
                                            onChange={(e) => handleQuestionnaireChange(index, 'weight', e.target.value)}
                                            className={`w-28 px-2 py-2 bg-slate-700 border border-slate-600 rounded-lg focus:outline-none text-sm ${q.weight === 'high' ? 'text-pink-400' : q.weight === 'medium' ? 'text-yellow-400' : 'text-slate-400'
                                                }`}
                                        >
                                            <option value="high">⭐ High</option>
                                            <option value="medium">● Medium</option>
                                            <option value="low">○ Low</option>
                                        </select>
                                        <select
                                            value={q.type}
                                            onChange={(e) => handleQuestionnaireChange(index, 'type', e.target.value)}
                                            className="w-28 px-2 py-2 bg-slate-700 border border-slate-600 rounded-lg focus:outline-none text-sm"
                                        >
                                            <option value="freetext">Freetext</option>
                                            <option value="categorical">Categorical</option>
                                            <option value="scale">Scale (1-5)</option>
                                        </select>
                                        {questionnaires.length > 1 && (
                                            <button
                                                onClick={() => handleRemoveQuestionnaire(index)}
                                                className="px-2 py-2 text-slate-400 hover:text-red-400 text-lg"
                                            >
                                                ×
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Group Formation Settings */}
                        <div className="bg-slate-900 rounded-xl p-6 border border-slate-800">
                            <h2 className="text-lg font-semibold mb-4">Group Formation</h2>
                            <div className="grid grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm text-slate-400 mb-2">Group Size</label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="number"
                                            min={2}
                                            max={4}
                                            value={groupConfig.min_size}
                                            onChange={(e) => setGroupConfig({ ...groupConfig, min_size: Number(e.target.value) })}
                                            className="w-16 px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg focus:border-purple-500 focus:outline-none text-center"
                                        />
                                        <span className="text-slate-500">to</span>
                                        <input
                                            type="number"
                                            min={4}
                                            max={8}
                                            value={groupConfig.max_size}
                                            onChange={(e) => setGroupConfig({ ...groupConfig, max_size: Number(e.target.value) })}
                                            className="w-16 px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg focus:border-purple-500 focus:outline-none text-center"
                                        />
                                        <span className="text-slate-400 text-sm">people</span>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm text-slate-400 mb-2">
                                        Similarity Threshold: <span className="text-purple-400">{groupConfig.similarity_threshold}</span>
                                    </label>
                                    <input
                                        type="range"
                                        min={0.3}
                                        max={0.8}
                                        step={0.1}
                                        value={groupConfig.similarity_threshold}
                                        onChange={(e) => setGroupConfig({ ...groupConfig, similarity_threshold: Number(e.target.value) })}
                                        className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                                    />
                                    <p className="text-xs text-slate-500 mt-1">Higher = stricter matching</p>
                                </div>
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-2">
                            <button
                                onClick={handleSaveDetails}
                                disabled={saving}
                                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 rounded-lg transition-colors"
                            >
                                {saving ? 'Saving...' : 'Save Details'}
                            </button>
                            <button
                                onClick={() => {
                                    handleSaveDetails();
                                    setShowGenerator(true);
                                }}
                                disabled={questionnaires.filter(q => q.question.trim()).length < 2}
                                className="px-4 py-2 bg-green-600 hover:bg-green-500 disabled:bg-slate-700 disabled:text-slate-500 rounded-lg transition-colors"
                            >
                                Generate Personas →
                            </button>
                        </div>
                    </div>
                )}

                {/* Personas Tab */}
                {activeTab === 'personas' && (
                    <div className="space-y-6">
                        {personas.length === 0 ? (
                            <div className="bg-slate-900 rounded-xl p-12 border border-slate-800 text-center">
                                <p className="text-slate-400 mb-4">
                                    No personas generated yet. Add questionnaires and generate personas.
                                </p>
                                <button
                                    onClick={() => {
                                        setActiveTab('details');
                                        setShowGenerator(true);
                                    }}
                                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors"
                                >
                                    Generate Personas
                                </button>
                            </div>
                        ) : (
                            <>
                                {personas.map((persona, index) => (
                                    <div
                                        key={persona.id}
                                        className="bg-slate-900 rounded-xl p-6 border border-slate-800"
                                    >
                                        <div className="flex gap-4">
                                            {/* Avatar */}
                                            <div className="flex-shrink-0">
                                                <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden">
                                                    {persona.avatar_url ? (
                                                        <img
                                                            src={persona.avatar_url}
                                                            alt={persona.name}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        <span className="text-2xl">
                                                            {['👋', '🤔', '✨'][index] || '🎭'}
                                                        </span>
                                                    )}
                                                </div>
                                                <label className="block mt-2">
                                                    <span className="text-xs text-purple-400 hover:text-purple-300 cursor-pointer">
                                                        Upload Image
                                                    </span>
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        onChange={(e) => {
                                                            const file = e.target.files?.[0];
                                                            if (file) handlePersonaAvatarUpload(index, file);
                                                        }}
                                                    />
                                                </label>
                                            </div>

                                            {/* Details */}
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <h3 className="font-semibold">{persona.name}</h3>
                                                    <span className="px-2 py-0.5 bg-slate-800 text-slate-400 text-xs rounded">
                                                        Persona {persona.display_order}
                                                    </span>
                                                </div>
                                                <p className="text-slate-400 text-sm mb-3">
                                                    {persona.style_description}
                                                </p>
                                                <div className="flex flex-wrap gap-2">
                                                    {persona.objectives.map((obj, objIndex) => (
                                                        <span
                                                            key={objIndex}
                                                            className="px-2 py-1 bg-purple-600/20 text-purple-300 text-xs rounded"
                                                        >
                                                            {obj}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Opening Message Preview */}
                                        {persona.opening_message && (
                                            <div className="mt-4 p-3 bg-slate-800/50 rounded-lg">
                                                <p className="text-xs text-slate-400 mb-1">Opening Message:</p>
                                                <p className="text-sm text-white italic">"{persona.opening_message}"</p>
                                            </div>
                                        )}

                                        {/* Prompt Preview */}
                                        <details className="mt-4">
                                            <summary className="text-sm text-slate-400 cursor-pointer hover:text-slate-300">
                                                View System Prompt
                                            </summary>
                                            <pre className="mt-2 p-3 bg-slate-800 rounded-lg text-xs text-slate-300 overflow-x-auto whitespace-pre-wrap">
                                                {persona.system_prompt}
                                            </pre>
                                        </details>
                                    </div>
                                ))}

                                <button
                                    onClick={() => setShowGenerator(true)}
                                    className="w-full px-4 py-3 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors text-slate-400 hover:text-white"
                                >
                                    🔄 Regenerate Personas
                                </button>
                            </>
                        )}
                    </div>
                )}

                {/* AI Generator Modal */}
                {showGenerator && (
                    <AIPersonaGenerator
                        eventTheme={eventTheme}
                        questionnaires={questionnaires.filter(q => q.question.trim())}
                        eventConfig={{
                            name: eventName,
                            theme: eventTheme,
                            day_number: dayNumber,
                            total_days: totalDays,
                            style,
                            target_duration_minutes: targetDuration
                        }}
                        onComplete={handlePersonasGenerated}
                        onCancel={() => setShowGenerator(false)}
                    />
                )}
            </div>
        </div>
    );
}
