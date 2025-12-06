import { useState, useEffect } from 'react';
import { Users, MessageCircle, Share2, Bookmark, TrendingUp, Search, Home, LogOut, Loader2, Plus, Trash2 } from 'lucide-react';
import { Input } from './components/ui/input';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './components/ui/alert-dialog';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import SignIn from './components/auth/SignIn';
import SignUp from './components/auth/SignUp';
import { supabase } from './lib/supabase';
import { toast } from 'sonner';
import { CreateRoomDialog } from './components/rooms/CreateRoomDialog';
import { ChatInterface } from './components/rooms/ChatInterface';
import { roomStore, toRoomData } from './lib/roomStore';
import { Feed } from './components/wall/Feed';
import { ConnectionsFeed } from './components/wall/ConnectionsFeed';
import { ProfilePictureUpload } from './components/wall/ProfilePictureUpload';
import { ProfileHeader } from './components/profile';
import { NotificationsDropdown } from './components/notifications';

type ViewMode = 'profile' | 'purpose' | 'feed';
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
  // Removed unused state: showCreateRoom, selectedConnections
  const [userProfile, setUserProfile] = useState<any>(null);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [purposeRooms, setPurposeRooms] = useState<PurposeRoom[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<PurposeRoom | null>(null);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [showCreateRoomDialog, setShowCreateRoomDialog] = useState(false);
  const [showDeleteRoomDialog, setShowDeleteRoomDialog] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<PurposeRoom | null>(null);

  // Fetch purpose rooms
  const fetchRooms = async () => {
    try {
      setLoadingRooms(true);
      const { data, error } = await supabase
        .from('purpose_rooms')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching rooms:', error);
        toast.error('Failed to load purpose rooms');
        return;
      }

      setPurposeRooms(data || []);

      // Sync with room store for caching inference rules
      if (data) {
        roomStore.setRooms(data.map(toRoomData));
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (user) {
      // Fetch user profile
      const fetchProfile = async () => {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();
        setUserProfile(data);
      };
      fetchProfile();

      // Fetch purpose rooms
      fetchRooms();
    }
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
      await signOut();
      toast.success('Successfully signed out');
    } catch (error: any) {
      toast.error('Failed to sign out');
    } finally {
      setShowLogoutDialog(false);
    }
  };

  const handleRoomSelect = (room: PurposeRoom) => {
    setSelectedRoom(room);
    setViewMode('purpose');
  };

  const handleRoomCreated = () => {
    fetchRooms();
    toast.success('Room created! Select it from the sidebar to start chatting.');
  };

  // Handle room deletion
  const handleDeleteRoomClick = (e: React.MouseEvent, room: PurposeRoom) => {
    e.stopPropagation(); // Prevent room selection
    setRoomToDelete(room);
    setShowDeleteRoomDialog(true);
  };

  const handleDeleteRoom = async () => {
    if (!roomToDelete) return;

    try {
      const { error } = await supabase
        .from('purpose_rooms')
        .delete()
        .eq('id', roomToDelete.id);

      if (error) {
        console.error('Error deleting room:', error);
        toast.error('Failed to delete room');
        return;
      }

      // Remove from room store (clears cached inference rules)
      roomStore.removeRoom(roomToDelete.id);

      // If deleted room was selected, clear selection
      if (selectedRoom?.id === roomToDelete.id) {
        setSelectedRoom(null);
      }

      // Refresh room list
      fetchRooms();
      toast.success('Room deleted successfully!');
    } catch (error: any) {
      console.error('Error:', error);
      toast.error(error.message || 'Failed to delete room');
    } finally {
      setShowDeleteRoomDialog(false);
      setRoomToDelete(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0E0E10] via-[#151518] to-[#1A1A1D] text-gray-100">
      {/* Top Navigation */}
      <header className="border-b border-white/5 bg-black/20 backdrop-blur-xl sticky top-0 z-10 shadow-lg shadow-black/20">
        <div className="flex items-center justify-between px-6 py-4">
          <h1 className="text-cyan-400 tracking-wide">Network</h1>
          <div className="flex items-center gap-4">
            <NotificationsDropdown />
            <button
              onClick={() => setShowLogoutDialog(true)}
              className="p-2 rounded-lg hover:bg-white/5 transition-all text-gray-400 hover:text-red-400"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Left Sidebar */}
        <aside className="w-64 border-r border-white/5 min-h-screen p-6 space-y-6 bg-black/10 backdrop-blur-sm">
          {/* Purpose Rooms Section */}
          <div>
            <div className="flex items-center mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                <span className="text-cyan-400 text-sm uppercase tracking-wider">Purpose Rooms</span>
              </div>
            </div>

            <div className="space-y-2">
              {loadingRooms ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
                </div>
              ) : purposeRooms.length === 0 ? (
                <div className="text-center py-4">
                  <p className="text-gray-500 text-sm mb-3">No purpose rooms yet</p>
                </div>
              ) : (
                purposeRooms.map((room) => (
                  <div
                    key={room.id}
                    className={`relative w-full text-left p-3 rounded-lg transition-all backdrop-blur-sm border shadow-sm group cursor-pointer ${selectedRoom?.id === room.id
                      ? 'bg-cyan-400/10 border-cyan-400/50'
                      : 'border-transparent hover:border-cyan-400/30 hover:bg-white/5'
                      }`}
                    onClick={() => handleRoomSelect(room)}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${room.color} flex items-center justify-center shadow-lg transition-transform group-hover:scale-105`}>
                        <Users className="w-5 h-5 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-gray-100 font-medium truncate">{room.name}</div>
                        <div className="text-gray-500 text-xs truncate">{room.description}</div>
                      </div>
                      {/* Delete button - visible on hover for room owner */}
                      {room.created_by === user?.id && (
                        <button
                          onClick={(e) => handleDeleteRoomClick(e, room)}
                          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-500/20 text-gray-400 hover:text-red-400 transition-all"
                          title="Delete room"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}

              {/* Create Room Button */}
              <button
                onClick={() => setShowCreateRoomDialog(true)}
                className="w-full p-3 rounded-full bg-white/10 hover:bg-white/20 transition-all border border-white/20 hover:border-white/30 flex items-center justify-center gap-2 text-gray-300 hover:text-white"
              >
                <Plus className="w-4 h-4" />
                <span className="text-sm font-medium">Create</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1">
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
                onCreateRoom={() => setShowCreateRoomDialog(true)}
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

              {/* Threads */}
              <div className="space-y-4">
                {profileTab === 'threads' && mockThreads.slice(0, 2).map((thread) => (
                  <div
                    key={thread.id}
                    className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-xl p-6 border border-gray-800/50 hover:border-gray-700/50 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <h3 className="text-lg">{thread.content.split('\n\n')[0]}</h3>
                      {thread.trending && (
                        <span className="flex items-center gap-1 text-xs bg-orange-500/20 text-orange-400 px-3 py-1 rounded-full">
                          🔥 Trending
                        </span>
                      )}
                    </div>
                    <p className="text-gray-400 mb-4 line-clamp-2">
                      {thread.content.split('\n\n')[1]}
                    </p>
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-4 text-gray-500">
                        <span className="flex items-center gap-1">
                          <MessageCircle className="w-4 h-4" />
                          {thread.comments}
                        </span>
                        <span className="flex items-center gap-1">
                          <Share2 className="w-4 h-4" />
                          {thread.shares}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-gray-500">{thread.time}</span>
                        <button className="text-gray-500 hover:text-cyan-400 transition-colors">
                          <Bookmark className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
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
              {selectedRoom ? (
                <ChatInterface
                  roomId={selectedRoom.id}
                  roomName={selectedRoom.name}
                  roomDescription={selectedRoom.description}
                  inferenceRules={selectedRoom.inference_rules}
                  roomColor={selectedRoom.color}
                />
              ) : (
                <div className="max-w-4xl mx-auto p-8">
                  <div className="min-h-[60vh] flex items-center justify-center">
                    <div className="text-center">
                      <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center shadow-xl">
                        <TrendingUp className="w-10 h-10 text-white" />
                      </div>
                      <h3 className="text-2xl font-bold text-gray-100 mb-3">
                        Welcome to Purpose Mode
                      </h3>
                      <p className="text-gray-400 max-w-md mx-auto">
                        Select a purpose room from the sidebar to start chatting with AI tailored to that room's objectives.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {viewMode === 'feed' && (
            <div className="max-w-4xl mx-auto p-4 md:p-8">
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
              <div className="space-y-4">
                {mockThreads.map((thread) => (
                  <div
                    key={thread.id}
                    className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-xl p-6 border border-gray-800/50 hover:border-gray-700/50 transition-colors"
                  >
                    <div className="flex items-start gap-4 mb-4">
                      <div className="w-12 h-12 rounded-xl bg-cyan-400 flex items-center justify-center text-gray-900 flex-shrink-0">
                        {thread.avatar}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <h4 className="text-gray-100">{thread.author}</h4>
                            <p className="text-gray-500 text-sm">{thread.time}</p>
                          </div>
                          {thread.trending && (
                            <span className="flex items-center gap-1 text-xs bg-orange-500/20 text-orange-400 px-3 py-1 rounded-full">
                              🔥 Trending
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg mb-2">{thread.content.split('\n\n')[0]}</h3>
                        <p className="text-gray-400 mb-4">
                          {thread.content.split('\n\n')[1]}
                        </p>
                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <span className="flex items-center gap-1">
                            <MessageCircle className="w-4 h-4" />
                            {thread.comments}
                          </span>
                          <span className="flex items-center gap-1">
                            <Share2 className="w-4 h-4" />
                            {thread.shares}
                          </span>
                          <button className="ml-auto text-gray-500 hover:text-cyan-400 transition-colors">
                            <Bookmark className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-black/30 border-t border-white/10 backdrop-blur-2xl shadow-2xl shadow-black/40">
        <div className="max-w-7xl mx-auto px-8 py-4">
          <div className="flex items-center justify-between gap-6">
            <div className="bg-white/5 backdrop-blur-sm rounded-lg p-1.5 border border-white/10">
              <button
                onClick={() => setViewMode('feed')}
                className={`flex items-center gap-2.5 px-5 py-2 rounded-lg transition-all ${viewMode === 'feed'
                  ? 'bg-cyan-400 text-gray-900 shadow-lg shadow-cyan-400/40'
                  : 'text-gray-400 hover:text-gray-200'
                  }`}
              >
                <Home className="w-5 h-5" />
                <span>Feed</span>
              </button>
            </div>

            <div className="flex-1 flex items-center gap-0 bg-white/5 backdrop-blur-sm rounded-full p-1.5 border border-white/10 max-w-3xl">
              <div className="flex items-center gap-1 pr-3">
                <button
                  onClick={() => setViewMode('profile')}
                  className={`px-6 py-2 rounded-full transition-all ${viewMode === 'profile'
                    ? 'bg-cyan-400 text-gray-900 shadow-lg shadow-cyan-400/30'
                    : 'text-gray-400 hover:text-gray-200'
                    }`}
                >
                  Profile
                </button>
                <button
                  onClick={() => setViewMode('purpose')}
                  className={`px-6 py-2 rounded-full transition-all ${viewMode === 'purpose'
                    ? 'bg-cyan-400 text-gray-900 shadow-lg shadow-cyan-400/30'
                    : 'text-gray-400 hover:text-gray-200'
                    }`}
                >
                  Purpose
                </button>
              </div>

              <div className="flex-1 relative">
                <Input
                  type="text"
                  placeholder="Search people, topics, threads..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent border-0 text-gray-100 placeholder:text-gray-500 pl-4 pr-12 py-2 focus:ring-0 focus:outline-none"
                />
                <button className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-cyan-400 transition-colors">
                  <Search className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Spacer for bottom nav */}
      <div className="h-16"></div>

      {/* Create Purpose Room Dialog */}
      <CreateRoomDialog
        open={showCreateRoomDialog}
        onOpenChange={setShowCreateRoomDialog}
        onRoomCreated={handleRoomCreated}
      />

      {/* Logout Confirmation Dialog */}
      <AlertDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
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
      </AlertDialog>

      {/* Delete Room Confirmation Dialog */}
      <AlertDialog open={showDeleteRoomDialog} onOpenChange={setShowDeleteRoomDialog}>
        <AlertDialogContent className="bg-[#0d1219] border-gray-800 text-gray-100">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-gray-100">Delete Purpose Room</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              Are you sure you want to delete "{roomToDelete?.name}"? This will permanently remove the room and its inference rules. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-gray-700 text-gray-300 hover:bg-gray-800">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteRoom}
              className="bg-red-500 hover:bg-red-600 text-white"
            >
              Delete Room
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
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
      <AuthWrapper />
    </AuthProvider>
  );
}