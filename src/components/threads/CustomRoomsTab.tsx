/**
 * Custom Rooms Tab
 * 
 * Displays custom rooms inside a thread view.
 * Users can see available rooms and join their assigned room.
 */

import { useEffect, useState } from 'react';
import { Users, ArrowRight, Loader2 } from 'lucide-react';
import {
    ThreadCustomRoom,
    ThreadCustomRoomMember,
    getThreadCustomRooms,
    getRoomMembers,
    getUserRooms
} from '../../lib/eventGroupingService';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface CustomRoomsTabProps {
    threadRoomId: string;
    onEnterRoom: (roomId: string) => void;
}

interface RoomWithMembers extends ThreadCustomRoom {
    members: (ThreadCustomRoomMember & { profile?: { full_name: string; avatar_url: string | null } })[];
}

export function CustomRoomsTab({ threadRoomId, onEnterRoom }: CustomRoomsTabProps) {
    const { user } = useAuth();
    const [rooms, setRooms] = useState<RoomWithMembers[]>([]);
    const [userRoomId, setUserRoomId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadRooms();
    }, [threadRoomId]);

    async function loadRooms() {
        setLoading(true);
        try {
            // Get all rooms for this thread
            const threadRooms = await getThreadCustomRooms(threadRoomId);

            // Load members for each room with profiles
            const roomsWithMembers: RoomWithMembers[] = await Promise.all(
                threadRooms.map(async (room) => {
                    const members = await getRoomMembers(room.id);

                    // Fetch profiles for members
                    const memberProfiles = await Promise.all(
                        members.map(async (member) => {
                            const { data: profile } = await supabase
                                .from('profiles')
                                .select('full_name, avatar_url')
                                .eq('id', member.user_id)
                                .single();
                            return { ...member, profile: profile || undefined };
                        })
                    );

                    return { ...room, members: memberProfiles };
                })
            );

            setRooms(roomsWithMembers);

            // Find if user is in any room
            if (user) {
                const userRoom = roomsWithMembers.find(r =>
                    r.members.some(m => m.user_id === user.id)
                );
                setUserRoomId(userRoom?.id || null);
            }
        } catch (error) {
            console.error('Error loading rooms:', error);
        } finally {
            setLoading(false);
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
            </div>
        );
    }

    if (rooms.length === 0) {
        return (
            <div className="text-center py-12">
                <Users className="w-12 h-12 text-slate-600 mx-auto mb-4" />
                <p className="text-slate-400">No rooms yet</p>
                <p className="text-slate-500 text-sm mt-1">
                    Rooms are created as people complete the event conversation
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-4 p-4">
            <div className="text-sm text-slate-400 mb-4">
                {rooms.length} room{rooms.length !== 1 ? 's' : ''} with similar people
            </div>

            {rooms.map((room) => {
                const isUserRoom = room.id === userRoomId;

                return (
                    <div
                        key={room.id}
                        className={`bg-slate-800/50 rounded-xl p-4 border transition-all ${isUserRoom
                                ? 'border-purple-500/50 bg-purple-500/10'
                                : 'border-slate-700/50 hover:border-slate-600'
                            }`}
                    >
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                    <Users className="w-4 h-4 text-slate-400" />
                                    <span className="text-white font-medium">
                                        {room.member_count} / {room.max_members} members
                                    </span>
                                    {isUserRoom && (
                                        <span className="px-2 py-0.5 bg-purple-500/20 text-purple-300 text-xs rounded-full">
                                            Your Room
                                        </span>
                                    )}
                                </div>

                                {/* Member avatars */}
                                <div className="flex -space-x-2 mb-3">
                                    {room.members.slice(0, 6).map((member, idx) => (
                                        <div
                                            key={member.id}
                                            className="w-8 h-8 rounded-full border-2 border-slate-800 overflow-hidden bg-gradient-to-br from-purple-500 to-pink-500"
                                            title={member.profile?.full_name || 'Anonymous'}
                                        >
                                            {member.profile?.avatar_url ? (
                                                <img
                                                    src={member.profile.avatar_url}
                                                    alt=""
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-white text-xs">
                                                    {member.profile?.full_name?.charAt(0) || '?'}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                    {room.member_count > 6 && (
                                        <div className="w-8 h-8 rounded-full border-2 border-slate-800 bg-slate-700 flex items-center justify-center text-white text-xs">
                                            +{room.member_count - 6}
                                        </div>
                                    )}
                                </div>

                                {/* Member names */}
                                <p className="text-slate-400 text-sm">
                                    {room.members
                                        .slice(0, 3)
                                        .map(m => m.profile?.full_name?.split(' ')[0] || 'Anonymous')
                                        .join(', ')}
                                    {room.member_count > 3 && ` and ${room.member_count - 3} others`}
                                </p>
                            </div>

                            <button
                                onClick={() => onEnterRoom(room.id)}
                                className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 ${isUserRoom
                                        ? 'bg-purple-600 hover:bg-purple-500 text-white'
                                        : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
                                    }`}
                            >
                                {isUserRoom ? 'Enter' : 'View'}
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
