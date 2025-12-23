/**
 * Strings Feed Component
 * 
 * Displays the user's own strings (shared insights).
 * 
 * Features:
 * - Shows only the current user's strings
 * - Anonymous matching strings are shown in ThreadRoomsList when clicking "Strings" button
 */

import { useState, useEffect } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { StringCard } from './StringCard';
import {
    StringData,
    fetchUserStrings,
    subscribeToStrings,
    deleteString
} from '../../lib/stringsService';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';

export function StringsFeed() {
    const [strings, setStrings] = useState<StringData[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentUserId, setCurrentUserId] = useState<string | null>(null);

    // Fetch current user and their strings
    useEffect(() => {
        const loadUserStrings = async () => {
            setLoading(true);

            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                setLoading(false);
                return;
            }

            setCurrentUserId(user.id);
            const data = await fetchUserStrings(user.id);
            setStrings(data);
            setLoading(false);
        };

        loadUserStrings();
    }, []);

    // Subscribe to real-time updates
    useEffect(() => {
        if (!currentUserId) return;

        const unsubscribe = subscribeToStrings(
            (newString) => {
                if (newString.user_id !== currentUserId) return;
                setStrings(prev => {
                    if (prev.some(s => s.id === newString.id)) return prev;
                    return [newString, ...prev];
                });
            },
            (deletedId) => {
                setStrings(prev => prev.filter(s => s.id !== deletedId));
            }
        );

        return () => unsubscribe();
    }, [currentUserId]);

    const handleDelete = async (stringId: string) => {
        const result = await deleteString(stringId);
        if (result.success) {
            setStrings(prev => prev.filter(s => s.id !== stringId));
            toast.success('String deleted');
        } else {
            toast.error('Failed to delete string');
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-16">
                <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
            </div>
        );
    }

    if (!currentUserId) {
        return (
            <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-gray-600 to-gray-700 flex items-center justify-center shadow-xl mb-6">
                    <Sparkles className="w-10 h-10 text-gray-400" />
                </div>
                <h3 className="text-xl font-semibold text-gray-100 mb-2">Sign In Required</h3>
                <p className="text-gray-400 max-w-md">Please sign in to view strings.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* User's Own Strings */}
            {strings.length > 0 ? (
                <div className="space-y-4">
                    <h3 className="text-sm font-medium text-gray-400">Your Strings</h3>
                    {strings.map((string) => (
                        <StringCard key={string.id} string={string} onDelete={handleDelete} />
                    ))}
                </div>
            ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center shadow-xl mb-4">
                        <Sparkles className="w-8 h-8 text-white" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-100 mb-2">No Strings Yet</h3>
                    <p className="text-gray-400 text-sm max-w-md">
                        Create your first string by chatting in Purpose mode. When you have an insight worth sharing, you'll be prompted to create a string.
                    </p>
                </div>
            )}
        </div>
    );
}
