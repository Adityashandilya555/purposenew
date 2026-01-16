/**
 * Future Tools for Mates Tab
 * 
 * This file contains preserved core logic from removed features.
 * The logic is commented out for future reference and can be reused
 * when implementing the Mates tab functionality.
 * 
 * CONTENTS:
 * 1. MENTIONS LOGIC - @mention parsing, creating mention records
 * 2. CONNECTIONS LOGIC - 1st/2nd/3rd degree network calculations
 * 3. PROFILE ROUTING - Navigation patterns for viewing user profiles
 */

// =============================================================================
// SECTION 1: MENTIONS LOGIC
// =============================================================================
// 
// Core functionality for @mention system:
// - Parse mentions from text content
// - Create mention records in database
// - Find users by their names
// - Subscribe to real-time mention notifications
// 
// Database tables involved: user_mentions, profiles, thread_comments
//

/*
// --- Types ---
interface ThreadMember {
    user_id: string;
    full_name: string;
    avatar_url: string | null;
}

interface MentionFeedItem {
    mention_id: string;
    source_type: 'thread_comment' | 'custom_room_post';
    source_id: string;
    thread_room_id: string | null;
    thread_title: string | null;
    mentioned_by_user_id: string;
    mentioned_by_name: string;
    mentioned_by_avatar: string | null;
    comment_content: string | null;
    created_at: string;
}

// --- Parse @mentions from text ---
function parseMentions(text: string): string[] {
    const mentionRegex = /@(\w+(?:\s+\w+)?)/g;
    const mentions: string[] = [];
    let match;
    while ((match = mentionRegex.exec(text)) !== null) {
        mentions.push(match[1]);
    }
    return [...new Set(mentions)]; // Remove duplicates
}

// --- Find user IDs by name ---
async function findUsersByNames(names: string[]): Promise<{ name: string; userId: string }[]> {
    if (names.length === 0) return [];
    const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('full_name', names);
    if (error) return [];
    return (data || []).map(user => ({
        name: user.full_name,
        userId: user.id
    }));
}

// --- Create mention records ---
async function createMentions(
    sourceType: 'thread_comment' | 'custom_room_post',
    sourceId: string,
    threadRoomId: string | null,
    mentionedUserIds: string[]
): Promise<{ success: boolean; error?: string }> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: 'Not authenticated' };
    if (mentionedUserIds.length === 0) return { success: true };
    
    // Filter out self-mentions
    const filteredIds = mentionedUserIds.filter(id => id !== user.id);
    if (filteredIds.length === 0) return { success: true };
    
    const mentions = filteredIds.map(userId => ({
        source_type: sourceType,
        source_id: sourceId,
        thread_room_id: threadRoomId,
        mentioned_user_id: userId,
        mentioned_by_user_id: user.id
    }));
    
    const { error } = await supabase.from('user_mentions').insert(mentions);
    if (error) return { success: false, error: error.message };
    return { success: true };
}

// --- Real-time mention subscription ---
function subscribeToMentions(userId: string, onNewMention: (mention: MentionFeedItem) => void) {
    const channel = supabase
        .channel(`user-mentions-${userId}`)
        .on(
            'postgres_changes',
            {
                event: 'INSERT',
                schema: 'public',
                table: 'user_mentions',
                filter: `mentioned_user_id=eq.${userId}`,
            },
            async (payload) => {
                // Fetch full mention data and call onNewMention
            }
        )
        .subscribe();
    
    return () => supabase.removeChannel(channel);
}
*/


// =============================================================================
// SECTION 2: CONNECTIONS LOGIC (1st, 2nd, 3rd Degree)
// =============================================================================
// 
// Core functionality for connection/network system:
// - Send/accept/reject connection requests
// - Calculate network degrees (1st = direct, 2nd = friend of friend, 3rd = etc.)
// - Get mutual connection counts
// - Get connection suggestions ranked by network proximity
// 
// Database tables involved: connections, profiles
// 
// NOTE: connectionService.ts is PRESERVED and not deleted.
// This section documents the key patterns for reference.
//

/*
// --- Types ---
interface Connection {
    id: string;
    requester_id: string;
    addressee_id: string;
    status: 'pending' | 'accepted' | 'rejected';
    created_at: string;
}

interface ConnectedUser {
    id: string;
    full_name: string;
    avatar_url: string | null;
    connection_id?: string;
    connection_status?: 'pending' | 'accepted' | 'rejected' | null;
    network_degree?: 1 | 2 | 3 | null;  // 1st, 2nd, or 3rd degree connection
    mutual_count?: number;  // Number of mutual connections (for 2nd degree)
    is_requester?: boolean;
}

// --- Send connection request ---
async function sendConnectionRequest(targetUserId: string): Promise<{ success: boolean; error?: string }> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: 'Not authenticated' };
    if (user.id === targetUserId) return { success: false, error: 'Cannot connect with yourself' };
    
    const { error } = await supabase.from('connections').insert({
        requester_id: user.id,
        addressee_id: targetUserId,
        status: 'pending'
    });
    
    if (error?.code === '23505') return { success: false, error: 'Request already exists' };
    if (error) return { success: false, error: error.message };
    return { success: true };
}

// --- Accept/Reject connection ---
async function acceptConnectionRequest(connectionId: string) {
    return supabase.from('connections')
        .update({ status: 'accepted', updated_at: new Date().toISOString() })
        .eq('id', connectionId);
}

async function rejectConnectionRequest(connectionId: string) {
    return supabase.from('connections')
        .update({ status: 'rejected', updated_at: new Date().toISOString() })
        .eq('id', connectionId);
}

// --- Calculate Network Degrees ---
// 1st degree: Direct accepted connections
// 2nd degree: Friends of friends (not directly connected)
// 3rd degree: Friends of friends of friends (expensive to calculate)
async function getAllUsersWithDegree(): Promise<ConnectedUser[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];
    
    // Get all profiles
    const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .neq('id', user.id);
    
    // Get my connections
    const { data: myConnections } = await supabase
        .from('connections')
        .select('id, requester_id, addressee_id, status')
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
    
    // Build 1st degree set (accepted connections)
    const firstDegreeIds = new Set<string>();
    myConnections?.filter(c => c.status === 'accepted').forEach(c => {
        const otherId = c.requester_id === user.id ? c.addressee_id : c.requester_id;
        firstDegreeIds.add(otherId);
    });
    
    // Build 2nd degree map (friends of friends with mutual counts)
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
            
            // Skip if current user or already 1st degree
            if (foafId === user.id || firstDegreeIds.has(foafId)) return;
            
            secondDegreeMap.set(foafId, (secondDegreeMap.get(foafId) || 0) + 1);
        });
    }
    
    // Map profiles with degree info
    return profiles.map(profile => {
        let networkDegree: 1 | 2 | 3 | null = null;
        let mutualCount = 0;
        
        if (firstDegreeIds.has(profile.id)) {
            networkDegree = 1;
        } else if (secondDegreeMap.has(profile.id)) {
            networkDegree = 2;
            mutualCount = secondDegreeMap.get(profile.id) || 0;
        }
        
        return { ...profile, network_degree: networkDegree, mutual_count: mutualCount };
    });
}

// --- Get connection suggestions (prioritize by network proximity) ---
async function getSuggestions(): Promise<ConnectedUser[]> {
    const users = await getAllUsersWithDegree();
    const notConnected = users.filter(u => 
        u.connection_status !== 'accepted' && u.connection_status !== 'pending'
    );
    
    // Sort: 2nd degree (by mutual count) > 3rd degree > others
    return notConnected.sort((a, b) => {
        if (a.network_degree === 2 && b.network_degree !== 2) return -1;
        if (b.network_degree === 2 && a.network_degree !== 2) return 1;
        if (a.network_degree === 2 && b.network_degree === 2) {
            return (b.mutual_count || 0) - (a.mutual_count || 0);
        }
        return 0;
    });
}
*/


// =============================================================================
// SECTION 3: PROFILE ROUTING PATTERN
// =============================================================================
// 
// Pattern for navigating to view another user's profile.
// Used when clicking on a user avatar/name in threads, comments, or member lists.
//

/*
// --- In parent component (e.g., App.tsx) ---
const [viewingProfileUserId, setViewingProfileUserId] = useState<string | null>(null);

// Pass down the handler
<ChildComponent
    onViewProfile={(userId) => {
        setViewingProfileUserId(userId);
        setViewMode('profileVisitor');
    }}
/>

// Render the profile visitor view
{viewMode === 'profileVisitor' && viewingProfileUserId && (
    <ProfileVisitorView
        userId={viewingProfileUserId}
        currentUserId={currentUser?.id || null}
        onBack={() => {
            setViewingProfileUserId(null);
            setViewMode('feed');  // Return to previous view
        }}
    />
)}

// --- In child component (e.g., MembersList) ---
interface Props {
    onViewProfile?: (userId: string) => void;
}

// Usage in component
<button onClick={() => onViewProfile?.(member.user_id)}>
    <Avatar src={member.avatar_url} />
    <span>{member.full_name}</span>
</button>

// --- ProfileVisitorView component props ---
interface ProfileVisitorViewProps {
    userId: string;           // The profile to view
    currentUserId: string;    // Current logged-in user (for connection actions)
    onBack: () => void;       // Navigation back
}
*/

export { };
