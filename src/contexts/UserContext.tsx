/**
 * UserContext.tsx
 * 
 * Global Context for User Profile persistence and real-time synchronization.
 * 
 * Features:
 * - Profile data loaded once at app launch and persisted globally
 * - localStorage caching with stale-while-revalidate pattern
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

// Cache configuration
const CACHE_KEY = 'purpose_user_profile';
const CACHE_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CachedProfile {
    profile: UserProfile;
    userId: string;
    timestamp: number;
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

// ============================================================================
// Cache Utilities
// ============================================================================

function getCachedProfile(userId: string): UserProfile | null {
    try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (!cached) return null;

        const parsed: CachedProfile = JSON.parse(cached);

        // Validate cache: same user and not expired
        if (parsed.userId !== userId) return null;
        if (Date.now() - parsed.timestamp > CACHE_EXPIRY_MS) {
            localStorage.removeItem(CACHE_KEY);
            return null;
        }

        console.log('Using cached profile (stale-while-revalidate)');
        return parsed.profile;
    } catch (error) {
        console.error('Cache read error:', error);
        return null;
    }
}

function setCachedProfile(userId: string, profile: UserProfile): void {
    try {
        const cacheData: CachedProfile = {
            profile,
            userId,
            timestamp: Date.now(),
        };
        localStorage.setItem(CACHE_KEY, JSON.stringify(cacheData));
    } catch (error) {
        console.error('Cache write error:', error);
    }
}

function clearCachedProfile(): void {
    try {
        localStorage.removeItem(CACHE_KEY);
    } catch (error) {
        console.error('Cache clear error:', error);
    }
}

// ============================================================================
// UserProvider Component
// ============================================================================

export function UserProvider({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<Session | null>(null);
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [realtimeChannel, setRealtimeChannel] = useState<RealtimeChannel | null>(null);

    // Fetch profile from Supabase
    const fetchProfile = useCallback(async (userId: string): Promise<UserProfile | null> => {
        console.log('[UserContext] fetchProfile called for userId:', userId);
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .maybeSingle();

            console.log('[UserContext] fetchProfile result:', { data, error });

            if (error) throw error;

            if (!data) {
                // Profile doesn't exist - create default one
                console.log('[UserContext] Creating default profile for user:', userId);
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

                console.log('[UserContext] Created profile:', { createdProfile, createError });

                if (createError) throw createError;

                // Cache the new profile
                if (createdProfile) {
                    setCachedProfile(userId, createdProfile);
                }
                return createdProfile;
            }

            // Cache the fetched profile
            setCachedProfile(userId, data);
            return data;
        } catch (error) {
            console.error('[UserContext] Error fetching profile:', error);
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
                    const updatedProfile = payload.new as UserProfile;
                    setProfile(updatedProfile);
                    // Update cache on realtime changes
                    setCachedProfile(userId, updatedProfile);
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
                    const userId = initialSession.user.id;

                    // STALE-WHILE-REVALIDATE PATTERN:
                    // 1. Show cached data immediately (if available)
                    const cachedProfile = getCachedProfile(userId);
                    if (cachedProfile && mounted) {
                        console.log('Displaying cached profile instantly');
                        setProfile(cachedProfile);
                        setIsLoading(false); // Instant display!
                    }

                    // 2. Fetch fresh data in background
                    const freshProfile = await fetchProfile(userId);
                    if (mounted && freshProfile) {
                        // Update if different from cache
                        if (JSON.stringify(freshProfile) !== JSON.stringify(cachedProfile)) {
                            console.log('Updating with fresh profile data');
                            setProfile(freshProfile);
                        }
                        // Setup realtime subscription
                        setupRealtimeSubscription(userId);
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
                const userId = newSession.user.id;

                // Try cache first
                const cachedProfile = getCachedProfile(userId);
                if (cachedProfile && mounted) {
                    setProfile(cachedProfile);
                }

                // Then fetch fresh
                const userProfile = await fetchProfile(userId);
                if (mounted) {
                    setProfile(userProfile);
                    setupRealtimeSubscription(userId);
                }
            } else if (event === 'SIGNED_OUT') {
                setProfile(null);
                clearCachedProfile(); // Clear cache on sign out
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
        console.log('[UserContext] updateProfile called with:', newData);
        console.log('[UserContext] Current user:', user?.id);
        console.log('[UserContext] Current profile:', profile);

        if (!user || !profile) {
            console.error('[UserContext] No user or profile!', { user: !!user, profile: !!profile });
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
        console.log('[UserContext] Optimistic update:', updatedProfile);
        setProfile(updatedProfile);
        setCachedProfile(user.id, updatedProfile); // Update cache optimistically

        try {
            console.log('[UserContext] Sending to Supabase...');
            const { data, error } = await supabase
                .from('profiles')
                .update({
                    ...newData,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', user.id)
                .select();

            console.log('[UserContext] Supabase response:', { data, error });

            if (error) throw error;

            toast.success('Profile updated successfully!');
        } catch (error: any) {
            // Rollback on error
            console.error('[UserContext] Profile update error:', error);
            setProfile(previousProfile);
            setCachedProfile(user.id, previousProfile); // Rollback cache too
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
            clearCachedProfile(); // Clear cache on sign out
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
