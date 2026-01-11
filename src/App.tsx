import { useState, useEffect, lazy, Suspense } from 'react';
import { logger } from './lib/logger';
import { Users, MessageCircle, Share2, Bookmark, TrendingUp, Search, Home, LogOut, Loader2, Star, Plus } from 'lucide-react';
import { Input } from './components/ui/input';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './components/ui/alert-dialog';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SessionTagsProvider } from './contexts/SessionTagsContext';
import SignIn from './components/auth/SignIn';
import SignUp from './components/auth/SignUp';
import { supabase } from './lib/supabase';
import { toast } from 'sonner';

import { Feed } from './components/wall/Feed';
import { ConnectionsFeed } from './components/wall/ConnectionsFeed';
import { ProfilePictureUpload } from './components/wall/ProfilePictureUpload';
import { ProfileHeader } from './components/profile';
import { NotificationsDropdown } from './components/notifications';

// Lazy-loaded heavy routes for code splitting
const ProfileVisitorView = lazy(() => import('./components/profile/ProfileVisitorView').then(m => ({ default: m.ProfileVisitorView })));

import { logoutCleanup } from './lib/purposeRoomService';
import { StringsFeed, MentionsFeed } from './components/feed';
import { ThreadRoomsList, ThreadSidebarData } from './components/threads';
const ThreadViewPage = lazy(() => import('./components/threads/ThreadViewPage').then(m => ({ default: m.ThreadViewPage })));
// Legacy personaConfigs removed - personas now come from DB events
// Admin Portal
import EventsListPage from './components/admin/EventsListPage';
const EventEditorPage = lazy(() => import('./components/admin/EventEditorPage'));
// Event System
import { getActiveEvent, getEventPersonas, StartupEvent, EventPersona } from './lib/eventService';
import { EventChatInterface } from './components/events/EventChatInterface';

type ViewMode = 'profile' | 'purpose' | 'feed' | 'profileVisitor' | 'admin';
type ProfileTab = 'threads' | 'wall' | 'connections';
type FeedTab = 'threads' | 'strings';

interface Thread {
  id: number;
  author: string;
  avatar: string;
  content: string;
  comments: number;
  shares: number;
  time: string;
  trending?: boolean;
}

// TrendingTopic interface removed - unused

interface PurposeRoom {
  id: string;
  name: string;
  description: string;
  inference_rules: string;
  color: string;
  created_by: string;
  created_at: string;
  is_default?: boolean;
  is_saved?: boolean;
  is_public?: boolean;
  persona_id?: string;
}

const mockThreads: Thread[] = [
  {
    id: 1,
    author: 'John Doe',
    avatar: 'JD',
    content: 'The Future of Design Systems\n\nAfter building design systems for 5 years, here are my key takeaways on what makes them successful and scalable across organizations...',
    comments: 34,
    shares: 12,
    time: '6h ago',
    trending: true
  },
  {
    id: 2,
    author: 'John Doe',
    avatar: 'JD',
    content: 'AI in Creative Workflows\n\nLet\'s discuss how AI is changing the creative landscape. I believe it\'s a tool that augments rather than replaces human creativity and intuition...',
    comments: 67,
    shares: 23,
    time: '1d ago'
  },
  {
    id: 3,
    author: 'Sarah Chen',
    avatar: 'SC',
    content: 'Breaking into Tech: A Researcher\'s Journey\n\nTransitioning from academia to tech was challenging but rewarding. Here are the key lessons I learned along the way...',
    comments: 45,
    shares: 18,
    time: '2d ago'
  },
  {
    id: 4,
    author: 'Marcus Williams',
    avatar: 'MW',
    content: 'The State of Remote Collaboration Tools\n\nWe\'ve tested dozens of tools. Here\'s what actually works for distributed teams in 2025...',
    comments: 89,
    shares: 34,
    time: '3d ago',
    trending: true
  }
];

// Removed hardcoded purpose rooms - now loading from Supabase
// Note: mockThreads above is still used as placeholder for the Threads UI
// until the threads feature is fully implemented with database backing

function AuthenticatedApp() {
  const { user, signOut } = useAuth();
  const [viewMode, setViewMode] = useState<ViewMode>('profile');
  const [searchQuery, setSearchQuery] = useState('');
  const [profileTab, setProfileTab] = useState<ProfileTab>('threads');
  const [feedTab, setFeedTab] = useState<FeedTab>('threads');
  const [selectedThread, setSelectedThread] = useState<string | null>(null);
  // Removed unused state: showCreateRoom, selectedConnections
  const [userProfile, setUserProfile] = useState<any>(null);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  // Profile visitor view state
  const [viewingProfileUserId, setViewingProfileUserId] = useState<string | null>(null);
  // Unified chat state - replaces old room-based state
  const [activePersonaId, setActivePersonaId] = useState('kai');
  const [unlockedPersonas, setUnlockedPersonas] = useState<string[]>(['kai']);
  const [loadingPersonas, setLoadingPersonas] = useState(true);
  // Thread sidebar data for left sidebar when viewing a thread
  const [threadSidebarData, setThreadSidebarData] = useState<ThreadSidebarData | null>(null);
  // Admin: which event is being edited
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  // Event mode state
  const [activeEvent, setActiveEvent] = useState<StartupEvent | null>(null);
  const [eventPersonas, setEventPersonas] = useState<EventPersona[]>([]);
  const [eventMode, setEventMode] = useState(false);
  // Post-event custom room navigation
  const [initialCustomRoomId, setInitialCustomRoomId] = useState<string | null>(null);

  // Fetch user profile on mount (personas are now managed per-session in useUnifiedChat)
  // No longer fetching from user_unlocked_personas table

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    // Fetch user profile
    const fetchProfile = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (!cancelled) setUserProfile(data);
    };
    fetchProfile();

    // Mark loading complete (personas are managed per-session now)
    setLoadingPersonas(false);

    // Check for active event
    const checkActiveEvent = async () => {
      const event = await getActiveEvent();
      if (event && !cancelled) {
        setActiveEvent(event);
        const personas = await getEventPersonas(event.id);
        if (!cancelled) {
          setEventPersonas(personas);
          setEventMode(true);
        }
      } else if (!cancelled) {
        // No event found - clear the state
        setActiveEvent(null);
        setEventPersonas([]);
        setEventMode(false);
      }
    };
    checkActiveEvent();

    return () => { cancelled = true; };
  }, [user]);

  // toggleConnection function removed - no longer used

  const getUserInitials = (name: string) => {
    return name
      ?.split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'JD';
  };

  const displayName = userProfile?.full_name || user?.user_metadata?.full_name || 'User';
  const displayInitials = getUserInitials(displayName);

  const handleSignOut = async () => {
    try {
      // Cleanup unsaved rooms and default room messages before logout
      if (user?.id) {
        await logoutCleanup(user.id);
      }
      await signOut();
      toast.success('Successfully signed out');
    } catch (error: any) {
      toast.error('Failed to sign out');
    } finally {
      setShowLogoutDialog(false);
    }
  };

  // Handle persona switch from sidebar
  const handleSwitchPersona = (personaId: string) => {
    if (unlockedPersonas.includes(personaId)) {
      setActivePersonaId(personaId);
    }
  };

  // Handle persona unlock (just updates local state - persistence now handled by useUnifiedChat)
  const handleUnlockPersona = async (personaId: string) => {
    if (unlockedPersonas.includes(personaId)) return;
    setUnlockedPersonas(prev => [...prev, personaId]);
  };

  // Simple handler for entering purpose mode
  const handlePurposeModeClick = () => {
    setViewMode('purpose');
  };

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-gradient-to-br from-[#0E0E10] via-[#151518] to-[#1A1A1D] text-gray-100" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
      <div className="flex h-full">
        {/* Left Sidebar */}
        <aside className="w-80 border-r border-white/5 h-full pb-20 bg-black/10 backdrop-blur-sm flex flex-col z-50 relative">
          {/* Branding Section - Logo, Notifications, Logout */}
          <div className="p-4 border-b border-white/5 flex items-center justify-between flex-shrink-0 overflow-visible">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="absolute inset-0 bg-cyan-400/20 rounded-full blur-xl scale-150" />
                <img
                  src="/purpose_circle_logo.png"
                  alt="Purpose"
                  className="w-16 h-16 object-contain drop-shadow-[0_0_15px_rgba(34,211,238,0.4)] relative z-10"
                />
              </div>
              <span className="text-2xl font-semibold text-white tracking-wide">Purpose</span>
            </div>
            <div className="flex items-center gap-2">
              <NotificationsDropdown />
              <button
                onClick={() => setShowLogoutDialog(true)}
                className="p-2 rounded-lg hover:bg-white/5 transition-all text-gray-400 hover:text-red-400"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Sidebar Content */}
          <div className="p-6 space-y-6 flex-1 overflow-y-auto">
            {/* Show Thread Stats when viewing a thread, otherwise show Purpose Rooms */}
            {selectedThread && viewMode === 'feed' && threadSidebarData ? (
              /* Thread-specific sidebar content - Top Contributors and Top Agents */
              <div className="space-y-6" id="thread-sidebar">
                {/* Create String button - navigates to Purpose mode */}
                <button
                  onClick={() => {
                    setViewMode('purpose');
                  }}
                  className="w-full p-3 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 transition-all border border-cyan-500/30 flex items-center justify-center gap-2 text-cyan-300"
                >
                  <Plus className="w-4 h-4" />
                  <span className="text-sm font-medium">Create String</span>
                </button>

                {/* Top Contributors */}
                <div className="bg-zinc-900/50 rounded-xl border border-zinc-800 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center">
                      <TrendingUp className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-sm font-semibold text-white">Top Contributors</span>
                  </div>
                  {threadSidebarData.loadingContributors ? (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="w-5 h-5 animate-spin text-yellow-400" />
                    </div>
                  ) : threadSidebarData.topContributors.length > 0 ? (
                    <div className="space-y-2">
                      {threadSidebarData.topContributors.slice(0, 5).map((contributor, index) => (
                        <div key={contributor.user_id} className="p-3 rounded-lg bg-zinc-800/30 space-y-2">
                          <div className="flex items-center gap-2">
                            <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${index === 0 ? 'bg-yellow-500/30 text-yellow-400' :
                              index === 1 ? 'bg-gray-400/30 text-gray-300' :
                                index === 2 ? 'bg-orange-700/30 text-orange-400' :
                                  'bg-zinc-700 text-gray-500'
                              }`}>
                              {index + 1}
                            </div>
                            <div className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0" style={{ backgroundColor: '#4a5568' }}>
                              {contributor.avatar_url ? (
                                <img src={contributor.avatar_url} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-white text-sm">
                                  {contributor.full_name?.charAt(0) || '?'}
                                </div>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <span className="text-sm text-white font-medium truncate block">{contributor.full_name}</span>
                              <span className="text-xs text-gray-400">{contributor.total_points?.toFixed(1) || 0} pts</span>
                            </div>
                          </div>
                          {/* View Profile and Connect buttons */}
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                setViewingProfileUserId(contributor.user_id);
                                setViewMode('profileVisitor');
                              }}
                              className="flex-1 px-2 py-1.5 text-xs rounded-lg bg-zinc-700/50 hover:bg-zinc-600/50 text-gray-300 hover:text-white transition-colors"
                            >
                              View Profile
                            </button>
                            <button
                              className="flex-1 px-2 py-1.5 text-xs rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 border border-cyan-500/30 transition-colors"
                            >
                              Connect
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-3 text-gray-500">
                      <p className="text-xs">No contributors yet</p>
                    </div>
                  )}
                </div>


              </div>
            ) : eventMode && activeEvent ? (
              /* Event Mode Sidebar - Enhanced styling */
              <div className="space-y-5">
                {/* Event Mode Header Card with Glassmorphism */}
                <div className="relative overflow-hidden rounded-xl">
                  {/* Gradient glow background */}
                  <div className="absolute inset-0 bg-gradient-to-br from-purple-500/30 to-pink-500/30 blur-xl" />
                  <div className="relative bg-black/40 backdrop-blur-xl border border-purple-500/30 rounded-xl p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="relative">
                        <div className="absolute inset-0 bg-purple-500 rounded-lg blur-md opacity-50" />
                        <div className="relative w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg">
                          <span className="text-lg">🎯</span>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-purple-300 uppercase tracking-wider">Event Mode Active</span>
                    </div>
                    <h3 className="text-white font-semibold text-lg mb-1">{activeEvent.event_name}</h3>
                    <p className="text-gray-400 text-sm">{activeEvent.event_theme}</p>
                  </div>
                </div>

                {/* Event Personas List */}
                {eventPersonas.length > 0 && (
                  <div className="space-y-3">
                    <span className="text-xs text-gray-500 uppercase tracking-wider flex items-center gap-2">
                      <span className="w-1 h-4 bg-gradient-to-b from-purple-500 to-pink-500 rounded-full" />
                      Event Personas
                    </span>
                    <div className="space-y-2">
                      {eventPersonas.map((persona, index) => {
                        const colors = [
                          { gradient: 'from-pink-500 via-rose-500 to-red-500', glow: 'shadow-pink-500/20', border: 'border-pink-500/30' },
                          { gradient: 'from-blue-500 via-cyan-500 to-teal-500', glow: 'shadow-cyan-500/20', border: 'border-cyan-500/30' },
                          { gradient: 'from-emerald-500 via-green-500 to-teal-500', glow: 'shadow-emerald-500/20', border: 'border-emerald-500/30' }
                        ];
                        const colorConfig = colors[index] || colors[0];

                        return (
                          <div
                            key={persona.id}
                            className={`group relative p-3 rounded-xl bg-white/5 backdrop-blur-sm border ${colorConfig.border} transition-all hover:bg-white/10 hover:scale-[1.02] cursor-pointer`}
                          >
                            <div className="flex items-center gap-3">
                              {/* Number Badge with Gradient */}
                              <div className="relative">
                                <div className={`absolute inset-0 bg-gradient-to-br ${colorConfig.gradient} rounded-lg blur-md opacity-0 group-hover:opacity-50 transition-opacity`} />
                                <div className={`relative w-10 h-10 rounded-lg bg-gradient-to-br ${colorConfig.gradient} flex items-center justify-center text-white font-bold shadow-lg ${colorConfig.glow} transition-transform group-hover:scale-110`}>
                                  {persona.avatar_url ? (
                                    <img src={persona.avatar_url} alt={persona.name} className="w-full h-full object-cover rounded-lg" />
                                  ) : (
                                    <span>{index + 1}</span>
                                  )}
                                </div>
                              </div>
                              {/* Persona Info */}
                              <div className="flex-1 min-w-0">
                                <span className="text-sm text-white font-medium block truncate">{persona.name}</span>
                                <p className="text-xs text-gray-500 truncate">{persona.style_description}</p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Exit Event Mode Button */}
                <button
                  onClick={() => setEventMode(false)}
                  className="w-full text-xs text-gray-500 hover:text-gray-300 py-3 px-4 rounded-xl border border-white/5 hover:border-white/10 hover:bg-white/5 transition-all"
                >
                  Exit Event Mode
                </button>
              </div>
            ) : (
              /* No Event: Show waiting message */
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="text-3xl mb-3">🎯</div>
                <p className="text-gray-400 text-sm mb-2">No active event</p>
                <p className="text-gray-500 text-xs">Personas appear here when an event is running</p>
              </div>
            )}
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 h-full overflow-y-auto overflow-x-hidden pb-24">
          {viewMode === 'profile' && (
            <div className="max-w-4xl mx-auto p-4 md:p-8">
              {/* Profile Header */}
              <ProfileHeader
                user={user}
                userProfile={userProfile}
                displayName={displayName}
                displayInitials={displayInitials}
                searchQuery={searchQuery}
                onProfileUpdate={() => {
                  // Refresh user profile
                  const fetchProfile = async () => {
                    const { data } = await supabase
                      .from('profiles')
                      .select('*')
                      .eq('id', user!.id)
                      .maybeSingle();
                    setUserProfile(data);
                  };
                  fetchProfile();
                }}
                onCreateRoom={() => setViewMode('purpose')}
              />

              {/* Navigation Tabs - Matching Design */}
              <div className="mt-8 mb-8">
                <div className="flex gap-2 bg-zinc-900/80 backdrop-blur-sm rounded-full p-1.5 w-fit border border-zinc-800/50 shadow-xl">
                  <button
                    className={`px-9 py-3 rounded-full transition-all ${profileTab === 'threads'
                      ? 'bg-gradient-to-r from-cyan-400 to-cyan-500 text-black font-medium shadow-lg shadow-cyan-400/30'
                      : 'text-gray-400 hover:text-white hover:bg-zinc-800/50'
                      }`}
                    onClick={() => setProfileTab('threads')}
                  >
                    Threads
                  </button>
                  <button
                    className={`px-9 py-3 rounded-full transition-all ${profileTab === 'wall'
                      ? 'bg-gradient-to-r from-cyan-400 to-cyan-500 text-black font-medium shadow-lg shadow-cyan-400/30'
                      : 'text-gray-400 hover:text-white hover:bg-zinc-800/50'
                      }`}
                    onClick={() => setProfileTab('wall')}
                  >
                    Wall
                  </button>
                  <button
                    className={`px-9 py-3 rounded-full transition-all ${profileTab === 'connections'
                      ? 'bg-gradient-to-r from-cyan-400 to-cyan-500 text-black font-medium shadow-lg shadow-cyan-400/30'
                      : 'text-gray-400 hover:text-white hover:bg-zinc-800/50'
                      }`}
                    onClick={() => setProfileTab('connections')}
                  >
                    Connections
                  </button>
                </div>
              </div>

              {/* Profile Content */}
              <div className="space-y-4">
                {profileTab === 'threads' && (
                  <MentionsFeed
                    onThreadClick={(threadId) => {
                      setSelectedThread(threadId);
                      setViewMode('feed');
                      setFeedTab('threads');
                    }}
                  />
                )}
                {profileTab === 'wall' && (
                  <Feed userId={user!.id} userInitials={displayInitials} />
                )}
                {profileTab === 'connections' && (
                  <ConnectionsFeed userId={user!.id} userInitials={displayInitials} />
                )}
              </div>
            </div>
          )}

          {viewMode === 'purpose' && (
            <div className="h-full">
              {/* Event Mode: Show EventChatInterface when an event is active */}
              {eventMode && activeEvent && activeEvent.status !== 'ended' && eventPersonas.length > 0 ? (
                <EventChatInterface
                  event={activeEvent}
                  personas={eventPersonas}
                  onComplete={(sessionId, extractedParams, assignedRoomId, threadRoomId, isSoloRoom) => {
                    logger.debug('Event completed:', { sessionId, assignedRoomId, threadRoomId, isSoloRoom });
                    // Don't auto-navigate - user will click "Join Room" button
                  }}
                  onJoinRoom={(threadRoomId, customRoomId) => {
                    logger.debug('Joining room:', { threadRoomId, customRoomId });
                    // Navigate to thread and set the custom room to highlight
                    setViewMode('feed');
                    setSelectedThread(threadRoomId);
                    setInitialCustomRoomId(customRoomId);
                    // Exit event mode after joining
                    setEventMode(false);
                  }}
                />
              ) : eventMode && activeEvent && activeEvent.status === 'ended' ? (
                /* Event Ended: Show View Thread option */
                <div className="flex flex-col items-center justify-center h-full p-8">
                  <div className="bg-slate-800/50 border border-orange-500/30 rounded-2xl p-8 max-w-md text-center">
                    <div className="text-4xl mb-4">🏁</div>
                    <h2 className="text-xl font-semibold text-white mb-2">Event Has Ended</h2>
                    <p className="text-gray-400 mb-2">
                      <span className="text-orange-400 font-medium">{activeEvent.event_name}</span>
                    </p>
                    <p className="text-gray-400 mb-6">
                      This event has concluded. {activeEvent.thread_room_id ? 'You can still view the discussions from this event.' : 'Check back for future events!'}
                    </p>
                    {activeEvent.thread_room_id ? (
                      <button
                        onClick={() => {
                          // Navigate to the thread room
                          setViewMode('feed');
                          // Could add navigation to specific thread room here
                        }}
                        className="px-6 py-2 bg-cyan-500 hover:bg-cyan-600 text-white rounded-lg transition-colors"
                      >
                        View Thread Discussions
                      </button>
                    ) : (
                      <button
                        onClick={() => setViewMode('feed')}
                        className="px-6 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
                      >
                        Browse Threads
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* No Active Event: Show waiting message */
                <div className="flex flex-col items-center justify-center h-full p-8">
                  <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-8 max-w-md text-center">
                    <div className="text-4xl mb-4">🎯</div>
                    <h2 className="text-xl font-semibold text-white mb-2">No Active Event</h2>
                    <p className="text-gray-400 mb-6">
                      There's no event running right now. Check back soon or contact the admin to start an event.
                    </p>
                    <button
                      onClick={() => setViewMode('feed')}
                      className="px-6 py-2 bg-cyan-500 hover:bg-cyan-600 text-white rounded-lg transition-colors"
                    >
                      Browse Threads
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {viewMode === 'feed' && (
            <div className="max-w-4xl mx-auto p-4 md:p-8">
              {/* Thread View Page - shown when a thread is selected */}
              {selectedThread ? (
                <Suspense fallback={<div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-cyan-400" /></div>}>
                  <ThreadViewPage
                    threadId={selectedThread}
                    initialCustomRoomId={initialCustomRoomId}
                    onBack={() => {
                      setSelectedThread(null);
                      setInitialCustomRoomId(null);
                    }}
                    onViewProfile={(userId) => {
                      setViewingProfileUserId(userId);
                      setViewMode('profileVisitor');
                    }}
                    onSidebarDataChange={setThreadSidebarData}
                  />
                </Suspense>
              ) : (
                <>
                  {/* Filter Buttons */}
                  <div className="flex gap-2 mb-6 bg-white/5 backdrop-blur-sm rounded-full p-1.5 border border-white/10 w-fit">
                    <button
                      className={`px-6 py-2.5 rounded-full transition-all whitespace-nowrap ${feedTab === 'strings'
                        ? 'bg-cyan-400 text-gray-900 shadow-lg shadow-cyan-400/30'
                        : 'text-gray-400 hover:text-gray-200'
                        }`}
                      onClick={() => setFeedTab('strings')}
                    >
                      Strings
                    </button>
                    <button
                      className={`px-6 py-2.5 rounded-full transition-all whitespace-nowrap ${feedTab === 'threads'
                        ? 'bg-cyan-400 text-gray-900 shadow-lg shadow-cyan-400/30'
                        : 'text-gray-400 hover:text-gray-200'
                        }`}
                      onClick={() => setFeedTab('threads')}
                    >
                      Threads
                    </button>
                  </div>

                  <h2 className="text-2xl mb-6">{feedTab === 'threads' ? 'All Threads' : 'All Strings'}</h2>

                  {/* Strings Feed - Real-time from database */}
                  {feedTab === 'strings' && (
                    <StringsFeed />
                  )}

                  {/* Threads - Real data from database */}
                  {feedTab === 'threads' && (
                    <div className="space-y-4">
                      <ThreadRoomsList
                        onSelectThread={(threadId) => {
                          setSelectedThread(threadId);
                        }}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          )}



          {viewMode === 'profileVisitor' && viewingProfileUserId && (
            <Suspense fallback={<div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-cyan-400" /></div>}>
              <ProfileVisitorView
                userId={viewingProfileUserId}
                currentUserId={user?.id || null}
                onBack={() => {
                  setViewingProfileUserId(null);
                  setViewMode('feed');
                }}
              />
            </Suspense>
          )}

          {viewMode === 'admin' && (
            <Suspense fallback={<div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-cyan-400" /></div>}>
              {editingEventId ? (
                <EventEditorPage
                  eventId={editingEventId}
                  onBack={() => setEditingEventId(null)}
                />
              ) : (
                <EventsListPage
                  onBack={() => setViewMode('profile')}
                  onEditEvent={(id) => setEditingEventId(id)}
                />
              )}
            </Suspense>
          )}
        </main>
      </div >

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 z-[60] bg-gradient-to-t from-black/60 via-black/40 to-transparent border-t border-white/5 backdrop-blur-2xl">
        <div className="max-w-7xl mx-auto px-8 py-3">
          <div className="flex items-center justify-center relative">
            {/* Left - Branding Text (absolute positioned) */}
            <span className="absolute left-0 text-lg text-cyan-400 font-bold italic tracking-wide">curiosity, amplified</span>

            {/* Center - Navigation Buttons */}
            <div className="bg-[#0d1219]/80 backdrop-blur-xl rounded-2xl p-2 border border-white/10 shadow-xl shadow-black/30 flex gap-2">
              <button
                onClick={() => setViewMode('feed')}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl transition-all font-medium ${viewMode === 'feed'
                  ? 'bg-gradient-to-r from-cyan-400 to-cyan-500 text-gray-900 shadow-lg shadow-cyan-400/40'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                <Home className="w-5 h-5" />
                <span>Feed</span>
              </button>

              <button
                onClick={() => setViewMode('profile')}
                className={`px-6 py-2.5 rounded-xl transition-all font-medium ${viewMode === 'profile'
                  ? 'bg-gradient-to-r from-cyan-400 to-cyan-500 text-gray-900 shadow-lg shadow-cyan-400/40'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                Profile
              </button>
              <button
                onClick={handlePurposeModeClick}
                className={`px-6 py-2.5 rounded-xl transition-all font-medium ${viewMode === 'purpose'
                  ? 'bg-gradient-to-r from-cyan-400 to-cyan-500 text-gray-900 shadow-lg shadow-cyan-400/40'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                Purpose
              </button>
              <button
                onClick={() => { setEditingEventId(null); setViewMode('admin'); }}
                className={`px-6 py-2.5 rounded-xl transition-all font-medium ${viewMode === 'admin'
                  ? 'bg-gradient-to-r from-purple-400 to-purple-500 text-gray-900 shadow-lg shadow-purple-400/40'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                Admin
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Spacer for bottom nav */}
      < div className="h-16" ></div >

      {/* Logout Confirmation Dialog */}
      < AlertDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog} >
        <AlertDialogContent className="bg-[#0d1219] border-gray-800 text-gray-100">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-gray-100">Sign Out</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              Are you sure you want to sign out? You'll need to sign in again to access your account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-gray-700 text-gray-300 hover:bg-gray-800">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleSignOut}
              className="bg-red-500 hover:bg-red-600 text-white"
            >
              Sign Out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog >
    </div >
  );
}

function AuthWrapper() {
  const { session, loading } = useAuth();
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0E0E10] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0E0E10] via-[#151518] to-[#1A1A1D] flex items-center justify-center p-4">
        {authMode === 'signin' ? (
          <SignIn onToggleMode={() => setAuthMode('signup')} />
        ) : (
          <SignUp onToggleMode={() => setAuthMode('signin')} />
        )}
      </div>
    );
  }

  return <AuthenticatedApp />;
}

export default function App() {
  return (
    <AuthProvider>
      <SessionTagsProvider>
        <AuthWrapper />
      </SessionTagsProvider>
    </AuthProvider>
  );
}