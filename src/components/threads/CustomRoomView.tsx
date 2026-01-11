/**
 * Custom Room View
 * 
 * Private conversation view for a custom room (3-6 similar users).
 * Shows members, chat, and option to exit.
 */

import { useEffect, useState, useRef } from 'react';
import { ArrowLeft, Send, Users, Loader2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import ReactMarkdown from 'react-markdown';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import {
    ThreadCustomRoom,
    getRoomMembers
} from '../../lib/eventGroupingService';

interface CustomRoomViewProps {
    roomId: string;
    onBack: () => void;
}

interface RoomMessage {
    id: string;
    user_id: string;
    content: string;
    created_at: string;
    profile?: {
        full_name: string;
        avatar_url: string | null;
    };
}

interface RoomMember {
    id: string;
    user_id: string;
    profile?: {
        full_name: string;
        avatar_url: string | null;
    };
}

export function CustomRoomView({ roomId, onBack }: CustomRoomViewProps) {
    const { user } = useAuth();
    const [room, setRoom] = useState<ThreadCustomRoom | null>(null);
    const [members, setMembers] = useState<RoomMember[]>([]);
    const [messages, setMessages] = useState<RoomMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        loadRoom();
        subscribeToMessages();
    }, [roomId]);

    useEffect(() => {
        if (messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages]);

    async function loadRoom() {
        setLoading(true);
        try {
            // Get room details
            const { data: roomData } = await supabase
                .from('thread_custom_rooms')
                .select('*')
                .eq('id', roomId)
                .single();

            if (roomData) setRoom(roomData);

            // Get members with profiles
            const roomMembers = await getRoomMembers(roomId);
            const membersWithProfiles = await Promise.all(
                roomMembers.map(async (m) => {
                    const { data: profile } = await supabase
                        .from('profiles')
                        .select('full_name, avatar_url')
                        .eq('id', m.user_id)
                        .single();
                    return { ...m, profile: profile || undefined };
                })
            );
            setMembers(membersWithProfiles);

            // Get messages (we'll use a simple table for room messages)
            // Note: This assumes you have a custom_room_messages table
            // For now, we'll create it in the migration
            const { data: messagesData } = await supabase
                .from('custom_room_messages')
                .select(`
          *,
          profile:profiles!user_id(full_name, avatar_url)
        `)
                .eq('room_id', roomId)
                .order('created_at', { ascending: true });

            if (messagesData) {
                setMessages(messagesData.map((m: any) => ({
                    ...m,
                    profile: m.profile
                })));
            }
        } catch (error) {
            console.error('Error loading room:', error);
        } finally {
            setLoading(false);
        }
    }

    function subscribeToMessages() {
        const channel = supabase
            .channel(`room-${roomId}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'custom_room_messages',
                    filter: `room_id=eq.${roomId}`
                },
                async (payload) => {
                    const newMsg = payload.new as any;
                    const { data: profile } = await supabase
                        .from('profiles')
                        .select('full_name, avatar_url')
                        .eq('id', newMsg.user_id)
                        .single();

                    setMessages(prev => [...prev, { ...newMsg, profile: profile || undefined }]);
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }

    async function handleSend() {
        const content = inputRef.current?.value?.trim();
        if (!content || !user || sending) return;

        setSending(true);
        if (inputRef.current) inputRef.current.value = '';

        try {
            await supabase
                .from('custom_room_messages')
                .insert({
                    room_id: roomId,
                    user_id: user.id,
                    content
                });
        } catch (error) {
            console.error('Error sending message:', error);
        } finally {
            setSending(false);
        }
    }

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-slate-950">
            {/* Header */}
            <div className="px-4 py-3 border-b border-white/5 flex items-center gap-3">
                <button
                    onClick={onBack}
                    className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
                >
                    <ArrowLeft className="w-5 h-5 text-slate-400" />
                </button>
                <div className="flex-1">
                    <h2 className="text-white font-semibold">Your Room</h2>
                    <p className="text-slate-400 text-sm">{members.length} members</p>
                </div>
            </div>

            {/* Members strip */}
            <div className="px-4 py-3 border-b border-white/5 bg-slate-900/50">
                <div className="flex items-center gap-3 overflow-x-auto">
                    {members.map((member) => (
                        <div
                            key={member.id}
                            className="flex flex-col items-center flex-shrink-0"
                        >
                            <div className="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-br from-purple-500 to-pink-500 mb-1">
                                {member.profile?.avatar_url ? (
                                    <img
                                        src={member.profile.avatar_url}
                                        alt=""
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-white">
                                        {member.profile?.full_name?.charAt(0) || '?'}
                                    </div>
                                )}
                            </div>
                            <span className="text-xs text-slate-400 truncate max-w-[60px]">
                                {member.user_id === user?.id
                                    ? 'You'
                                    : member.profile?.full_name?.split(' ')[0] || 'Member'}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                {messages.length === 0 ? (
                    <div className="text-center py-12">
                        <Users className="w-12 h-12 text-slate-600 mx-auto mb-4" />
                        <p className="text-slate-400">No messages yet</p>
                        <p className="text-slate-500 text-sm mt-1">
                            Start the conversation!
                        </p>
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isOwn = msg.user_id === user?.id;

                        return (
                            <div
                                key={msg.id}
                                className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                            >
                                <div className={`flex items-start gap-2 max-w-[75%] ${isOwn ? 'flex-row-reverse' : ''}`}>
                                    <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-gradient-to-br from-purple-500 to-pink-500">
                                        {msg.profile?.avatar_url ? (
                                            <img src={msg.profile.avatar_url} alt="" className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-white text-sm">
                                                {msg.profile?.full_name?.charAt(0) || '?'}
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        {!isOwn && (
                                            <span className="text-xs text-slate-400 mb-1 block">
                                                {msg.profile?.full_name?.split(' ')[0] || 'Member'}
                                            </span>
                                        )}
                                        <div className={`rounded-2xl p-3 ${isOwn
                                                ? 'bg-purple-600 text-white'
                                                : 'bg-slate-800 text-slate-100'
                                            }`}>
                                            <ReactMarkdown
                                                components={{
                                                    p: (props) => <p className="mb-0" {...props} />
                                                }}
                                            >
                                                {msg.content}
                                            </ReactMarkdown>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="px-4 py-3 border-t border-white/5">
                <div className="flex gap-2">
                    <Input
                        ref={inputRef}
                        onKeyPress={handleKeyPress}
                        placeholder="Say something..."
                        className="flex-1 bg-slate-800 border-slate-700 text-white"
                    />
                    <Button
                        onClick={handleSend}
                        disabled={sending}
                        className="bg-purple-600 hover:bg-purple-500"
                    >
                        {sending ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                            <Send className="w-5 h-5" />
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
}
