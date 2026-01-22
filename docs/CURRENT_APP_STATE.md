# Current Mini App State - Technical Overview

> **Purpose**: This document describes the current state of the Telegram Mini App for AI agents to understand what's built, the tech stack involved, and the user flow.
> 
> **Last Updated**: 2026-01-17

---

## Executive Summary

**What's Built**: A Telegram Mini App with functional authentication and three main tabs (Profile, Mates, Persona), designed to run as a native-feeling Android experience within Telegram.

**Current Status**: 
- ✅ Login/Signup fully functional
- ✅ Profile Tab fully implemented
- ✅ Persona Tab fully implemented  
- 🚧 Mates Tab shows "Coming Soon" placeholder

---

## Technology Stack

### Frontend Framework
| Technology | Version | Purpose |
|------------|---------|---------|
| **React** | 18.3.1 | Core UI library |
| **TypeScript** | 5.9.3 | Type-safe development |
| **Vite** | 6.3.5 | Build tool and dev server |

### Telegram Integration
| Technology | Version | Purpose |
|------------|---------|---------|
| **@telegram-apps/sdk-react** | 3.3.9 | Official Telegram Mini App SDK |
| Custom `initMock.ts` | - | Mock Telegram environment for browser development |
| `TelegramProvider` | - | React wrapper for SDK initialization |
| `NativeLayout` | - | Viewport stabilization and native Android experience |

### UI & Styling
| Technology | Version | Purpose |
|------------|---------|---------|
| **TailwindCSS** | 4.1.17 | Utility-first CSS framework |
| **Radix UI** | Various | Headless accessible components |
| **Lucide React** | 0.487.0 | Icon library |
| **Sonner** | 2.0.3 | Toast notifications |
| **Vaul** | 1.1.2 | Bottom sheet drawer component |
| **next-themes** | 0.4.6 | Theme management |

### Backend & Database
| Technology | Version | Purpose |
|------------|---------|---------|
| **Supabase** | 2.86.0 | Backend as a Service (BaaS) |
| PostgreSQL | - | Database (via Supabase) |
| Supabase Auth | - | User authentication |
| Supabase Storage | - | Avatar image storage |

### Form Handling
| Technology | Version | Purpose |
|------------|---------|---------|
| **react-hook-form** | 7.55.0 | Form state management |
| **class-variance-authority** | 0.7.1 | CSS variant management |

### Other Libraries
| Technology | Version | Purpose |
|------------|---------|---------|
| **react-markdown** | 10.1.0 | Markdown rendering (future use) |
| **embla-carousel-react** | 8.6.0 | Carousel component |
| **recharts** | 2.15.2 | Charts (future use) |

---

## Application Architecture

### Entry Point Flow

```mermaid
flowchart TB
    START[Browser Loads App] --> MOCK[initMock.ts Auto-Executes]
    MOCK --> PROVIDER[TelegramProvider Initializes SDK]
    PROVIDER --> NATIVE[NativeLayout Stabilizes Viewport]
    NATIVE --> ERROR[ErrorBoundary Wraps App]
    ERROR --> APP[App.tsx Renders]
    APP --> AUTH{User Authenticated?}
    AUTH -->|No| LOGIN[SignIn/SignUp]
    AUTH -->|Yes| MAIN[Main App with Tabs]
```

### Component Hierarchy

```
index.html
  └─ main.tsx
      ├─ initMock.ts (runs first, synchronously)
      └─ TelegramProvider
          └─ NativeLayout
              └─ ErrorBoundary
                  └─ App
                      └─ AuthProvider
                          └─ UserProvider
                              └─ SessionTagsProvider
                                  └─ AuthWrapper
                                      ├─ [Unauthenticated] SignIn/SignUp
                                      └─ [Authenticated] AuthenticatedApp
                                          └─ SocialCardLayout
                                              ├─ Content (swipeable)
                                              │   ├─ ProfileTab
                                              │   ├─ Mates (Coming Soon)
                                              │   └─ PersonaTab
                                              └─ BottomTabBar
```

---

## User Flow

### 1. App Launch & Authentication

```mermaid
flowchart LR
    A[User Opens Mini App] --> B{Existing Session?}
    B -->|No| C[SignIn Screen]
    B -->|Yes| D[Main App]
    C --> E{Has Account?}
    E -->|No| F[SignUp Screen]
    E -->|Yes| G[Enter Email/Password]
    F --> H[Enter Email/Password/Name]
    G --> I[Supabase Auth]
    H --> I
    I --> J{Success?}
    J -->|Yes| D
    J -->|No| K[Show Error Toast]
```

**Implementation Details**:
- **File**: `src/components/auth/SignIn.tsx`, `SignUp.tsx`
- **Authentication**: Supabase email/password auth
- **Session Management**: `AuthContext` maintains global auth state
- **UI**: Glassmorphism cards with gradient accents
- **Validation**: Real-time form validation via `react-hook-form`

### 2. Main App Navigation (Post-Login)

```mermaid
flowchart TB
    MAIN[Main App Loaded] --> DEFAULT[Default: Profile Tab]
    
    subgraph Navigation
        PROFILE[Profile Tab]
        MATES[Mates Tab]
        PERSONA[Persona Tab]
    end
    
    DEFAULT --> PROFILE
    
    PROFILE <-->|Tap or Swipe| MATES
    MATES <-->|Tap or Swipe| PERSONA
    PERSONA <-->|Tap or Swipe| PROFILE
    
    PROFILE --> PROFILE_ACTIONS[Edit, Share, Sign Out]
    PERSONA --> PERSONA_ACTIONS[Chat with Atlas Bot, Share]
```

**Navigation Methods**:
1. **Bottom Tab Bar**: Tap icons to switch tabs
2. **Swipe Gestures**: Swipe left/right to navigate between tabs
3. **Haptic Feedback**: Light haptic on every tab change

**Implementation**:
- **Layout**: `src/components/layout/SocialCardLayout.tsx`
- **Tab Bar**: `src/components/navigation/BottomTabBar.tsx`
- **State**: React state-based routing (no URL routing)

---

## Feature Breakdown

### 🟢 Feature 1: Profile Tab (Fully Functional)

**What It Does**: Displays and allows editing of user profile.

**User Actions**:
- **View Profile**: Name, year, traits, bio, avatar
- **Edit Profile**: Opens bottom sheet to modify all fields
- **Change Avatar**: Upload new image to Supabase Storage
- **Share Profile**: Native Telegram share or clipboard copy
- **Add to Home Screen**: Prompts user to add app to Android home screen
- **Sign Out**: Clears session and returns to login

**Technical Implementation**:

| Aspect | Implementation |
|--------|----------------|
| **Component** | `src/components/profile/ProfileTab.tsx` |
| **Edit UI** | `src/components/profile/EditSheet.tsx` (bottom drawer) |
| **State** | `UserContext` provides global profile state |
| **Database** | Supabase `profiles` table |
| **Storage** | Supabase `avatars` bucket for images |
| **SDK Features** | `BackButton`, `HapticFeedback`, `shareUrl`, `addToHomeScreen` |

**Data Flow**:
```mermaid
flowchart LR
    A[ProfileTab Renders] --> B[UserContext]
    B --> C{Profile Exists?}
    C -->|Yes| D[Display Profile]
    C -->|No| E[Show Default Values]
    D --> F[User Taps Edit]
    F --> G[EditSheet Opens]
    G --> H[User Modifies Fields]
    H --> I[User Taps Save]
    I --> J[Upload Avatar if Changed]
    J --> K[Update Supabase profiles Table]
    K --> L[UserContext Updates]
    L --> M[UI Re-renders]
```

**Database Schema** (`profiles` table):
```typescript
{
  id: uuid (FK to auth.users)
  full_name: text
  year: text ('1st Year', '2nd Year', etc.)
  traits: text[] (array of trait strings)
  bio: text
  avatar_url: text (Supabase Storage URL)
}
```

---

### 🟢 Feature 2: Persona Tab (Fully Functional)

**What It Does**: Displays AI persona "Atlas" and allows users to chat via external Telegram bot.

**User Actions**:
- **View Persona**: Name, subtitle, traits, bio, avatar
- **Chat**: Opens separate Telegram bot (`@atlas_companion_bot`)
- **Share**: Share bot link via Telegram or native share

**Technical Implementation**:

| Aspect | Implementation |
|--------|----------------|
| **Component** | `src/components/tabs/PersonaTab.tsx` |
| **Data** | Hardcoded persona data (name, traits, bio, image URL) |
| **Bot Integration** | Deep link: `https://t.me/atlas_companion_bot` |
| **SDK Features** | `openTelegramLink`, `shareUrl`, `HapticFeedback` |

**Interaction Flow**:
```mermaid
flowchart LR
    A[User Views Persona] --> B[Clicks Chat Button]
    B --> C[Haptic Feedback]
    C --> D{Running in Telegram?}
    D -->|Yes| E[openTelegramLink]
    D -->|No| F[window.open fallback]
    E --> G[Opens Atlas Bot in Telegram]
    F --> G
```

**Persona Data Structure**:
```typescript
{
  name: 'Atlas',
  subtitle: 'AI Companion',
  traits: ['Curious', 'Empathetic', 'Insightful', 'Creative', 'Thoughtful'],
  bio: 'I\'m here to help you explore ideas...',
  imageUrl: 'https://images.unsplash.com/...',
  botUsername: 'atlas_companion_bot'
}
```

---

### 🟡 Feature 3: Mates Tab (Coming Soon)

**Current State**: Placeholder UI with "Coming Soon" message.

**Planned Functionality** (based on codebase):
- Connect with like-minded people
- Browse user profiles
- View connections feed

**Technical Stub**:
```tsx
// In App.tsx viewMode === 'feed'
<div className="native-profile-card">
  <div className="text-center">
    <div className="text-6xl">👥</div>
    <h2>Mates Coming Soon</h2>
    <p>Connect with like-minded people</p>
  </div>
</div>
```

---

## Telegram SDK Integration

### Initialization Sequence

**1. Mock Environment Setup** (`initMock.ts`)
- Runs **first**, before React renders
- Checks if in real Telegram client
- If in browser, creates mock `window.Telegram.WebApp` object
- Injects CSS variables for safe areas and theme colors

**2. SDK Initialization** (`TelegramProvider.tsx`)
```typescript
useEffect(() => {
  setDebug(debug);
  init(); // Initialize SDK
  setIsReady(true);
}, []);
```

**3. Viewport Stabilization** (`NativeLayout.tsx`)
```typescript
// Android Stabilization Sequence
mountThemeParams();
mountViewport();
mountMiniApp();
bindViewportCSSVars();
expandViewport();
requestFullscreen();
disableVerticalSwipes();
miniAppReady();
```

### CSS Variables Provided by SDK

```css
/* Safe Area Insets */
--tg-viewport-safe-area-inset-top: 44px;
--tg-viewport-safe-area-inset-bottom: 34px;

/* Theme Colors */
--tg-theme-bg-color: #0E0E10;
--tg-theme-text-color: #FFFFFF;
--tg-theme-button-color: #00C2FF;
--tg-theme-secondary-bg-color: #151518;

/* Viewport Dimensions */
--tg-viewport-height: 844px;
--tg-viewport-width: 390px;
```

### SDK Methods Used

| Method | Used In | Purpose |
|--------|---------|---------|
| `expand()` | SocialCardLayout | Expand to full viewport height |
| `requestFullscreen()` | SocialCardLayout | Remove Telegram header bar |
| `disableVerticalSwipes()` | SocialCardLayout | Prevent accidental app close |
| `BackButton.show()` | ProfileTab (when editing) | Show native back button |
| `HapticFeedback.impactOccurred()` | All tabs | Tactile feedback |
| `shareUrl()` | ProfileTab, PersonaTab | Native sharing |
| `openTelegramLink()` | PersonaTab | Open external bot |
| `addToHomeScreen()` | ProfileTab | Add app to home screen |
| `checkHomeScreenStatus()` | ProfileTab | Check if already added |

---

## Routing & Navigation

### State-Based Routing (No URL Router)

**Why**: Telegram Mini Apps don't use traditional URL routing.

**Implementation**:
```typescript
type ViewMode = 'profile' | 'purpose' | 'feed';
const [viewMode, setViewMode] = useState<ViewMode>('profile');

// TabType maps to ViewMode
type TabType = 'profile' | 'persona' | 'mates';

const handleTabChange = (tab: TabType) => {
  switch (tab) {
    case 'profile': setViewMode('profile'); break;
    case 'mates': setViewMode('feed'); break;
    case 'persona': setViewMode('purpose'); break;
  }
};
```

### Navigation State Machine

```mermaid
stateDiagram-v2
    [*] --> Profile
    Profile --> Mates: Tab/Swipe
    Profile --> Persona: Tab/Swipe
    Mates --> Profile: Tab/Swipe
    Mates --> Persona: Tab/Swipe
    Persona --> Profile: Tab/Swipe
    Persona --> Mates: Tab/Swipe
    
    Profile --> EditSheet: Edit Button
    EditSheet --> Profile: Back/Save
```

---

## Context Providers

### 1. AuthContext (`src/contexts/AuthContext.tsx`)

**Purpose**: Manages authentication state globally.

**Provides**:
```typescript
{
  session: Session | null;
  user: User | null;
  loading: boolean;
}
```

**Key Functions**:
- Subscribes to Supabase `onAuthStateChange`
- Persists session across app reloads
- Provides user object to entire app

---

### 2. UserContext (`src/contexts/UserContext.tsx`)

**Purpose**: Manages user profile state and operations.

**Provides**:
```typescript
{
  profile: Profile | null;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
  signOut: () => Promise<void>;
  isLoading: boolean;
}
```

**Key Features**:
- Fetches profile from `profiles` table on mount
- Optimistic UI updates
- Automatic Supabase sync
- Profile caching

---

### 3. SessionTagsProvider (`src/contexts/SessionTagsContext.tsx`)

**Purpose**: Manages session-specific tags (future feature support).

---

## Styling System

### CSS Architecture

```
src/
├─ index.css (entry point)
└─ styles/
   ├─ telegram-globals.css (TMA-specific styles)
   ├─ native-overrides.css (native-feeling components)
   ├─ persona-themes.css (persona color themes)
   └─ social-card-layout.css (layout styles)
```

### Native Design Principles

1. **Safe Area Padding**: All content respects `--tg-viewport-safe-area-inset-*`
2. **Momentum Scrolling**: `-webkit-overflow-scrolling: touch`
3. **Native Colors**: Uses Telegram theme colors via CSS variables
4. **Glassmorphism**: Frosted glass effects on cards
5. **Touch-Optimized**: 48px+ touch targets, no hover states
6. **Full Viewport**: Expands to `--tg-viewport-height` for native fullscreen feel

### Key CSS Classes

```css
.native-profile-container   /* Main container with safe area padding */
.native-profile-card        /* Glassmorphism card */
.native-profile-image       /* 360px hero image section */
.native-profile-content     /* Content section with flex layout */
.native-trait-pill          /* Colored trait pills */
.native-action-btn          /* Primary/secondary/danger buttons */
.tg-scrollable              /* Momentum scrolling container */
```

---

## Database Schema (Supabase)

### `profiles` Table

| Column | Type | Description |
|--------|------|-------------|
| `id` | uuid | Primary key, FK to `auth.users.id` |
| `full_name` | text | User's display name |
| `year` | text | Academic year (1st-4th) |
| `traits` | text[] | Array of personality traits |
| `bio` | text | User biography |
| `avatar_url` | text | URL to Supabase Storage image |
| `created_at` | timestamp | Record creation time |
| `updated_at` | timestamp | Last update time |

### Storage Buckets

**`avatars` Bucket**:
- Public read access
- Authenticated upload only
- File path: `{user_id}/avatar-{timestamp}.{ext}`
- Image formats: jpg, png, webp

---

## Development Workflow

### Local Development

```bash
# Install dependencies
npm install

# Start dev server (runs on http://localhost:5173)
npm run dev

# Build for production
npm run build

# Run tests
npm test
```

### Environment Variables

```bash
# .env.local
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### Mock vs. Real Telegram

| Environment | Detection | Behavior |
|-------------|-----------|----------|
| **Real Telegram** | `window.Telegram?.WebApp?.initData` exists | Uses real SDK |
| **Browser** | No `initData` | `initMock.ts` creates mock environment |
| **Debug Mode** | `import.meta.env.DEV` | Shows "MOCK" badge, verbose logging |

---

## Key Files Reference

| Category | File Path | Purpose |
|----------|-----------|---------|
| **Entry** | [main.tsx](file:///Users/adityashandilya/Downloads/purpose/src/main.tsx) | Application entry point |
| **SDK Mock** | [initMock.ts](file:///Users/adityashandilya/Downloads/purpose/src/initMock.ts) | Mock Telegram environment |
| **SDK Provider** | [TelegramProvider.tsx](file:///Users/adityashandilya/Downloads/purpose/src/providers/TelegramProvider.tsx) | React SDK wrapper |
| **Native Layout** | [NativeLayout.tsx](file:///Users/adityashandilya/Downloads/purpose/src/components/NativeLayout.tsx) | Viewport stabilization |
| **Main App** | [App.tsx](file:///Users/adityashandilya/Downloads/purpose/src/App.tsx) | Main app logic & routing |
| **Auth** | [SignIn.tsx](file:///Users/adityashandilya/Downloads/purpose/src/components/auth/SignIn.tsx) | Login screen |
| **Profile** | [ProfileTab.tsx](file:///Users/adityashandilya/Downloads/purpose/src/components/profile/ProfileTab.tsx) | Profile view & edit |
| **Persona** | [PersonaTab.tsx](file:///Users/adityashandilya/Downloads/purpose/src/components/tabs/PersonaTab.tsx) | AI persona card |
| **Layout** | [SocialCardLayout.tsx](file:///Users/adityashandilya/Downloads/purpose/src/components/layout/SocialCardLayout.tsx) | Tab navigation wrapper |
| **Auth Context** | [AuthContext.tsx](file:///Users/adityashandilya/Downloads/purpose/src/contexts/AuthContext.tsx) | Auth state management |
| **User Context** | [UserContext.tsx](file:///Users/adityashandilya/Downloads/purpose/src/contexts/UserContext.tsx) | Profile state management |

---

## Future Expansion Areas

Based on the codebase structure, these features exist but are not yet integrated into the TMA:

1. **Threads/Strings** - Social feed features
2. **Connections** - User networking
3. **Events** - Event management and chat
4. **Purpose Rooms** - AI-powered conversation rooms
5. **Wall Posts** - User-generated content

**Current Focus**: Core profile and persona experience for Telegram Mini App.

---

## Summary for AI Agents

**What You Need to Know**:

1. ✅ **Authentication works**: Supabase email/password, managed by `AuthContext`
2. ✅ **Profile management works**: Full CRUD on `profiles` table, with image upload
3. ✅ **Persona display works**: Hardcoded "Atlas" data, links to external bot
4. 🚧 **Mates tab is placeholder**: Shows "Coming Soon" UI
5. **Navigation**: State-based (no URL routing), supports swipe gestures
6. **Telegram SDK**: Fully integrated with mock for browser testing
7. **Styling**: Uses Tailwind + custom CSS with Telegram theme variables
8. **Database**: Supabase PostgreSQL with Storage for images

**Development Pattern**: 
- All components use TypeScript with strict typing
- React Context for global state (Auth, User, SessionTags)
- Supabase for backend (auth, database, storage)
- Bottom sheet drawers for modals (using Vaul)
- Haptic feedback on all interactions
- Native Android fullscreen experience
