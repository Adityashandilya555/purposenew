import { useState, useEffect } from 'react';
import { Bell, Search, MapPin, Users, MessageCircle, Share2, Bookmark, TrendingUp, X, Image, BarChart3, FileText, Home, LogOut, Loader2 } from 'lucide-react';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Avatar } from './components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './components/ui/alert-dialog';
import { Checkbox } from './components/ui/checkbox';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import SignIn from './components/auth/SignIn';
import SignUp from './components/auth/SignUp';
import { supabase } from './lib/supabase';
import { toast } from 'sonner';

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

interface TrendingTopic {
  name: string;
  posts: string;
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

const purposeRooms = [
  { name: 'AI Revolution', members: 234, color: 'from-purple-400 to-purple-600' },
  { name: 'Web3 Future', members: 189, color: 'from-blue-400 to-blue-600' },
  { name: 'Climate Tech', members: 156, color: 'from-green-400 to-green-600' },
  { name: 'Remote Work', members: 312, color: 'from-orange-400 to-orange-600' },
  { name: 'UX Design', members: 267, color: 'from-pink-400 to-pink-600' },
  { name: 'Blockchain', members: 198, color: 'from-yellow-400 to-yellow-600' },
  { name: 'Mental Health', members: 145, color: 'from-teal-400 to-teal-600' }
];

const connections = [
  { id: 1, name: 'Sam Ruffalo' },
  { id: 2, name: 'Michael Downey Jr.' },
  { id: 3, name: 'JJ Lin' },
  { id: 4, name: 'Faye Richards' },
  { id: 5, name: 'Nigel Peck' },
  { id: 6, name: 'Chris Evanson' },
  { id: 7, name: 'Robert Chutney Sr.' },
  { id: 8, name: 'Rebecca White' },
  { id: 9, name: 'Scarlett Johanders' },
  { id: 10, name: 'Chris Hemps' }
];

function AuthenticatedApp() {
  const { user, signOut } = useAuth();
  const [viewMode, setViewMode] = useState<ViewMode>('profile');
  const [searchQuery, setSearchQuery] = useState('');
  const [profileTab, setProfileTab] = useState<ProfileTab>('threads');
  const [feedTab, setFeedTab] = useState<FeedTab>('threads');
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [selectedConnections, setSelectedConnections] = useState<number[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);

  useEffect(() => {
    if (user) {
      // Fetch user profile
      const fetchProfile = async () => {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();
        setUserProfile(data);
      };
      fetchProfile();
    }
  }, [user]);

  const toggleConnection = (id: number) => {
    setSelectedConnections(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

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

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0E0E10] via-[#151518] to-[#1A1A1D] text-gray-100">
      {/* Top Navigation */}
      <header className="border-b border-white/5 bg-black/20 backdrop-blur-xl sticky top-0 z-10 shadow-lg shadow-black/20">
        <div className="flex items-center justify-between px-6 py-4">
          <h1 className="text-cyan-400 tracking-wide">Network</h1>
          <div className="flex items-center gap-4">
            <button className="relative p-2 rounded-lg hover:bg-white/5 transition-all">
              <Bell className="w-5 h-5 text-gray-400" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-cyan-400 rounded-full shadow-lg shadow-cyan-400/50"></span>
            </button>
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
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              <span className="text-cyan-400 text-sm uppercase tracking-wider">Purpose Rooms</span>
            </div>
            <div className="space-y-2">
              {purposeRooms.map((room, idx) => (
                <button
                  key={idx}
                  className="w-full text-left p-3 rounded-lg hover:bg-white/5 transition-all backdrop-blur-sm border border-transparent hover:border-cyan-400/30 shadow-sm group"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${room.color} flex items-center justify-center shadow-lg transition-transform group-hover:scale-105`}>
                      <Users className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="text-gray-100 font-medium">{room.name}</div>
                      <div className="text-gray-500 text-sm">{room.members} members</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1">
          {viewMode === 'profile' && (
            <div className="max-w-4xl mx-auto p-4 md:p-8">
              {/* Profile Header */}
              <div className="bg-white/5 backdrop-blur-xl rounded-xl p-8 mb-8 border border-white/10 shadow-2xl shadow-black/40">
                <div className="flex items-start gap-6">
                  <div className="w-24 h-24 rounded-xl bg-gradient-to-br from-cyan-400 to-cyan-600 flex items-center justify-center text-gray-900 text-3xl flex-shrink-0 shadow-xl shadow-cyan-400/40">
                    {displayInitials}
                  </div>
                  <div className="flex-1">
                    <h2 className="text-2xl mb-2">{displayName}</h2>
                    <p className="text-gray-400 mb-4">{userProfile?.role || 'Product Designer & Creative Technologist'}</p>
                    <div className="flex items-center gap-6 mb-6">
                      <div className="flex items-center gap-2 text-gray-400">
                        <MapPin className="w-4 h-4" />
                        <span className="text-sm">{userProfile?.location || 'San Francisco'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-cyan-400" />
                        <span className="text-cyan-400 text-sm">500+ connections</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Button className="bg-cyan-400 hover:bg-cyan-500 text-gray-900 px-6 rounded-lg shadow-lg shadow-cyan-400/30 transition-all hover:shadow-cyan-400/50">
                        Connect
                      </Button>
                      <Button
                        variant="outline"
                        className="border-white/10 text-gray-300 hover:bg-white/5 px-6 rounded-lg backdrop-blur-sm"
                        onClick={() => setShowCreateRoom(true)}
                      >
                        Create Room
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex gap-2 mb-6 bg-white/5 backdrop-blur-sm rounded-full p-1.5 border border-white/10 w-fit">
                <button
                  className={`px-6 py-2.5 rounded-full transition-all whitespace-nowrap ${profileTab === 'threads'
                    ? 'bg-cyan-400 text-gray-900 shadow-lg shadow-cyan-400/30'
                    : 'text-gray-400 hover:text-gray-200'
                    }`}
                  onClick={() => setProfileTab('threads')}
                >
                  Threads
                </button>
                <button
                  className={`px-6 py-2.5 rounded-full transition-all whitespace-nowrap ${profileTab === 'wall'
                    ? 'bg-cyan-400 text-gray-900 shadow-lg shadow-cyan-400/30'
                    : 'text-gray-400 hover:text-gray-200'
                    }`}
                  onClick={() => setProfileTab('wall')}
                >
                  Wall
                </button>
                <button
                  className={`px-6 py-2.5 rounded-full transition-all whitespace-nowrap ${profileTab === 'connections'
                    ? 'bg-cyan-400 text-gray-900 shadow-lg shadow-cyan-400/30'
                    : 'text-gray-400 hover:text-gray-200'
                    }`}
                  onClick={() => setProfileTab('connections')}
                >
                  Connections
                </button>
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
                  <>
                    {/* Create Post Section */}
                    <div className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-xl p-6 border border-gray-800/50 mb-4">
                      <div className="flex items-start gap-4 mb-4">
                        <div className="w-12 h-12 rounded-xl bg-cyan-400 flex items-center justify-center text-gray-900 flex-shrink-0">
                          {displayInitials}
                        </div>
                        <div className="flex-1">
                          <textarea
                            placeholder="Share something with your connections..."
                            className="w-full bg-gray-800/60 border border-gray-700/50 text-gray-100 placeholder:text-gray-500 rounded-lg p-4 resize-none focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/30 min-h-[100px]"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <button className="flex items-center gap-2 px-4 py-2 text-gray-400 hover:text-cyan-400 hover:bg-gray-800/50 rounded-lg transition-colors">
                            <Image className="w-5 h-5" />
                            <span className="text-sm">Image</span>
                          </button>
                          <button className="flex items-center gap-2 px-4 py-2 text-gray-400 hover:text-cyan-400 hover:bg-gray-800/50 rounded-lg transition-colors">
                            <BarChart3 className="w-5 h-5" />
                            <span className="text-sm">Poll</span>
                          </button>
                          <button className="flex items-center gap-2 px-4 py-2 text-gray-400 hover:text-cyan-400 hover:bg-gray-800/50 rounded-lg transition-colors">
                            <FileText className="w-5 h-5" />
                            <span className="text-sm">Text</span>
                          </button>
                        </div>
                        <Button className="bg-cyan-400 hover:bg-cyan-500 text-gray-900 px-6 rounded-full">
                          Post
                        </Button>
                      </div>
                    </div>

                    {/* Wall Posts */}
                    <div className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-xl p-6 border border-gray-800/50 hover:border-gray-700/50 transition-colors">
                      <div className="flex items-start gap-4 mb-4">
                        <div className="w-12 h-12 rounded-xl bg-cyan-400 flex items-center justify-center text-gray-900 flex-shrink-0">
                          {displayInitials}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <h4 className="text-gray-100">{displayName}</h4>
                              <p className="text-gray-500 text-sm">6h ago • Visible to connections</p>
                            </div>
                          </div>
                          <h3 className="text-lg mb-2">Just finished redesigning our design system!</h3>
                          <p className="text-gray-400 mb-4">
                            Super excited to share this with the team. After 3 months of hard work, we finally have a cohesive system that scales across all our products. 🎉
                          </p>
                          <div className="flex items-center gap-4 text-sm text-gray-500">
                            <span className="flex items-center gap-1">
                              <MessageCircle className="w-4 h-4" />
                              12
                            </span>
                            <span className="flex items-center gap-1">
                              <Share2 className="w-4 h-4" />
                              5
                            </span>
                            <button className="ml-auto text-gray-500 hover:text-cyan-400 transition-colors">
                              <Bookmark className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}
                {profileTab === 'connections' && (
                  <div className="space-y-4">
                    <div className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-xl p-6 border border-gray-800/50 hover:border-gray-700/50 transition-colors">
                      <div className="flex items-start gap-4 mb-4">
                        <div className="w-12 h-12 rounded-xl bg-cyan-400 flex items-center justify-center text-gray-900 flex-shrink-0">
                          SC
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <h4 className="text-gray-100">Sarah Chen</h4>
                              <p className="text-gray-500 text-sm">2d ago</p>
                            </div>
                            <span className="flex items-center gap-1 text-xs bg-orange-500/20 text-orange-400 px-3 py-1 rounded-full">
                              🔥 Trending
                            </span>
                          </div>
                          <h3 className="text-lg mb-2">Breaking into Tech: A Researcher's Journey</h3>
                          <p className="text-gray-400 mb-4">
                            Transitioning from academia to tech was challenging but rewarding. Here are the key lessons I learned along the way...
                          </p>
                          <div className="flex items-center gap-4 text-sm text-gray-500">
                            <span className="flex items-center gap-1">
                              <MessageCircle className="w-4 h-4" />
                              45
                            </span>
                            <span className="flex items-center gap-1">
                              <Share2 className="w-4 h-4" />
                              18
                            </span>
                            <button className="ml-auto text-gray-500 hover:text-cyan-400 transition-colors">
                              <Bookmark className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-xl p-6 border border-gray-800/50 hover:border-gray-700/50 transition-colors">
                      <div className="flex items-start gap-4 mb-4">
                        <div className="w-12 h-12 rounded-xl bg-cyan-400 flex items-center justify-center text-gray-900 flex-shrink-0">
                          MW
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <h4 className="text-gray-100">Marcus Williams</h4>
                              <p className="text-gray-500 text-sm">3d ago</p>
                            </div>
                            <span className="flex items-center gap-1 text-xs bg-orange-500/20 text-orange-400 px-3 py-1 rounded-full">
                              🔥 Trending
                            </span>
                          </div>
                          <h3 className="text-lg mb-2">The State of Remote Collaboration Tools</h3>
                          <p className="text-gray-400 mb-4">
                            We've tested dozens of tools. Here's what actually works for distributed teams in 2025...
                          </p>
                          <div className="flex items-center gap-4 text-sm text-gray-500">
                            <span className="flex items-center gap-1">
                              <MessageCircle className="w-4 h-4" />
                              89
                            </span>
                            <span className="flex items-center gap-1">
                              <Share2 className="w-4 h-4" />
                              34
                            </span>
                            <button className="ml-auto text-gray-500 hover:text-cyan-400 transition-colors">
                              <Bookmark className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {viewMode === 'purpose' && (
            <div className="max-w-4xl mx-auto p-8">
              <div className="min-h-[60vh] flex items-start pt-20">
                <div className="bg-gradient-to-br from-gray-800/30 to-gray-900/30 backdrop-blur rounded-2xl p-6 border border-gray-800/50 max-w-2xl">
                  <p className="text-gray-300 leading-relaxed">
                    Hey there! 👋 What's on your mind today? I'm here to help you explore ideas,
                    and I find that getting perspectives from your peers often leads to the best
                    insights.
                  </p>
                </div>
              </div>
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

      {/* Create Room Dialog */}
      <Dialog open={showCreateRoom} onOpenChange={setShowCreateRoom}>
        <DialogContent className="max-w-2xl bg-[#0d1219] border-gray-800 text-gray-100">
          <DialogHeader>
            <DialogTitle className="text-gray-100">Create Room - Select Connections</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="bg-gray-800/30 rounded-lg p-4 border border-gray-700/50">
              <div className="grid grid-cols-[auto_1fr] gap-4">
                <div className="text-gray-500 text-sm">#</div>
                <div className="text-gray-500 text-sm">Name</div>
              </div>
            </div>
            <div className="space-y-1 max-h-[400px] overflow-y-auto">
              {connections.map((conn) => (
                <div
                  key={conn.id}
                  className="grid grid-cols-[auto_auto_1fr] gap-4 items-center p-3 hover:bg-gray-800/30 rounded-lg transition-colors border-b border-gray-800/30"
                >
                  <Checkbox
                    id={`conn-${conn.id}`}
                    checked={selectedConnections.includes(conn.id)}
                    onCheckedChange={() => toggleConnection(conn.id)}
                    className="border-gray-700"
                  />
                  <span className="text-gray-400 text-sm w-6">{conn.id}</span>
                  <label
                    htmlFor={`conn-${conn.id}`}
                    className="text-gray-100 cursor-pointer"
                  >
                    {conn.name}
                  </label>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <Button
              variant="outline"
              className="border-gray-700 text-gray-300 hover:bg-gray-800 px-6 rounded-full"
              onClick={() => setShowCreateRoom(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-cyan-400 hover:bg-cyan-500 text-gray-900 px-6 rounded-full"
              onClick={() => setShowCreateRoom(false)}
            >
              Create Room
            </Button>
          </div>
        </DialogContent>
      </Dialog>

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