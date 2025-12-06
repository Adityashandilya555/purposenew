import { supabase } from './supabase';

export interface Connection {
    id: string;
    requester_id: string;
    addressee_id: string;
    status: 'pending' | 'accepted' | 'rejected';
    created_at: string;
    updated_at: string;
}

export interface ConnectedUser {
    id: string;
    full_name: string;
    avatar_url: string | null;
    title: string | null;
    location: string | null;
    education: string | null;
    connection_id?: string;
    connection_status?: 'pending' | 'accepted' | 'rejected' | null;
    network_degree?: 1 | 2 | 3 | null;
    mutual_count?: number;
    is_requester?: boolean;
}

// =====================================================
// Connection Actions
// =====================================================

/**
 * Send a connection request to another user
 */
export async function sendConnectionRequest(targetUserId: string): Promise<{ success: boolean; error?: string }> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: 'Not authenticated' };

    if (user.id === targetUserId) {
        return { success: false, error: 'Cannot connect with yourself' };
    }

    const { error } = await supabase
        .from('connections')
        .insert({
            requester_id: user.id,
            addressee_id: targetUserId,
            status: 'pending'
        });

    if (error) {
        if (error.code === '23505') {
            return { success: false, error: 'Connection request already exists' };
        }
        return { success: false, error: error.message };
    }

    return { success: true };
}

/**
 * Accept a pending connection request
 */
export async function acceptConnectionRequest(connectionId: string): Promise<{ success: boolean; error?: string }> {
    const { error } = await supabase
        .from('connections')
        .update({ status: 'accepted', updated_at: new Date().toISOString() })
        .eq('id', connectionId);

    if (error) return { success: false, error: error.message };
    return { success: true };
}

/**
 * Reject a pending connection request
 */
export async function rejectConnectionRequest(connectionId: string): Promise<{ success: boolean; error?: string }> {
    const { error } = await supabase
        .from('connections')
        .update({ status: 'rejected', updated_at: new Date().toISOString() })
        .eq('id', connectionId);

    if (error) return { success: false, error: error.message };
    return { success: true };
}

/**
 * Remove an existing connection (works for either party)
 */
export async function removeConnection(userId: string): Promise<{ success: boolean; error?: string }> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: 'Not authenticated' };

    const { error } = await supabase
        .from('connections')
        .delete()
        .or(`and(requester_id.eq.${user.id},addressee_id.eq.${userId}),and(requester_id.eq.${userId},addressee_id.eq.${user.id})`);

    if (error) return { success: false, error: error.message };
    return { success: true };
}

// =====================================================
// Connection Queries
// =====================================================

/**
 * Get all 1st degree connections (accepted)
 */
export async function getMyConnections(): Promise<ConnectedUser[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];

    // Get connection data
    const { data: connections, error } = await supabase
        .from('connections')
        .select(`
            id,
            requester_id,
            addressee_id,
            status,
            updated_at
        `)
        .eq('status', 'accepted')
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

    if (error || !connections) return [];

    // Get the other user's ID for each connection
    const otherUserIds = connections.map(c =>
        c.requester_id === user.id ? c.addressee_id : c.requester_id
    );

    if (otherUserIds.length === 0) return [];

    // Fetch profiles for these users
    const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url, title, location, education')
        .in('id', otherUserIds);

    if (!profiles) return [];

    // Map profiles with connection info
    return profiles.map(profile => {
        const connection = connections.find(c =>
            c.requester_id === profile.id || c.addressee_id === profile.id
        );
        return {
            ...profile,
            connection_id: connection?.id,
            connection_status: 'accepted' as const,
            network_degree: 1 as const,
            is_requester: connection?.requester_id === user.id
        };
    });
}

/**
 * Get pending connection requests (incoming)
 */
export async function getPendingRequests(): Promise<ConnectedUser[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];

    const { data: connections, error } = await supabase
        .from('connections')
        .select(`
            id,
            requester_id,
            status
        `)
        .eq('status', 'pending')
        .eq('addressee_id', user.id);

    if (error || !connections || connections.length === 0) return [];

    const requesterIds = connections.map(c => c.requester_id);

    const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url, title, location, education')
        .in('id', requesterIds);

    if (!profiles) return [];

    return profiles.map(profile => {
        const connection = connections.find(c => c.requester_id === profile.id);
        return {
            ...profile,
            connection_id: connection?.id,
            connection_status: 'pending' as const,
            network_degree: null,
            is_requester: false
        };
    });
}

/**
 * Get connection count for a user
 */
export async function getConnectionCount(userId?: string): Promise<number> {
    const targetId = userId || (await supabase.auth.getUser()).data.user?.id;
    if (!targetId) return 0;

    const { count, error } = await supabase
        .from('connections')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'accepted')
        .or(`requester_id.eq.${targetId},addressee_id.eq.${targetId}`);

    if (error) return 0;
    return count || 0;
}

/**
 * Get connection status between current user and another user
 */
export async function getConnectionStatus(otherUserId: string): Promise<{
    status: 'none' | 'pending' | 'accepted' | 'rejected';
    connectionId?: string;
    isRequester?: boolean;
}> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { status: 'none' };

    const { data, error } = await supabase
        .from('connections')
        .select('id, status, requester_id')
        .or(`and(requester_id.eq.${user.id},addressee_id.eq.${otherUserId}),and(requester_id.eq.${otherUserId},addressee_id.eq.${user.id})`)
        .single();

    if (error || !data) return { status: 'none' };

    return {
        status: data.status,
        connectionId: data.id,
        isRequester: data.requester_id === user.id
    };
}

// =====================================================
// Suggestions & Network Degrees
// =====================================================

/**
 * Get all users with their network degree relative to current user
 */
export async function getAllUsersWithDegree(): Promise<ConnectedUser[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];

    // Get all profiles except current user
    const { data: profiles, error } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url, title, location, education')
        .neq('id', user.id)
        .limit(100);

    if (error || !profiles) return [];

    // Get all connections involving current user
    const { data: myConnections } = await supabase
        .from('connections')
        .select('id, requester_id, addressee_id, status')
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

    // Build connection map
    const connectionMap = new Map<string, { id: string; status: string; isRequester: boolean }>();
    myConnections?.forEach(c => {
        const otherId = c.requester_id === user.id ? c.addressee_id : c.requester_id;
        connectionMap.set(otherId, {
            id: c.id,
            status: c.status,
            isRequester: c.requester_id === user.id
        });
    });

    // Get 1st degree connection IDs
    const firstDegreeIds = new Set<string>();
    myConnections?.filter(c => c.status === 'accepted').forEach(c => {
        const otherId = c.requester_id === user.id ? c.addressee_id : c.requester_id;
        firstDegreeIds.add(otherId);
    });

    // Get 2nd degree with mutual counts
    const secondDegreeMap = new Map<string, number>();
    if (firstDegreeIds.size > 0) {
        // Get connections of 1st degree friends
        const { data: friendConnections } = await supabase
            .from('connections')
            .select('requester_id, addressee_id')
            .eq('status', 'accepted')
            .or([...firstDegreeIds].map(id => `requester_id.eq.${id},addressee_id.eq.${id}`).join(','));

        friendConnections?.forEach(c => {
            const friendId = firstDegreeIds.has(c.requester_id) ? c.requester_id : c.addressee_id;
            const foafId = c.requester_id === friendId ? c.addressee_id : c.requester_id;

            // Skip if it's the current user or already a 1st degree connection
            if (foafId === user.id || firstDegreeIds.has(foafId)) return;

            secondDegreeMap.set(foafId, (secondDegreeMap.get(foafId) || 0) + 1);
        });
    }

    // Map profiles with degree info
    return profiles.map(profile => {
        const conn = connectionMap.get(profile.id);
        let networkDegree: 1 | 2 | 3 | null = null;
        let mutualCount = 0;

        if (firstDegreeIds.has(profile.id)) {
            networkDegree = 1;
        } else if (secondDegreeMap.has(profile.id)) {
            networkDegree = 2;
            mutualCount = secondDegreeMap.get(profile.id) || 0;
        }
        // Note: 3rd degree calculation is expensive, skip for now

        return {
            ...profile,
            connection_id: conn?.id,
            connection_status: conn?.status as any || null,
            network_degree: networkDegree,
            mutual_count: mutualCount,
            is_requester: conn?.isRequester
        };
    });
}

/**
 * Get connection suggestions (prioritize 2nd degree, then by location/college)
 */
export async function getSuggestions(): Promise<ConnectedUser[]> {
    const users = await getAllUsersWithDegree();

    // Filter out already connected users
    const notConnected = users.filter(u =>
        u.connection_status !== 'accepted' && u.connection_status !== 'pending'
    );

    // Sort by priority: 2nd degree (by mutual count), then 3rd degree, then others
    return notConnected.sort((a, b) => {
        // 2nd degree with most mutuals first
        if (a.network_degree === 2 && b.network_degree !== 2) return -1;
        if (b.network_degree === 2 && a.network_degree !== 2) return 1;
        if (a.network_degree === 2 && b.network_degree === 2) {
            return (b.mutual_count || 0) - (a.mutual_count || 0);
        }
        // Then 3rd degree
        if (a.network_degree === 3 && b.network_degree !== 3) return -1;
        if (b.network_degree === 3 && a.network_degree !== 3) return 1;
        return 0;
    });
}
