# Telegram Mini App - Current Structure

> **Purpose**: This document describes the exact current implementation of the Telegram Mini App, focusing on SDK integration, component hierarchy, routing, and feature connections. Use this as a reference when redesigning for the Mini App context.

---

## Status Summary

| Component | Design Status | Notes |
|-----------|--------------|-------|
| Login Page (`SignIn.tsx`) | ✅ Properly configured | Glassmorphism card, gradient text, polished UI |
| SignUp Page | ✅ Properly configured | Matches login design system |
| Main App UI | ❌ Needs redesign | Desktop-first website design with sidebars |
| Bottom Navigation | ❌ Needs mobile-first redesign | Desktop-optimized layout |
| Left Sidebar | ❌ Remove for TMA | 280px fixed sidebar not suited for mobile |

---

## Application Entry Flow

```mermaid
flowchart TB
    subgraph EntryPoint ["1. Entry Point (main.tsx)"]
        M1[main.tsx imports] --> M2["initMock.ts (FIRST!)"]
        M2 --> M3[TelegramProvider]
        M3 --> M4[NativeLayout]
        M4 --> M5[ErrorBoundary]
        M5 --> M6[App]
    end

    subgraph SDKInit ["2. SDK Initialization"]
        S1["initMock.ts runs synchronously"] --> S2{Dev mode?}
        S2 -->|Yes| S3["mockTelegramEnv()"]
        S2 -->|No| S4["Skip mock"]
        S3 --> S5["Inject CSS vars"]
        S3 --> S6["window.Telegram.WebApp"]
    end

    subgraph Provider ["3. TelegramProvider"]
        P1["setDebug()"] --> P2["init() SDK"]
        P2 --> P3["isReady = true"]
        P3 --> P4["Render children"]
    end

    subgraph Layout ["4. NativeLayout"]
        L1["Mount components"] --> L2["mountThemeParams()"]
        L2 --> L3["mountViewport()"]
        L3 --> L4["mountMiniApp()"]
        L4 --> L5["Bind CSS vars"]
        L5 --> L6["Android Stabilization"]
        L6 --> L7["expandViewport()"]
        L7 --> L8["requestFullscreen()"]
        L8 --> L9["disableVerticalSwipes()"]
        L9 --> L10["miniAppReady()"]
    end
```

---

## Telegram SDK Integration Details

### File: `src/initMock.ts`, Auto-executes on import

**Purpose**: Sets up mock Telegram environment for browser development.

**Key Functions**:
```typescript
// Runs SYNCHRONOUSLY before React renders
initializeMock();

// Checks if in real Telegram client
function isRealTelegramEnv(): boolean;

// Creates mock launch parameters
mockTelegramEnv({
  launchParams: {
    tgWebAppPlatform: 'android',  // Critical for Android behavior
    tgWebAppVersion: '8.0',       // Required for fullscreen
    tgWebAppThemeParams: {...}
  }
});

// Sets up window.Telegram.WebApp for legacy access
setupWindowTelegramWebApp();

// Injects CSS variables immediately
injectCSSVariables();
```

**Mock Values Set**:
- `--tg-viewport-height: 844px`
- `--tg-viewport-safe-area-inset-top: 44px`
- `--tg-viewport-safe-area-inset-bottom: 34px`
- All theme colors (`--tg-theme-*`)

---

### File: `src/providers/TelegramProvider.tsx`

**Purpose**: React wrapper that initializes the SDK and provides global state.

**Key Actions**:
1. Sets debug mode via `setDebug(debug)`
2. Calls `init()` to start SDK
3. Shows loading state until ready
4. Shows error state if initialization fails
5. Renders mock indicator badge in dev mode

**Usage**:
```tsx
<TelegramProvider debug={import.meta.env.DEV}>
  <App />
</TelegramProvider>
```

---

### File: `src/components/NativeLayout.tsx`

**Purpose**: Implements native Android experience with viewport stabilization.

**Android Stabilization Sequence**:
1. `mountThemeParams()` - Theme access
2. `mountViewport()` - Viewport signals
3. `mountMiniApp()` - Mini App controls
4. `bindViewportCssVars()` - CSS variable binding
5. `expandViewport()` - Expand to full height
6. `requestFullscreen()` - Remove Telegram header
7. `disableVerticalSwipes()` - Prevent accidental closure
8. `miniAppReady()` - Signal ready to Telegram

**Safety Features**:
- 2000ms timeout to force-render if stuck
- Graceful error handling for already-mounted components
- Debug overlay for viewport/safe area visualization

**CSS Classes Provided**:
```css
.tg-native-layout        /* Full viewport container */
.tg-native-layout__content /* Content with safe area padding */
.tg-safe-top/bottom       /* Utility classes for safe areas */
.tg-scrollable           /* Momentum scrolling */
```

---

## Current Routing Structure

### State-Based Navigation (No React Router)

The app uses React state for navigation instead of URL routing.

**File**: `src/App.tsx`

```typescript
type ViewMode = 'profile' | 'purpose' | 'feed' | 'profileVisitor' | 'admin';
type ProfileTab = 'threads' | 'wall' | 'connections';
type FeedTab = 'threads' | 'strings';

// Primary state
const [viewMode, setViewMode] = useState<ViewMode>('profile');
const [selectedThread, setSelectedThread] = useState<string | null>(null);
```

### Route Map

| ViewMode | Component | Description |
|----------|-----------|-------------|
| `profile` | `<ProfileHeader>` + tabs | User's own profile with Threads/Wall/Connections |
| `feed` | `<ThreadRoomsList>` or `<ThreadViewPage>` | Browse threads/strings or view specific thread |
| `purpose` | `<EventChatInterface>` | 3-persona chat for active events |
| `profileVisitor` | `<ProfileVisitorView>` | View another user's profile |
| `admin` | `<EventsListPage>` or `<EventEditorPage>` | Admin event management |

### Navigation Flow Diagram

```mermaid
flowchart TB
    subgraph AuthWrapper
        LOADING["Loading..."]
        AUTH{Session exists?}
        SIGNIN["SignIn / SignUp"]
        APP["AuthenticatedApp"]
    end

    LOADING --> AUTH
    AUTH -->|No| SIGNIN
    AUTH -->|Yes| APP

    subgraph MainViews ["View Modes (state-based)"]
        PROFILE["profile"]
        FEED["feed"]
        PURPOSE["purpose"]
        ADMIN["admin"]
        VISITOR["profileVisitor"]
    end

    APP --> PROFILE
    
    PROFILE <-->|Bottom nav| FEED
    PROFILE <-->|Bottom nav| PURPOSE
    PROFILE <-->|Bottom nav| ADMIN

    FEED -->|Select thread| THREADVIEW["ThreadViewPage"]
    THREADVIEW -->|onBack| FEED

    FEED -->|View user| VISITOR
    VISITOR -->|onBack| FEED
```

---

## Component Hierarchy

```
main.tsx
└── TelegramProvider (SDK init)
    └── NativeLayout (Viewport/Safe areas)
        └── ErrorBoundary
            └── App
                └── AuthProvider
                    └── SessionTagsProvider
                        └── AuthWrapper
                            ├── [If loading] Loader
                            ├── [If no session] SignIn / SignUp
                            └── [If session] AuthenticatedApp
                                ├── Left Sidebar (280px fixed)
                                │   ├── Logo + Branding
                                │   ├── Notifications Dropdown
                                │   ├── Event Personas List
                                │   └── Thread Stats (when viewing thread)
                                ├── Main Content (flex-1)
                                │   ├── [profile] ProfileHeader + Tabs
                                │   ├── [feed] ThreadRoomsList / ThreadViewPage
                                │   ├── [purpose] EventChatInterface
                                │   ├── [admin] EventsListPage / EventEditorPage
                                │   └── [profileVisitor] ProfileVisitorView
                                └── Bottom Navigation (fixed)
                                    └── Feed | Profile | Purpose | Admin
```

---

## Features to Consider for TMA Redesign

### Features Currently in Use ✅

| Feature | Files | Keep for TMA? |
|---------|-------|---------------|
| Authentication | `SignIn.tsx`, `SignUp.tsx`, `AuthContext.tsx` | ✅ Yes |
| Event Chat | `EventChatInterface.tsx`, `useEventChat.ts` | ✅ Core feature |
| Threads | `ThreadViewPage.tsx`, `ThreadRoomsList.tsx` | ⚠️ Simplify |
| Strings | `StringsFeed.tsx`, `StringCreationModal.tsx` | ⚠️ Review |
| Profiles | `ProfileHeader.tsx`, `ProfileVisitorView.tsx` | ⚠️ Simplify |
| Connections | `ConnectionsFeed.tsx`, `connectionService.ts` | ⚠️ Review |
| Wall Posts | `Feed.tsx`, `wallService.ts` | ⚠️ Review |
| Admin Panel | `EventsListPage.tsx`, `EventEditorPage.tsx` | ⚠️ Separate or remove |
| Notifications | `NotificationsDropdown.tsx` | ⚠️ Rethink for mobile |

### UI Components to Remove/Redesign ❌

1. **Left Sidebar (280px)** - Not mobile-friendly
2. **Bottom Navigation Bar** - Needs mobile-first redesign
3. **Desktop-width layouts** - `max-w-4xl` containers
4. **Hover states** - Replace with touch feedback
5. **Complex grids** - Simplify for vertical scroll

---

## CSS/Styling Structure

### Current Style Files

| File | Purpose |
|------|---------|
| `telegram-globals.css` | TMA-specific safe area, scrolling, theme vars |
| `globals.css` | General app styles |
| `persona-themes.css` | Persona color themes |
| `index.css` | Minimal entry styles |

### Telegram CSS Variables Available

```css
/* Safe Areas */
--tg-viewport-safe-area-inset-top
--tg-viewport-safe-area-inset-bottom
--tg-viewport-content-safe-area-inset-top
--tg-viewport-content-safe-area-inset-bottom

/* Theme Colors */
--tg-theme-bg-color
--tg-theme-text-color
--tg-theme-button-color
--tg-theme-secondary-bg-color
--tg-theme-header-bg-color
--tg-theme-bottom-bar-bg-color
--tg-theme-destructive-text-color

/* Viewport Dimensions */
--tg-viewport-height
--tg-viewport-width
--tg-viewport-stable-height
```

---

## Key Service Dependencies

### Services Used by Components

| Service | Used By | Database Tables |
|---------|---------|-----------------|
| `eventService.ts` | EventChatInterface, EventsListPage | `startup_events`, `event_personas` |
| `eventAIService.ts` | EventChatInterface | Gemini API |
| `eventGroupingService.ts` | EventChatInterface | `thread_rooms`, `thread_custom_rooms` |
| `threadService.ts` | ThreadViewPage, ThreadRoomsList | `thread_rooms`, `thread_comments` |
| `stringsService.ts` | StringsFeed, StringCreationModal | `strings_feed` |
| `connectionService.ts` | ConnectionsFeed, ProfileHeader | `user_connections` |
| `supabase.ts` | All services | Core DB client |

---

## Recommended Redesign Approach

### Phase 1: Strip to Core
1. Remove left sidebar entirely
2. Simplify to single-column layout
3. Keep only: Login → Purpose → Thread view

### Phase 2: Mobile Navigation
1. Bottom tab bar (3-4 items max)
2. Full-width card-based UI
3. Pull-to-refresh patterns
4. Native-feeling transitions

### Phase 3: Feature Audit
1. Evaluate each feature for mobile necessity
2. Consider Telegram-native alternatives (Share, Bot API)
3. Use haptic feedback extensively

---

## File References

| Category | Key Files |
|----------|-----------|
| Entry | [main.tsx](file:///Users/adityashandilya/Downloads/purpose/src/main.tsx) |
| SDK Mock | [initMock.ts](file:///Users/adityashandilya/Downloads/purpose/src/initMock.ts) |
| SDK Provider | [TelegramProvider.tsx](file:///Users/adityashandilya/Downloads/purpose/src/providers/TelegramProvider.tsx) |
| Native Layout | [NativeLayout.tsx](file:///Users/adityashandilya/Downloads/purpose/src/components/NativeLayout.tsx) |
| Main App | [App.tsx](file:///Users/adityashandilya/Downloads/purpose/src/App.tsx) |
| Auth | [SignIn.tsx](file:///Users/adityashandilya/Downloads/purpose/src/components/auth/SignIn.tsx) |
| Event Chat | [EventChatInterface.tsx](file:///Users/adityashandilya/Downloads/purpose/src/components/events/EventChatInterface.tsx) |
| TMA Styles | [telegram-globals.css](file:///Users/adityashandilya/Downloads/purpose/src/styles/telegram-globals.css) |
