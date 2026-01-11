/**
 * Event Chat Interface
 * 
 * Dedicated chat interface for event mode with 3-persona flow.
 * Shows personas with handoffs, no interjections, extracts params.
 * Enhanced with glassmorphism, persona-based colors, and premium styling.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { Send, Loader2, Trash2, Sparkles } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../ui/alert-dialog';
import ReactMarkdown from 'react-markdown';
import { toast } from 'sonner';

import { useEventChat, EventChatMessage } from '../../hooks/useEventChat';
import { StartupEvent, EventPersona } from '../../lib/eventService';
import { useAuth } from '../../contexts/AuthContext';
import { TypewriterText } from '../ui/TypewriterText';
import { supabase } from '../../lib/supabase';

interface EventChatInterfaceProps {
    event: StartupEvent;
    personas: EventPersona[];
    onComplete: (
        sessionId: string,
        extractedParams: Record<string, any>,
        assignedRoomId: string | null,
        threadRoomId: string | null,
        isSoloRoom: boolean
    ) => void;
    onJoinRoom?: (threadRoomId: string, customRoomId: string | null) => void;
}

// Persona color configurations with gradients and glows
const PERSONA_COLORS = [
    {
        gradient: 'from-pink-500 via-rose-500 to-red-500',
        glow: 'shadow-pink-500/30',
        accent: 'text-pink-400',
        border: 'border-pink-500/30',
        bg: 'bg-pink-500/10',
        ring: 'ring-pink-500/50'
    },
    {
        gradient: 'from-blue-500 via-cyan-500 to-teal-500',
        glow: 'shadow-cyan-500/30',
        accent: 'text-cyan-400',
        border: 'border-cyan-500/30',
        bg: 'bg-cyan-500/10',
        ring: 'ring-cyan-500/50'
    },
    {
        gradient: 'from-emerald-500 via-green-500 to-teal-500',
        glow: 'shadow-emerald-500/30',
        accent: 'text-emerald-400',
        border: 'border-emerald-500/30',
        bg: 'bg-emerald-500/10',
        ring: 'ring-emerald-500/50'
    }
];

export function EventChatInterface({
    event,
    personas,
    onComplete,
    onJoinRoom
}: EventChatInterfaceProps) {
    const { user } = useAuth();
    const inputRef = useRef<HTMLInputElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const chatContainerRef = useRef<HTMLDivElement>(null);
    const animatedIdsRef = useRef<Set<string>>(new Set());
    const [showClearDialog, setShowClearDialog] = useState(false);
    const [input, setInput] = useState('');

    // User profile for avatar
    const [userProfile, setUserProfile] = useState<{ avatar_url?: string; full_name?: string } | null>(null);

    const chat = useEventChat(event, personas, user?.id || '');

    // Fetch user profile
    useEffect(() => {
        const fetchProfile = async () => {
            if (user?.id) {
                const { data } = await supabase
                    .from('profiles')
                    .select('avatar_url, full_name')
                    .eq('id', user.id)
                    .single();
                if (data) setUserProfile(data);
            }
        };
        fetchProfile();
    }, [user?.id]);

    // Initialize session on mount
    useEffect(() => {
        if (user?.id) {
            chat.initSession();
        }
    }, [user?.id, event.id]);

    // Scroll to bottom on new messages
    useEffect(() => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, [chat.messages, chat.isLoading]);

    // Call onComplete when session is complete
    useEffect(() => {
        if (chat.isComplete && chat.session) {
            onComplete(
                chat.session.id,
                chat.extractedParams,
                chat.assignedRoomId,
                chat.threadRoomId,
                chat.isSoloRoom
            );
        }
    }, [chat.isComplete, chat.session, chat.extractedParams, chat.assignedRoomId, chat.threadRoomId, chat.isSoloRoom, onComplete]);

    // Auto-focus input
    useEffect(() => {
        if (!chat.isLoading) {
            inputRef.current?.focus();
        }
    }, [chat.isLoading]);

    const handleSend = useCallback(() => {
        if (!input.trim() || chat.isLoading) return;

        chat.sendMessage(input.trim());
        setInput('');
        inputRef.current?.focus();
    }, [input, chat.isLoading, chat.sendMessage]);

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    // Get persona color/avatar with enhanced styling
    const getPersonaStyle = (order: number) => {
        const persona = personas.find(p => p.display_order === order);
        const colorConfig = PERSONA_COLORS[order - 1] || PERSONA_COLORS[0];
        return {
            ...colorConfig,
            name: persona?.name || `Persona ${order}`,
            avatar: persona?.avatar_url,
            icon: ['👋', '🤔', '✨'][order - 1] || '🎭'
        };
    };

    const currentStyle = chat.currentPersona
        ? getPersonaStyle(chat.currentPersonaOrder)
        : getPersonaStyle(1);

    return (
        <>
            <div className="flex flex-col h-full bg-[#0E0E10]">
                {/* Header - Clean Dark Style */}
                <div className="px-6 py-4 border-b border-white/5">
                    <div className="flex items-center gap-4">
                        {/* Persona Avatar - Colored gradient */}
                        <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${currentStyle.gradient} flex items-center justify-center overflow-hidden`}>
                            {currentStyle.avatar ? (
                                <img src={currentStyle.avatar} alt={currentStyle.name} className="w-full h-full object-cover" />
                            ) : (
                                <span className="text-lg">{currentStyle.icon}</span>
                            )}
                        </div>

                        {/* Event Info */}
                        <div className="flex-1">
                            <h2 className="text-white font-semibold">{event.event_name}</h2>
                            <p className="text-sm text-gray-400">
                                Chatting with {currentStyle.name}
                                {chat.currentPersonaOrder < 3 && (
                                    <span className="text-gray-500"> ({chat.currentPersonaOrder}/3)</span>
                                )}
                            </p>
                        </div>

                        {/* Delete/Clear Chat Button */}
                        <button
                            onClick={() => setShowClearDialog(true)}
                            className="p-2.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all border border-transparent hover:border-red-500/30"
                            title="Clear chat and start over"
                        >
                            <Trash2 className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Progress Indicator - Each segment in persona color */}
                    <div className="flex gap-1 mt-3">
                        {[1, 2, 3].map(order => {
                            const orderStyle = getPersonaStyle(order);
                            const isComplete = order < chat.currentPersonaOrder;
                            const isCurrent = order === chat.currentPersonaOrder;

                            return (
                                <div
                                    key={order}
                                    className={`h-1 flex-1 rounded-full transition-all ${isComplete || isCurrent
                                        ? `bg-gradient-to-r ${orderStyle.gradient}`
                                        : 'bg-white/10'
                                        } ${isCurrent ? 'animate-pulse' : ''}`}
                                />
                            );
                        })}
                    </div>
                </div>

                {/* Messages Area */}
                <div
                    ref={chatContainerRef}
                    className="flex-1 overflow-y-auto px-6 py-4 space-y-4"
                >
                    {chat.messages.map((message) => {
                        const shouldAnimate = message.role === 'assistant' && !animatedIdsRef.current.has(message.id);

                        // System message (handoff) - subtle styling
                        if (message.role === 'system') {
                            return (
                                <div key={message.id} className="text-center py-3">
                                    <span className="text-gray-500 text-sm italic">{message.content}</span>
                                </div>
                            );
                        }

                        // User message - neutral gray, no persona color
                        if (message.role === 'user') {
                            return (
                                <div key={message.id} className="flex items-end gap-3 justify-end">
                                    <div className="max-w-[65%] rounded-2xl p-4 bg-white/5 border border-white/10 text-gray-100">
                                        <p>{message.content}</p>
                                    </div>
                                    <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-gradient-to-br from-gray-600 to-gray-700">
                                        {userProfile?.avatar_url ? (
                                            <img src={userProfile.avatar_url} alt="You" className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-white text-sm">
                                                {userProfile?.full_name?.charAt(0) || user?.email?.charAt(0)?.toUpperCase() || 'U'}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        }

                        // Assistant message - persona color on avatar, name, and subtle border
                        const personaStyle = message.personaOrder ? getPersonaStyle(message.personaOrder) : currentStyle;

                        return (
                            <div key={message.id} className="flex items-start gap-3">
                                {/* Persona Avatar - colored */}
                                <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${personaStyle.gradient} flex items-center justify-center flex-shrink-0 overflow-hidden`}>
                                    {personaStyle.avatar ? (
                                        <img src={personaStyle.avatar} alt={personaStyle.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-sm">{personaStyle.icon}</span>
                                    )}
                                </div>

                                {/* Message Content */}
                                <div className="max-w-[70%]">
                                    <span className={`text-xs font-medium mb-1 block ${personaStyle.accent}`}>
                                        {message.personaName || personaStyle.name}
                                    </span>
                                    <div className={`${personaStyle.bg} border ${personaStyle.border} rounded-2xl p-4 text-gray-100`}>
                                        {shouldAnimate ? (
                                            <TypewriterText
                                                text={message.content}
                                                speed={30}
                                                onComplete={() => animatedIdsRef.current.add(message.id)}
                                            />
                                        ) : (
                                            <ReactMarkdown
                                                components={{
                                                    p: (props) => <p className="mb-2 last:mb-0" {...props} />,
                                                    strong: (props) => <strong className="font-semibold" {...props} />,
                                                    em: (props) => <em className="italic" {...props} />
                                                }}
                                            >
                                                {message.content}
                                            </ReactMarkdown>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    {/* Loading Animation - persona colored dots */}
                    {chat.isLoading && (
                        <div className="flex items-start gap-3">
                            <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${currentStyle.gradient} flex items-center justify-center`}>
                                {currentStyle.avatar ? (
                                    <img src={currentStyle.avatar} alt={currentStyle.name} className="w-full h-full object-cover rounded-lg" />
                                ) : (
                                    <span className="text-sm">{currentStyle.icon}</span>
                                )}
                            </div>
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                <div className="flex gap-1">
                                    <div className={`w-2 h-2 bg-gradient-to-br ${currentStyle.gradient} rounded-full animate-bounce`} style={{ animationDelay: '0ms' }} />
                                    <div className={`w-2 h-2 bg-gradient-to-br ${currentStyle.gradient} rounded-full animate-bounce`} style={{ animationDelay: '150ms' }} />
                                    <div className={`w-2 h-2 bg-gradient-to-br ${currentStyle.gradient} rounded-full animate-bounce`} style={{ animationDelay: '300ms' }} />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Completion State - Room Ready Screen */}
                    {chat.isComplete && (
                        <div className="text-center py-8">
                            <div className="inline-block rounded-2xl px-8 py-8 text-white bg-gradient-to-br from-slate-800/90 to-slate-900/90 border border-white/10 backdrop-blur-xl max-w-sm">
                                {/* Icon */}
                                <div className={`w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center ${chat.isSoloRoom
                                        ? 'bg-gradient-to-br from-purple-500 to-purple-600'
                                        : 'bg-gradient-to-br from-cyan-500 to-teal-500'
                                    }`}>
                                    <span className="text-3xl">{chat.isSoloRoom ? '⭐' : '🎉'}</span>
                                </div>

                                {/* Title */}
                                <h3 className="font-bold text-xl mb-2">
                                    {chat.isSoloRoom ? "You're Unique!" : 'Your Room is Ready!'}
                                </h3>

                                {/* Description */}
                                <p className="text-gray-300 text-sm mb-6">
                                    {chat.isSoloRoom
                                        ? "You're the first with these insights. Join the main discussion while we find your match!"
                                        : "We've found others who shared similar experiences. Join your custom room to connect!"}
                                </p>

                                {/* Room Info Badge */}
                                {!chat.isSoloRoom && chat.assignedRoomId && (
                                    <div className="mb-6 p-3 bg-white/5 rounded-xl border border-cyan-500/30">
                                        <div className="flex items-center justify-center gap-2 text-cyan-400">
                                            <span className="text-lg">👥</span>
                                            <span className="text-sm font-medium">Matched with similar minds</span>
                                        </div>
                                    </div>
                                )}

                                {/* Join Room Button */}
                                {chat.threadRoomId && onJoinRoom && (
                                    <button
                                        onClick={() => onJoinRoom(chat.threadRoomId!, chat.assignedRoomId)}
                                        className={`w-full py-3 px-6 rounded-xl font-semibold transition-all transform hover:scale-[1.02] ${chat.isSoloRoom
                                                ? 'bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-400 hover:to-purple-500 shadow-lg shadow-purple-500/30'
                                                : 'bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 shadow-lg shadow-cyan-500/30'
                                            }`}
                                    >
                                        {chat.isSoloRoom ? 'Join Main Discussion →' : 'Join Your Room →'}
                                    </button>
                                )}

                                {/* Fallback if no thread */}
                                {!chat.threadRoomId && (
                                    <p className="text-gray-500 text-xs">
                                        Room setup in progress...
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>

                {/* Input Area - Neutral with cyan send button */}
                {!chat.isComplete && (
                    <div className="px-6 py-4 border-t border-white/5">
                        <div className="flex gap-3">
                            <Input
                                ref={inputRef}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyPress={handleKeyPress}
                                placeholder="Type your response..."
                                disabled={chat.isLoading}
                                className="flex-1 bg-white/5 border-white/10 text-white placeholder:text-gray-500"
                            />
                            <Button
                                onClick={handleSend}
                                disabled={!input.trim() || chat.isLoading}
                                className="bg-cyan-500 hover:bg-cyan-600 text-white px-6 transition-colors"
                            >
                                {chat.isLoading ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                ) : (
                                    <Send className="w-5 h-5" />
                                )}
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            {/* Clear Chat Confirmation Dialog */}
            <AlertDialog open={showClearDialog} onOpenChange={setShowClearDialog}>
                <AlertDialogContent className="bg-[#0E0E10] border border-white/10">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-white">Clear Chat?</AlertDialogTitle>
                        <AlertDialogDescription className="text-gray-400">
                            This will reset your conversation and start fresh with Persona 1.
                            All your progress will be lost.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="bg-white/5 border-white/10 text-white hover:bg-white/10">
                            Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={async () => {
                                setShowClearDialog(false);
                                await chat.resetSession();
                                animatedIdsRef.current.clear();
                                setInput('');
                                // Re-initialize session after DB delete
                                await chat.initSession();
                                toast.success('Chat cleared! Starting fresh.');
                            }}
                            className="bg-red-600 text-white hover:bg-red-700"
                        >
                            Clear Chat
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

