import { useState, useEffect } from 'react';
import { logger } from './lib/logger';
import { LogOut, Loader2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './components/ui/alert-dialog';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { UserProvider, useUser } from './contexts/UserContext';
import { SessionTagsProvider } from './contexts/SessionTagsContext';
import SignIn from './components/auth/SignIn';
import SignUp from './components/auth/SignUp';
import { supabase } from './lib/supabase';
import { toast } from 'sonner';

import { ProfileTab } from './components/profile';
import { NotificationsDropdown } from './components/notifications';
import { SocialCardLayout } from './components/layout';
import { PersonaTab } from './components/tabs';
import type { TabType } from './components/navigation';

import { logoutCleanup } from './lib/purposeRoomService';
// Feed/Threads/Strings removed - Mates tab Coming Soon

type ViewMode = 'profile' | 'purpose' | 'feed';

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
  const { user } = useAuth();
  const { signOut } = useUser();
  const [viewMode, setViewMode] = useState<ViewMode>('profile');
  const [userProfile, setUserProfile] = useState<any>(null);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [loadingPersonas, setLoadingPersonas] = useState(true);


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


  // Simple handler for entering purpose mode
  const handlePurposeModeClick = () => {
    setViewMode('purpose');
  };

  // Map TabType to ViewMode for navigation
  const handleTabChange = (tab: TabType) => {
    switch (tab) {
      case 'profile':
        setViewMode('profile');
        break;
      case 'mates':
        setViewMode('feed');
        break;
      case 'persona':
        setViewMode('purpose');
        break;
    }
  };

  // Map ViewMode to TabType
  const getActiveTab = (): TabType => {
    switch (viewMode) {
      case 'profile':
        return 'profile';
      case 'feed':
        return 'mates';
      case 'purpose':
        return 'persona';
      default:
        return 'profile';
    }
  };

  return (
    <SocialCardLayout activeTab={getActiveTab()} onTabChange={handleTabChange}>

      {/* View Content */}
      <div className="h-full overflow-y-auto overflow-x-hidden">
        {viewMode === 'profile' && (
          <ProfileTab
            onSignOut={() => setShowLogoutDialog(true)}
          />
        )}

        {viewMode === 'purpose' && (
          <PersonaTab />
        )}

        {viewMode === 'feed' && (
          <div className="native-profile-container">
            <div className="native-profile-card" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
              <div className="text-center p-8">
                <div className="text-6xl mb-6">👥</div>
                <h2 className="native-profile-name" style={{ marginBottom: '12px' }}>Mates Coming Soon</h2>
                <p className="native-profile-subtitle">Connect with like-minded people</p>
              </div>
            </div>
          </div>
        )}


      </div>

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
    </SocialCardLayout>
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
      <UserProvider>
        <SessionTagsProvider>
          <AuthWrapper />
        </SessionTagsProvider>
      </UserProvider>
    </AuthProvider>
  );
}
