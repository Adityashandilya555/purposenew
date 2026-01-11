/**
 * Events List Page (Admin)
 * 
 * Lists all events with ability to create, edit, and activate.
 */

import { useEffect, useState } from 'react';
import {
    StartupEvent,
    getAllEvents,
    activateEvent,
    createEvent,
    endEvent,
    deleteEvent
} from '../../lib/eventService';

interface EventsListPageProps {
    onBack?: () => void;
    onEditEvent?: (eventId: string) => void;
}

export default function EventsListPage({ onBack, onEditEvent }: EventsListPageProps) {
    const [events, setEvents] = useState<StartupEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [isCreating, setIsCreating] = useState(false);
    const [newEventName, setNewEventName] = useState('');
    const [newEventTheme, setNewEventTheme] = useState('');
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

    useEffect(() => {
        loadEvents();
    }, []);

    async function loadEvents() {
        setLoading(true);
        const data = await getAllEvents();
        setEvents(data);
        setLoading(false);
    }

    async function handleActivate(eventId: string) {
        const success = await activateEvent(eventId);
        if (success) {
            loadEvents();
        }
    }

    async function handleEnd(eventId: string) {
        const success = await endEvent(eventId);
        if (success) {
            loadEvents();
        }
    }

    async function handleDelete(eventId: string) {
        const success = await deleteEvent(eventId);
        if (success) {
            setDeleteConfirm(null);
            loadEvents();
        }
    }

    async function handleCreate() {
        if (!newEventName || !newEventTheme) return;

        const event = await createEvent({
            event_name: newEventName,
            event_theme: newEventTheme
        });
        if (event) {
            setIsCreating(false);
            setNewEventName('');
            setNewEventTheme('');
            onEditEvent?.(event.id);
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-950 text-white p-8">
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <div className="flex items-center justify-between mb-8">
                    <div>
                        {onBack && (
                            <button
                                onClick={onBack}
                                className="text-slate-400 hover:text-white mb-2"
                            >
                                ← Back
                            </button>
                        )}
                        <h1 className="text-2xl font-bold">Event Management</h1>
                        <p className="text-slate-400">Create and manage startup week events</p>
                    </div>
                    <button
                        onClick={() => setIsCreating(true)}
                        className="px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-lg transition-colors"
                    >
                        + New Event
                    </button>
                </div>

                {/* New Event Form */}
                {isCreating && (
                    <div className="bg-slate-900 rounded-xl p-6 mb-6 border border-slate-800">
                        <h2 className="text-lg font-semibold mb-4">Create New Event</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm text-slate-400 mb-1">Event Name</label>
                                <input
                                    type="text"
                                    value={newEventName}
                                    onChange={(e) => setNewEventName(e.target.value)}
                                    placeholder="e.g., Fear of Starting"
                                    className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg focus:border-purple-500 focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-slate-400 mb-1">Theme</label>
                                <input
                                    type="text"
                                    value={newEventTheme}
                                    onChange={(e) => setNewEventTheme(e.target.value)}
                                    placeholder="e.g., Understanding what holds you back"
                                    className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg focus:border-purple-500 focus:outline-none"
                                />
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={handleCreate}
                                    disabled={!newEventName || !newEventTheme}
                                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 disabled:text-slate-500 rounded-lg transition-colors"
                                >
                                    Create & Configure
                                </button>
                                <button
                                    onClick={() => {
                                        setIsCreating(false);
                                        setNewEventName('');
                                        setNewEventTheme('');
                                    }}
                                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Events List */}
                <div className="space-y-4">
                    {events.length === 0 ? (
                        <div className="text-center py-12 text-slate-400">
                            <p>No events yet. Create your first event to get started.</p>
                        </div>
                    ) : (
                        events.map((event) => (
                            <div
                                key={event.id}
                                className="bg-slate-900 rounded-xl p-6 border border-slate-800 hover:border-slate-700 transition-colors"
                            >
                                <div className="flex items-start justify-between">
                                    <div>
                                        <div className="flex items-center gap-3 mb-2">
                                            <h3 className="text-lg font-semibold">{event.event_name}</h3>
                                            {/* Status Badge */}
                                            {event.status === 'active' || event.is_active ? (
                                                <span className="px-2 py-0.5 bg-green-600/20 text-green-400 text-xs rounded-full">
                                                    Active
                                                </span>
                                            ) : event.status === 'ended' ? (
                                                <span className="px-2 py-0.5 bg-orange-600/20 text-orange-400 text-xs rounded-full">
                                                    Ended
                                                </span>
                                            ) : (
                                                <span className="px-2 py-0.5 bg-slate-600/20 text-slate-400 text-xs rounded-full">
                                                    Draft
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-slate-400 text-sm mb-2">{event.event_theme}</p>
                                        <div className="flex gap-4 text-xs text-slate-500">
                                            <span>{event.questionnaires?.length || 0} questionnaires</span>
                                            <span>Created {new Date(event.created_at).toLocaleDateString()}</span>
                                            {event.thread_room_id && (
                                                <span className="text-purple-400">Has Thread</span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex gap-2 flex-wrap justify-end">
                                        <button
                                            onClick={() => onEditEvent?.(event.id)}
                                            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-sm rounded-lg transition-colors"
                                        >
                                            Edit
                                        </button>
                                        {/* Activate - only for draft/ended events */}
                                        {event.status !== 'active' && !event.is_active && (
                                            <button
                                                onClick={() => handleActivate(event.id)}
                                                className="px-3 py-1.5 bg-purple-600/20 text-purple-400 hover:bg-purple-600/30 text-sm rounded-lg transition-colors"
                                            >
                                                Activate
                                            </button>
                                        )}
                                        {/* End - only for active events */}
                                        {(event.status === 'active' || event.is_active) && (
                                            <button
                                                onClick={() => handleEnd(event.id)}
                                                className="px-3 py-1.5 bg-orange-600/20 text-orange-400 hover:bg-orange-600/30 text-sm rounded-lg transition-colors"
                                            >
                                                End Event
                                            </button>
                                        )}
                                        {/* Delete - shows confirmation */}
                                        {deleteConfirm === event.id ? (
                                            <div className="flex gap-1">
                                                <button
                                                    onClick={() => handleDelete(event.id)}
                                                    className="px-3 py-1.5 bg-red-600 text-white hover:bg-red-500 text-sm rounded-lg transition-colors"
                                                >
                                                    Confirm
                                                </button>
                                                <button
                                                    onClick={() => setDeleteConfirm(null)}
                                                    className="px-3 py-1.5 bg-slate-700 text-white hover:bg-slate-600 text-sm rounded-lg transition-colors"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                onClick={() => setDeleteConfirm(event.id)}
                                                className="px-3 py-1.5 bg-red-600/20 text-red-400 hover:bg-red-600/30 text-sm rounded-lg transition-colors"
                                            >
                                                Delete
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
