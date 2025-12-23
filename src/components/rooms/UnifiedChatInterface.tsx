/**
 * UnifiedChatInterface Component
 * 
 * Single-thread chat interface with multi-voice persona system.
 * Features:
 * - Primary persona responses with interjection support
 * - Gravitation UI: "Continue with [Persona]" buttons
 * - String moment detection and creation prompts
 * - Seamless persona switching via gravitation
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2, Sparkles, Trash2, ArrowRight, X } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';

import { useUnifiedChat, UnifiedMessage } from '../../hooks/useUnifiedChat';
import { useGatekeeperFlow } from '../../hooks/useGatekeeperFlow';
import { useAuth } from '../../contexts/AuthContext';
import { PersonaHopDialog } from '../gatekeeper/PersonaHopDialog';
import { PERSONA_METADATA } from '../../lib/personaConfigs';
import { TypewriterText } from '../ui/TypewriterText';
import { supabase } from '../../lib/supabase';
import { DEFAULT_ROOM_ID } from '../../lib/constants';
import { MultiVoiceResponse, PersonaPerspective, StringMoment } from '../../types/multiVoice';
import { StringCreationModal } from '../StringCreationModal';
import { ImageLightbox } from '../ui/ImageLightbox';
import {
    InterjectionBubble,
    StringMomentIndicator,
    HandoffMessage,
    parseMultiVoiceContent,
    getPersonaIdFromName
} from './chat';

interface UnifiedChatInterfaceProps {
    onPersonaChange?: (personaId: string) => void;
    unlockedPersonas: string[];
    onUnlockPersona?: (personaId: string) => void;
    onClearChat?: () => void;
    onViewString?: (stringId: string) => void;
}

export function UnifiedChatInterface({
    onPersonaChange,
    unlockedPersonas: externalUnlockedPersonas,
    onUnlockPersona,
    onClearChat,
    onViewString
}: UnifiedChatInterfaceProps) {
    const { user } = useAuth();
    const inputRef = useRef<HTMLInputElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const chatContainerRef = useRef<HTMLDivElement>(null);

    // Track which messages have been animated
    const animatedMessageIdsRef = useRef<Set<string>>(new Set());

    // User profile for avatar
    const [userProfile, setUserProfile] = useState<{ avatar_url?: string; full_name?: string } | null>(null);

    // Input state
    const [input, setInput] = useState('');

    // Use the unified chat hook
    const chat = useUnifiedChat(DEFAULT_ROOM_ID, user?.id || '');

    // Use gatekeeper flow for Kai's greeting
    const gatekeeper = useGatekeeperFlow(DEFAULT_ROOM_ID, user?.id || '');

    // Track if we've shown the greeting
    const [greetingShown, setGreetingShown] = useState(false);

    // Lightbox state for viewing persona avatars
    const [lightbox, setLightbox] = useState<{ isOpen: boolean; imageUrl: string; personaName: string }>({
        isOpen: false,
        imageUrl: '',
        personaName: ''
    });

    const openLightbox = (imageUrl: string, personaName: string) => {
        setLightbox({ isOpen: true, imageUrl, personaName });
    };

    const closeLightbox = () => {
        setLightbox({ isOpen: false, imageUrl: '', personaName: '' });
    };

    // Sync external unlocked personas -> chat
    useEffect(() => {
        externalUnlockedPersonas.forEach(id => {
            if (!chat.unlockedPersonas.includes(id)) {
                chat.unlockPersona(id);
            }
        });
    }, [externalUnlockedPersonas]);

    // Sync chat unlocked personas -> external (for forced handoffs)
    // This ensures that when a persona is unlocked via forced handoff in the chat,
    // it propagates back to App.tsx so the sidebar updates
    useEffect(() => {
        chat.unlockedPersonas.forEach(id => {
            if (!externalUnlockedPersonas.includes(id) && onUnlockPersona) {
                onUnlockPersona(id);
            }
        });
    }, [chat.unlockedPersonas, externalUnlockedPersonas, onUnlockPersona]);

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

    // Scroll to bottom on new messages - use scrollTop to prevent parent container scrolling
    const scrollToBottom = useCallback(() => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, []);

    useEffect(() => {
        scrollToBottom();
    }, [chat.messages, chat.isLoading, scrollToBottom]);

    // Initialize gatekeeper greeting when no messages and not loading
    useEffect(() => {
        if (!chat.loadingMessages && chat.messages.length === 0 && !greetingShown && user?.id) {
            gatekeeper.initializeWithGreeting();
            setGreetingShown(true);
        }
    }, [chat.loadingMessages, chat.messages.length, greetingShown, user?.id]);

    // Auto-focus input
    useEffect(() => {
        if (!chat.isLoading && !chat.loadingMessages) {
            inputRef.current?.focus();
        }
    }, [chat.isLoading, chat.loadingMessages]);

    // Re-focus on click within container
    const handleContainerClick = useCallback((e: React.MouseEvent) => {
        const target = e.target as HTMLElement;
        if (!target.closest('button') && !target.closest('a') && !target.closest('[role="button"]')) {
            inputRef.current?.focus();
        }
    }, []);

    // Handle wheel scroll
    const handleWheel = useCallback((e: React.WheelEvent) => {
        const container = chatContainerRef.current;
        if (!container) return;

        const { scrollTop, scrollHeight, clientHeight } = container;
        const atTop = scrollTop === 0;
        const atBottom = scrollTop + clientHeight >= scrollHeight - 1;

        if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atBottom)) {
            e.stopPropagation();
        }
    }, []);

    // Handle send message
    const handleSend = async () => {
        if (!input.trim() || chat.isLoading || !user) return;

        const message = input.trim();
        setInput('');

        try {
            await chat.handleMessage(message);
        } catch (error) {
            console.error('Failed to send message:', error);
            toast.error('Failed to get response');
        }

        inputRef.current?.focus();
    };

    // Handle key press
    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    // Handle gravitation to a new persona
    const handleGravitate = (personaId: string) => {
        chat.handleGravitation(personaId);
        onPersonaChange?.(personaId);
        onUnlockPersona?.(personaId);
        toast.success(`Now chatting primarily with ${chat.getPersonaName(personaId)}`);
    };

    // Handle persona switch from hop dialog
    const handleAcceptHop = async () => {
        await chat.acceptHopSuggestion();
        onUnlockPersona?.(chat.pendingHopSuggestion?.personaId || '');
        onPersonaChange?.(chat.pendingHopSuggestion?.personaId || '');
    };

    // Get current persona metadata
    const currentPersona = PERSONA_METADATA[chat.activePersonaId];
    const currentColor = currentPersona?.color || 'from-cyan-400 to-blue-500';

    /**
     * Render a multi-voice message with interjections and gravitation buttons
     */
    const renderMultiVoiceMessage = (message: UnifiedMessage, shouldAnimate: boolean) => {
        const metadata = message.metadata;
        const multiVoice = metadata?.multiVoiceResponse;

        // If we have structured multi-voice data, use it
        if (multiVoice) {
            return renderStructuredMultiVoice(message, multiVoice, shouldAnimate);
        }

        // Otherwise, try to parse from content format
        const parsed = parseMultiVoiceContent(message.content);

        if (parsed.primary || parsed.interjections.length > 0) {
            return renderParsedMultiVoice(message, parsed, shouldAnimate);
        }

        // Fallback: render as simple message
        return renderSimpleMessage(message, shouldAnimate);
    };

    /**
     * Render structured multi-voice response
     */
    const renderStructuredMultiVoice = (
        message: UnifiedMessage,
        multiVoice: MultiVoiceResponse,
        shouldAnimate: boolean
    ) => {
        const primaryPersona = PERSONA_METADATA[multiVoice.primaryResponse.personaId];
        const primaryColor = primaryPersona?.color || currentColor;

        return (
            <div className="space-y-3 w-full max-w-[75%]">
                {/* Primary Response */}
                <div className="flex items-start gap-3">
                    <button
                        onClick={() => primaryPersona?.avatar && openLightbox(primaryPersona.avatar, multiVoice.primaryResponse.personaName)}
                        className={`w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-gradient-to-br ${primaryColor} cursor-pointer hover:ring-2 hover:ring-cyan-400/50 transition-all`}
                        title={`View ${multiVoice.primaryResponse.personaName}'s photo`}
                    >
                        {primaryPersona?.avatar ? (
                            <img src={primaryPersona.avatar} alt={multiVoice.primaryResponse.personaName} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-white text-sm">
                                {primaryPersona?.icon || '✨'}
                            </div>
                        )}
                    </button>
                    <div className="flex-1">
                        <div className="text-xs text-cyan-400 font-medium mb-1">
                            {multiVoice.primaryResponse.personaName}
                        </div>
                        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4 text-gray-100">
                            {shouldAnimate ? (
                                <TypewriterText
                                    text={multiVoice.primaryResponse.message}
                                    speed={30}
                                    onComplete={() => {
                                        animatedMessageIdsRef.current.add(message.id);
                                        scrollToBottom();
                                    }}
                                />
                            ) : (
                                <ReactMarkdown
                                    components={{
                                        p: (props) => <p className="mb-2 last:mb-0" {...props} />,
                                        strong: (props) => <strong className="font-semibold" {...props} />,
                                        em: (props) => <em className="italic" {...props} />
                                    }}
                                >
                                    {multiVoice.primaryResponse.message}
                                </ReactMarkdown>
                            )}
                        </div>
                    </div>
                </div>

                {/* Interjections */}
                {multiVoice.interjections.map((interjection, idx) => (
                    <InterjectionBubble
                        key={`${message.id}-interjection-${idx}`}
                        interjection={interjection}
                        onGravitate={() => handleGravitate(interjection.personaId)}
                    />
                ))}

                {/* Kai Guidance */}
                {multiVoice.kaiGuidance && (
                    <div className="text-center py-2">
                        <div className="inline-block bg-white/5 border border-white/10 rounded-xl px-4 py-2">
                            <em className="text-gray-400 text-sm">
                                💭 {multiVoice.kaiGuidance}
                            </em>
                        </div>
                    </div>
                )}

                {/* String Moment Indicator */}
                {multiVoice.stringMoment?.detected && (
                    <StringMomentIndicator
                        stringMoment={multiVoice.stringMoment}
                        onCreateString={() => {
                            if (multiVoice.stringMoment) {
                                chat.handleStringMoment(multiVoice.stringMoment);
                            }
                        }}
                    />
                )}
            </div>
        );
    };

    /**
     * Render parsed multi-voice content (from text format)
     */
    const renderParsedMultiVoice = (
        message: UnifiedMessage,
        parsed: ReturnType<typeof parseMultiVoiceContent>,
        shouldAnimate: boolean
    ) => {
        const primaryId = parsed.primary ? getPersonaIdFromName(parsed.primary.name) : message.personaId;
        const primaryPersona = PERSONA_METADATA[primaryId];
        const primaryColor = primaryPersona?.color || currentColor;

        return (
            <div className="space-y-3 w-full max-w-[75%]">
                {/* Primary Response */}
                {parsed.primary && (
                    <div className="flex items-start gap-3">
                        <button
                            onClick={() => primaryPersona?.avatar && openLightbox(primaryPersona.avatar, parsed.primary!.name)}
                            className={`w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-gradient-to-br ${primaryColor} cursor-pointer hover:ring-2 hover:ring-cyan-400/50 transition-all`}
                            title={`View ${parsed.primary!.name}'s photo`}
                        >
                            {primaryPersona?.avatar ? (
                                <img src={primaryPersona.avatar} alt={parsed.primary.name} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-white text-sm">
                                    {primaryPersona?.icon || '✨'}
                                </div>
                            )}
                        </button>
                        <div className="flex-1">
                            <div className="text-xs text-cyan-400 font-medium mb-1">
                                {parsed.primary.name}
                            </div>
                            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4 text-gray-100">
                                {shouldAnimate ? (
                                    <TypewriterText
                                        text={parsed.primary.message}
                                        speed={30}
                                        onComplete={() => {
                                            animatedMessageIdsRef.current.add(message.id);
                                            scrollToBottom();
                                        }}
                                    />
                                ) : (
                                    <ReactMarkdown
                                        components={{
                                            p: (props) => <p className="mb-2 last:mb-0" {...props} />,
                                            strong: (props) => <strong className="font-semibold" {...props} />,
                                            em: (props) => <em className="italic" {...props} />
                                        }}
                                    >
                                        {parsed.primary.message}
                                    </ReactMarkdown>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Interjections */}
                {parsed.interjections.map((int, idx) => {
                    const intPersonaId = getPersonaIdFromName(int.name);
                    const intPersona = PERSONA_METADATA[intPersonaId];
                    return (
                        <div key={`${message.id}-parsed-int-${idx}`} className="ml-8 pl-3 border-l-2 border-cyan-500/30">
                            <div className="flex items-start gap-2">
                                <div className={`w-6 h-6 rounded-full overflow-hidden flex-shrink-0 bg-gradient-to-br ${intPersona?.color || 'from-gray-500 to-gray-600'}`}>
                                    {intPersona?.avatar ? (
                                        <img src={intPersona.avatar} alt={int.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-white text-xs">
                                            {intPersona?.icon || '💬'}
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-xs text-cyan-400 font-medium">{int.name}</span>
                                        {int.relevanceReason && (
                                            <span className="text-xs text-gray-500">• {int.relevanceReason}</span>
                                        )}
                                    </div>
                                    <div className="bg-white/3 border border-white/5 rounded-xl p-3 text-gray-300 text-sm">
                                        <ReactMarkdown>{int.message}</ReactMarkdown>
                                    </div>
                                    <button
                                        onClick={() => handleGravitate(intPersonaId)}
                                        className="mt-2 text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors"
                                    >
                                        Continue with {int.name} <ArrowRight className="w-3 h-3" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })}

                {/* Kai Guidance */}
                {parsed.kaiGuidance && (
                    <div className="text-center py-2">
                        <div className="inline-block bg-white/5 border border-white/10 rounded-xl px-4 py-2">
                            <em className="text-gray-400 text-sm">
                                💭 {parsed.kaiGuidance}
                            </em>
                        </div>
                    </div>
                )}

                {/* String Moment Indicator (from message metadata) */}
                {message.metadata?.stringMomentDetected && message.metadata?.multiVoiceResponse?.stringMoment && (
                    <StringMomentIndicator
                        stringMoment={message.metadata.multiVoiceResponse.stringMoment}
                        onCreateString={() => {
                            if (message.metadata?.multiVoiceResponse?.stringMoment) {
                                chat.handleStringMoment(message.metadata.multiVoiceResponse.stringMoment);
                            }
                        }}
                    />
                )}
            </div>
        );
    };

    /**
     * Render simple message (no multi-voice)
     */
    const renderSimpleMessage = (message: UnifiedMessage, shouldAnimate: boolean) => {
        const messagePersona = message.personaId ? PERSONA_METADATA[message.personaId] : null;
        const messageColor = messagePersona?.color || currentColor;

        return (
            <>
                <div className={`w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-gradient-to-br ${messageColor}`}>
                    {messagePersona?.avatar ? (
                        <img src={messagePersona.avatar} alt={messagePersona.name} className="w-full h-full object-cover" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-white text-sm">
                            {messagePersona?.icon || '✨'}
                        </div>
                    )}
                </div>
                <div className="max-w-[65%] rounded-2xl p-4 bg-white/5 backdrop-blur-xl border border-white/10 text-gray-100">
                    {shouldAnimate ? (
                        <TypewriterText
                            text={message.content}
                            speed={30}
                            onComplete={() => {
                                animatedMessageIdsRef.current.add(message.id);
                                scrollToBottom();
                            }}
                        />
                    ) : (
                        <ReactMarkdown
                            components={{
                                p: (props) => <p className="mb-2 last:mb-0" {...props} />,
                                ul: (props) => <ul className="list-disc ml-4 mb-2" {...props} />,
                                ol: (props) => <ol className="list-decimal ml-4 mb-2" {...props} />,
                                li: (props) => <li className="mb-1" {...props} />,
                                strong: (props) => <strong className="font-semibold" {...props} />,
                                code: (props) => <code className="bg-black/20 px-1 rounded" {...props} />,
                                em: (props) => <em className="italic" {...props} />
                            }}
                        >
                            {message.content}
                        </ReactMarkdown>
                    )}
                </div>
            </>
        );
    };

    return (
        <div className="flex flex-col h-full relative" onClick={handleContainerClick}>

            {/* Messages Area */}
            <div
                ref={chatContainerRef}
                className="flex-1 overflow-y-auto px-6 py-4 pb-28 space-y-4"
                style={{ overscrollBehavior: 'contain' }}
                onWheel={handleWheel}
            >
                {chat.loadingMessages ? (
                    <div className="flex items-center justify-center h-full">
                        <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
                    </div>
                ) : chat.messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full">
                        <div className="text-center max-w-md">
                            <div className={`w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-br ${currentColor} flex items-center justify-center shadow-xl overflow-hidden`}>
                                {currentPersona?.avatar ? (
                                    <img src={currentPersona.avatar} alt={currentPersona.name} className="w-full h-full object-cover" />
                                ) : (
                                    <Sparkles className="w-10 h-10 text-white" />
                                )}
                            </div>
                            {/* Show Kai's greeting or loading */}
                            {gatekeeper.isLoading ? (
                                <div className="flex items-center justify-center gap-2 text-gray-400">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Kai is preparing...</span>
                                </div>
                            ) : gatekeeper.initialGreeting ? (
                                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4 text-left mt-4">
                                    <TypewriterText
                                        text={gatekeeper.initialGreeting}
                                        speed={30}
                                        onComplete={() => scrollToBottom()}
                                    />
                                </div>
                            ) : (
                                <>
                                    <h3 className="text-xl font-semibold text-gray-100 mb-2">
                                        Welcome to Purpose!
                                    </h3>
                                    <p className="text-gray-400">
                                        Tell me what's on your mind, and I'll connect you with the right guide.
                                    </p>
                                </>
                            )}
                        </div>
                    </div>
                ) : null}

                {/* Render messages */}
                {chat.messages.map((message) => {
                    const isLoadedFromDB = message.id.startsWith('loaded-');
                    const shouldAnimate = message.role === 'assistant' && !isLoadedFromDB && !animatedMessageIdsRef.current.has(message.id);

                    // System messages (transitions)
                    if (message.role === 'system') {
                        return (
                            <div key={message.id} className="text-center py-2">
                                <span className="text-gray-500 text-sm italic">
                                    {message.content.replace(/_/g, '')}
                                </span>
                            </div>
                        );
                    }

                    // User messages
                    if (message.role === 'user') {
                        return (
                            <div key={message.id} className="flex items-end gap-3 justify-end">
                                <div className={`max-w-[65%] rounded-2xl p-4 bg-gradient-to-br ${currentColor} text-white shadow-lg`}>
                                    <p>{message.content}</p>
                                </div>
                                <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-gradient-to-br from-gray-600 to-gray-700">
                                    {userProfile?.avatar_url ? (
                                        <img src={userProfile.avatar_url} alt="You" className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-white text-sm">
                                            {userProfile?.full_name?.charAt(0) || 'U'}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    }

                    // Handoff messages - special rendering for persona transitions
                    if (message.role === 'assistant' && message.metadata?.isHandoff) {
                        const toPersonaId = message.metadata.toPersona || message.personaId;
                        const toPersona = PERSONA_METADATA[toPersonaId];
                        const toColor = toPersona?.color || currentColor;

                        return (
                            <div key={message.id} className="flex items-start gap-3 justify-start">
                                <div className={`w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-gradient-to-br ${toColor}`}>
                                    {toPersona?.avatar ? (
                                        <img src={toPersona.avatar} alt={toPersona.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-white text-sm">
                                            {toPersona?.icon || '✨'}
                                        </div>
                                    )}
                                </div>
                                <div className="max-w-[75%]">
                                    <HandoffMessage content={message.content} />
                                </div>
                            </div>
                        );
                    }

                    // Assistant messages - check for multi-voice
                    return (
                        <div key={message.id} className="flex items-start gap-3 justify-start">
                            {renderMultiVoiceMessage(message, shouldAnimate)}
                        </div>
                    );
                })}

                {/* Loading indicator */}
                {chat.isLoading && (
                    <div className="flex items-end gap-3 justify-start">
                        <div className={`w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-gradient-to-br ${currentColor}`}>
                            {currentPersona?.avatar ? (
                                <img src={currentPersona.avatar} alt={currentPersona.name} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-white text-sm">
                                    {currentPersona?.icon || '✨'}
                                </div>
                            )}
                        </div>
                        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4">
                            <div className="flex gap-1">
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                            </div>
                        </div>
                    </div>
                )}

                {/* String Creation Modal */}
                {chat.showStringModal && chat.pendingStringMoment && user && (
                    <StringCreationModal
                        isOpen={chat.showStringModal}
                        momentData={chat.pendingStringMoment}
                        userId={user.id}
                        onClose={chat.dismissStringMoment}
                        onSuccess={(stringId) => {
                            toast.success('String created! 💫');
                            console.log('String created:', stringId);
                        }}
                        onViewString={onViewString}
                    />
                )}

                {/* Persona Hop Dialog */}
                {chat.pendingHopSuggestion && (
                    <PersonaHopDialog
                        personaId={chat.pendingHopSuggestion.personaId}
                        personaName={chat.pendingHopSuggestion.personaName}
                        reason={chat.pendingHopSuggestion.reason}
                        introMessage={chat.pendingHopSuggestion.introMessage}
                        onAccept={handleAcceptHop}
                        onDismiss={chat.dismissHopSuggestion}
                    />
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="fixed bottom-20 left-80 right-0 px-6 py-3 bg-[#0E0E10] border-t border-white/5 z-10">
                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4 shadow-xl">
                    <div className="flex items-end gap-3">
                        <Input
                            ref={inputRef}
                            autoFocus
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyPress={handleKeyPress}
                            placeholder="What's on your mind?"
                            disabled={chat.isLoading}
                            className="flex-1 bg-black/20 border-white/10 text-gray-100 placeholder:text-gray-500 min-h-[48px] resize-none"
                        />
                        {/* Clear Chat Button */}
                        <Button
                            onClick={async () => {
                                await chat.clearConversation();
                                setGreetingShown(false);
                                gatekeeper.reset();
                                onClearChat?.();
                                toast.success('Chat cleared!');
                            }}
                            variant="ghost"
                            disabled={chat.messages.length === 0}
                            className="text-gray-400 hover:text-red-400 hover:bg-red-400/10 h-12 px-3 rounded-xl transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Clear Chat"
                        >
                            <Trash2 className="w-5 h-5" />
                        </Button>
                        <Button
                            onClick={handleSend}
                            disabled={!input.trim() || chat.isLoading}
                            className={`bg-gradient-to-br ${currentColor} text-white px-6 h-12 rounded-xl shadow-lg hover:opacity-90 transition-opacity`}
                        >
                            {chat.isLoading ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <Send className="w-5 h-5" />
                            )}
                        </Button>
                    </div>
                </div>
            </div>

            {/* Image Lightbox for viewing persona avatars */}
            <ImageLightbox
                isOpen={lightbox.isOpen}
                imageUrl={lightbox.imageUrl}
                personaName={lightbox.personaName}
                onClose={closeLightbox}
            />
        </div>
    );
}
