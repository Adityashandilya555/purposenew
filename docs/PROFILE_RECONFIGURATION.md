# Profile Page Reconfiguration - Documentation

This document captures all code changes and logic related to the Profile page redesign for the Telegram Mini App.

---

## Table of Contents
1. [User Requirements](#user-requirements)
2. [Legacy Profile Implementation](#legacy-profile-implementation)
3. [New Profile Implementation](#new-profile-implementation)
4. [Component Files Created/Modified](#component-files-createdmodified)
5. [Key Code Logic](#key-code-logic)

---

## User Requirements

### Request 1: Social Card Layout Shell
Create a mobile-first "Social Card" shell replacing the desktop-first authenticated layout with:
- `SocialCardLayout.tsx` - responsive height using `--tg-viewport-height`
- `BottomTabBar.tsx` - tab bar with SVG icons and haptic feedback

### Request 2: ProfileCard Component
Create a Profile Card component based on HTML design (`Telegram Mini App.html`) with:
- Clickable avatar for upload
- User info display (name, bio, join date)
- Telegram share integration

### Request 3: Glassmorphism Redesign
Add frosted glass aesthetic with Android WebView performance constraints:
- `backdrop-blur-md` only on main container (no nested blurs)
- `@supports` fallback for unsupported browsers
- `will-change: transform` for flicker prevention
- `active:scale-95` touch feedback

### Request 4: Convert HTML Prototype to React
Convert `redesigned_telegram_profile_ui.html` to React components:
- Hero image card (360px height, rounded corners, dramatic shadow)
- Glass info card overlapping hero (-90px margin-top)
- Edit sheet with year selection and traits toggle (max 3)
- Pill colors cycling through cyan/purple/green

### Request 5: Full-Bleed Layout (Later Reverted)
Make profile card edge-to-edge. **This was reverted** - user clarified they wanted the original HTML design with hero card at top and overlapping glass card below.

---

## Legacy Profile Implementation

### File: `src/components/profile/ProfileHeader.tsx`
**Lines:** 329 | **Purpose:** Original desktop profile header

```tsx
// Key imports
import { MapPin, Users, Camera, GraduationCap } from 'lucide-react';
import { EditProfileDialog } from './EditProfileDialog';
import { AboutMeDialog } from './AboutMeDialog';
import { ConnectionSearchDialog } from './ConnectionSearchDialog';

// Key props
interface ProfileHeaderProps {
  user: any;
  userProfile: any;
  displayName: string;
  displayInitials: string;
  onProfileUpdate: () => void;
  onCreateRoom: () => void;
  searchQuery?: string;
}

// Key functions
- handleCoverUpload(e) - Uploads cover image to Supabase storage
- handleAvatarUpload(e) - Uploads avatar image to Supabase storage
- fetchConnectionCount() - Gets connection count for user
```

### Legacy App.tsx Profile View (REMOVED)
```tsx
{viewMode === 'profile' && (
  <div className="max-w-4xl mx-auto p-4 md:p-8">
    <ProfileHeader
      user={user}
      userProfile={userProfile}
      displayName={displayName}
      displayInitials={displayInitials}
      searchQuery={searchQuery}
      onProfileUpdate={() => { /* refresh profile */ }}
      onCreateRoom={() => setViewMode('purpose')}
    />

    {/* Navigation Tabs */}
    <div className="flex gap-2 bg-zinc-900/80 ...">
      <button>Threads</button>
      <button>Wall</button>
      <button>Connections</button>
    </div>

    {/* Tab Content */}
    {profileTab === 'threads' && <MentionsFeed />}
    {profileTab === 'wall' && <Feed />}
    {profileTab === 'connections' && <ConnectionsFeed />}
  </div>
)}
```

---

## New Profile Implementation

### File: `src/components/profile/ProfileTab.tsx`
**Lines:** ~290 | **Purpose:** Mobile-first profile view matching HTML design

```tsx
interface ProfileTabProps {
  user: User;
  userProfile: Profile | null;
  onProfileUpdate?: () => void;
}

// Profile state
const displayName = userProfile?.full_name || user?.user_metadata?.full_name || 'User';
const avatarUrl = userProfile?.avatar_url || user?.user_metadata?.avatar_url;
const bio = userProfile?.bio || 'Tap edit to add your bio...';
const year = userProfile?.year || '1st Year';
const traits: string[] = userProfile?.traits || [];

// Key functions
- handleEditOpen() - Opens edit sheet with haptic feedback
- handleShare() - Telegram.WebApp.shareUrl() or navigator.share fallback
- handleImageClick() - Triggers file input for avatar upload
- handleFileSelect(e) - Validates, compresses, uploads image to Supabase
- handleSaveProfile(data) - Saves profile data to Supabase
```

**JSX Structure:**
```tsx
<div className="h-full w-full overflow-y-auto" style={{ background: 'linear-gradient(...)' }}>
  
  {/* HERO SECTION - 360px height */}
  <section className="h-[360px] pt-6 flex justify-center">
    <div className="w-[92%] h-full rounded-[36px] overflow-hidden relative
                    shadow-[0_30px_90px_rgba(0,0,0,0.85)]">
      <img src={avatarUrl} className="w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/85" />
    </div>
  </section>

  {/* PROFILE CARD - Glass card overlapping hero */}
  <div className="relative -mt-[90px] mx-[18px] p-[18px] pb-5 rounded-[28px]
                  backdrop-blur-[18px]
                  shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12),...]"
       style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.10), rgba(255,255,255,0.04))' }}>
    
    <h1 className="text-[26px] font-extrabold text-white">{displayName}</h1>
    <p className="text-sm text-white/80 mt-1">{year} · Student</p>
    
    {/* Trait Pills */}
    {traits.map((trait, i) => (
      <span className={PILL_COLORS[i % 3]}>{trait}</span>
    ))}
    
    {/* About */}
    <p className="mt-4 text-sm text-[#9ca3af]">{bio}</p>
    
    {/* FAB Buttons */}
    <button onClick={handleEditOpen}>Edit</button>
    <button onClick={handleShare}>Share</button>
  </div>

  <EditSheet isOpen={isEditing} onClose={...} onSave={...} />
</div>
```

### File: `src/components/profile/EditSheet.tsx`
**Lines:** ~250 | **Purpose:** Slide-up edit modal

```tsx
interface EditSheetProps {
  isOpen: boolean;
  onClose: () => void;
  profile: ProfileData;
  onSave: (data: ProfileData) => void;
  onImageUpload?: (file: File) => Promise<string>;
  uploading?: boolean;
}

// State
const [name, setName] = useState(profile.name);
const [year, setYear] = useState(profile.year);
const [about, setAbout] = useState(profile.about);
const [traits, setTraits] = useState<string[]>(profile.traits);

// Key logic

// Year selection - SINGLE SELECT
const handleYearSelect = (y: string) => {
  HapticFeedback.impact('light');
  setYear(y);  // Only one year can be active
};

// Trait selection - MAX 3 TOGGLE
const handleTraitToggle = (trait: string) => {
  HapticFeedback.impact('light');
  if (traits.includes(trait)) {
    setTraits(traits.filter(t => t !== trait));  // Remove if exists
  } else if (traits.length < 3) {
    setTraits([...traits, trait]);  // Add only if < 3
  }
  // If already 3, do nothing
};
```

**JSX Structure:**
```tsx
{isOpen && (
  <>
    {/* Backdrop */}
    <div className="fixed inset-0 bg-black/60 z-40" onClick={onClose} />
    
    {/* Sheet */}
    <div className="fixed bottom-0 left-0 right-0 z-50 
                    bg-[#020617] rounded-t-[28px] p-5 max-h-[90vh] overflow-y-auto
                    transform transition-transform duration-300">
      
      <h2>Edit Profile</h2>
      
      {/* Name Input */}
      <input value={name} onChange={...} />
      
      {/* Year Tags - Single Select */}
      {YEARS.map(y => (
        <button 
          onClick={() => handleYearSelect(y)}
          className={year === y ? 'active' : ''}>
          {y}
        </button>
      ))}
      
      {/* Trait Tags - Max 3 */}
      {AVAILABLE_TRAITS.map(trait => (
        <button 
          onClick={() => handleTraitToggle(trait)}
          className={traits.includes(trait) ? 'active' : ''}>
          {trait}
        </button>
      ))}
      
      {/* About Textarea */}
      <textarea value={about} onChange={...} />
      
      {/* Image Upload */}
      <input type="file" accept="image/*" />
      
      <button onClick={handleSave}>Save Changes</button>
    </div>
  </>
)}
```

---

## Component Files Created/Modified

| File | Action | Description |
|------|--------|-------------|
| `src/components/profile/ProfileTab.tsx` | NEW | Main profile view with hero + glass card |
| `src/components/profile/EditSheet.tsx` | NEW | Slide-up edit modal |
| `src/components/profile/index.ts` | MODIFIED | Added exports for ProfileTab, EditSheet |
| `src/components/cards/ProfileCard.tsx` | NEW (legacy) | Glassmorphism card (replaced by ProfileTab) |
| `src/components/cards/index.ts` | NEW | Barrel export for cards |
| `src/components/layout/SocialCardLayout.tsx` | NEW | Mobile layout wrapper |
| `src/components/layout/social-card-layout.css` | NEW | CSS for social card shell |
| `src/components/navigation/BottomTabBar.tsx` | NEW | Tab bar with icons |
| `src/App.tsx` | MODIFIED | Replaced ProfileHeader with ProfileTab |

---

## Key Code Logic

### Pill Colors (Cycling)
```tsx
const PILL_COLORS = [
  'bg-[rgba(42,171,238,0.18)] border-[rgba(42,171,238,0.35)]',  // Cyan
  'bg-[rgba(168,85,247,0.18)] border-[rgba(168,85,247,0.35)]', // Purple
  'bg-[rgba(34,197,94,0.18)] border-[rgba(34,197,94,0.35)]',   // Green
];

// Usage: traits.map((trait, index) => PILL_COLORS[index % 3])
```

### Image Upload Flow
```tsx
const handleFileSelect = async (e) => {
  const file = e.target.files?.[0];
  
  // 1. Validate
  if (!isImageFile(file)) return toast.error('Invalid file');
  if (!validateImageSize(file, 10)) return toast.error('Too large');
  
  // 2. Compress
  const compressed = await compressImage(file, 900, 900, 0.85);
  
  // 3. Upload to Supabase storage
  const url = await uploadImage(compressed, 'avatars', `${userId}/${timestamp}.jpg`);
  
  // 4. Update profile in database
  await supabase.from('profiles').update({ avatar_url: url }).eq('id', userId);
  
  // 5. Refresh UI
  onProfileUpdate?.();
};
```

### Telegram Share Integration
```tsx
const handleShare = async () => {
  HapticFeedback.impact('light');
  
  const tg = (window as any).Telegram?.WebApp;
  if (tg?.shareUrl) {
    tg.shareUrl(window.location.href, 'Check out my profile');
  } else if (navigator.share) {
    await navigator.share({ title: displayName, url: window.location.href });
  } else {
    toast.info('Share is available in Telegram');
  }
};
```

### CSS Key Values (from HTML)
```css
/* Hero card shadow */
shadow-[0_30px_90px_rgba(0,0,0,0.85)]

/* Profile card glass effect */
background: linear-gradient(180deg, rgba(255,255,255,0.10), rgba(255,255,255,0.04));
backdrop-filter: blur(18px);
shadow: inset 0 0 0 1px rgba(255,255,255,0.12), 0 25px 60px rgba(0,0,0,0.65);

/* FAB shadow */
shadow-[0_18px_45px_rgba(0,0,0,0.7)]       /* Dark FAB */
shadow-[0_18px_45px_rgba(42,171,238,0.45)] /* Primary FAB */
```

---

## Git Commits on `social-card-layout` Branch

1. `a551bef` - Social Card Layout shell
2. `f7cd95f` - ProfileCard component
3. `d62a673` - Glassmorphism redesign
4. `5ee7749` - ProfileTab from HTML prototype
5. `3b2faba` - Full-bleed layout (later reverted)
6. `f6de24e` - Fix visibility issue
7. *(pending)* - Restore original HTML design layout

---

*Last Updated: 2026-01-15*
