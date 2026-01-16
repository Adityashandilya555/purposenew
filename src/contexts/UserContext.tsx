/**
 * UserContext.tsx
 * 
 * Global Context for User Profile persistence and real-time synchronization.
 * 
 * Features:
 * - Profile data loaded once at app launch and persisted globally
 * - Real-time updates via Supabase channel subscription
 * - Optimistic UI updates when saving profile changes
 * - Tab switching doesn't trigger re-fetches
 */

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { Session, User, RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';

// Profile interface matching the new database schema
export interface UserProfile {
    id: string;
    full_name: string | null;
    year: string | null;
    role: string | null;
    bio: string | null;
    traits: string[] | null;
    avatar_url: string | null;
    created_at: string;
    updated_at: string;
}

// Default profile for new users
const DEFAULT_PROFILE: Partial<UserProfile> = {
    year: '1st Year',
    role: 'Student',
    traits: [],
    bio: 'Focused on growth, creativity, and meaningful collaboration.',
};

interface UserContextType {
    // Auth state
    session: Session | null;
    user: User | null;

    // Profile state
    profile: UserProfile | null;
    isLoading: boolean;

    // Actions
    updateProfile: (newData: Partial<UserProfile>) => Promise<void>;
    refreshProfile: () => Promise<void>;
    signOut: () => Promise<void>;
}

const UserContext = createContext<UserContextType>({
    session: null,
    user: null,
    profile: null,
    isLoading: true,
    updateProfile: async () => { },
    refreshProfile: async () => { },
    signOut: async () => { },
});

export const useUser = () => useContext(UserContext);

export function UserProvider({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<Session | null>(null);
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [realtimeChannel, setRealtimeChannel] = useState<RealtimeChannel | null>(null);

    // Fetch profile from Supabase
    const fetchProfile = useCallback(async (userId: string): Promise<UserProfile | null> => {
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .maybeSingle();

            if (error) throw error;

            if (!data) {
                // Profile doesn't exist - create default one
                console.log('Creating default profile for user:', userId);
                const newProfile = {
                    id: userId,
                    ...DEFAULT_PROFILE,
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                };

                const { data: createdProfile, error: createError } = await supabase
                    .from('profiles')
                    .insert(newProfile)
                    .select()
                    .single();

                if (createError) throw createError;
                return createdProfile;
            }

            return data;
        } catch (error) {
            console.error('Error fetching profile:', error);
            return null;
        }
    }, []);

    // Setup real-time subscription for profile updates
    const setupRealtimeSubscription = useCallback((userId: string) => {
        // Clean up existing subscription
        if (realtimeChannel) {
            supabase.removeChannel(realtimeChannel);
        }

        const channel = supabase
            .channel(`profile:${userId}`)
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'profiles',
                    filter: `id=eq.${userId}`,
                },
                (payload) => {
                    console.log('Profile updated via realtime:', payload);
                    setProfile(payload.new as UserProfile);
                }
            )
            .subscribe();

        setRealtimeChannel(channel);

        return () => {
            supabase.removeChannel(channel);
        };
    }, [realtimeChannel]);

    // Initialize auth and profile on mount
    useEffect(() => {
        let mounted = true;

        const initialize = async () => {
            try {
                // Get initial session
                const { data: { session: initialSession } } = await supabase.auth.getSession();

                if (!mounted) return;

                setSession(initialSession);
                setUser(initialSession?.user ?? null);

                if (initialSession?.user) {
                    // Fetch profile
                    const userProfile = await fetchProfile(initialSession.user.id);
                    if (mounted) {
                        setProfile(userProfile);
                        // Setup realtime subscription
                        setupRealtimeSubscription(initialSession.user.id);
                    }
                }
            } catch (error) {
                console.error('Initialization error:', error);
            } finally {
                if (mounted) {
                    setIsLoading(false);
                }
            }
        };

        initialize();

        // Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, newSession) => {
            if (!mounted) return;

            setSession(newSession);
            setUser(newSession?.user ?? null);

            if (event === 'SIGNED_IN' && newSession?.user) {
                const userProfile = await fetchProfile(newSession.user.id);
                if (mounted) {
                    setProfile(userProfile);
                    setupRealtimeSubscription(newSession.user.id);
                }
            } else if (event === 'SIGNED_OUT') {
                setProfile(null);
                if (realtimeChannel) {
                    supabase.removeChannel(realtimeChannel);
                    setRealtimeChannel(null);
                }
            }

            setIsLoading(false);
        });

        return () => {
            mounted = false;
            subscription.unsubscribe();
            if (realtimeChannel) {
                supabase.removeChannel(realtimeChannel);
            }
        };
    }, [fetchProfile, setupRealtimeSubscription]);

    // Update profile with optimistic UI
    const updateProfile = useCallback(async (newData: Partial<UserProfile>) => {
        if (!user || !profile) {
            toast.error('No user logged in');
            return;
        }

        // Optimistic update
        const previousProfile = profile;
        const updatedProfile = {
            ...profile,
            ...newData,
            updated_at: new Date().toISOString()
        };
        setProfile(updatedProfile);

        try {
            const { error } = await supabase
                .from('profiles')
                .update({
                    ...newData,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', user.id);

            if (error) throw error;

            toast.success('Profile updated successfully!');
        } catch (error: any) {
            // Rollback on error
            console.error('Profile update error:', error);
            setProfile(previousProfile);
            toast.error(error.message || 'Failed to update profile');
            throw error;
        }
    }, [user, profile]);

    // Refresh profile manually
    const refreshProfile = useCallback(async () => {
        if (!user) return;
        const freshProfile = await fetchProfile(user.id);
        if (freshProfile) {
            setProfile(freshProfile);
        }
    }, [user, fetchProfile]);

    // Sign out
    const signOut = useCallback(async () => {
        try {
            await supabase.auth.signOut();
            setSession(null);
            setUser(null);
            setProfile(null);
            if (realtimeChannel) {
                supabase.removeChannel(realtimeChannel);
                setRealtimeChannel(null);
            }
        } catch (error) {
            console.error('Sign out error:', error);
            toast.error('Failed to sign out');
        }
    }, [realtimeChannel]);

    return (
        <UserContext.Provider
            value={{
                session,
                user,
                profile,
                isLoading,
                updateProfile,
                refreshProfile,
                signOut,
            }}
        >
            {children}
        </UserContext.Provider>
    );
}

export default UserProvider;
