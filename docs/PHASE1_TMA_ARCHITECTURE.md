# Phase 1: Telegram Mini App Architecture

## Overview

This document describes the current implementation of the Purpose Telegram Mini App (TMA), including routing logic, SDK integration, and native features.

---

## Technology Stack

| Layer | Technology |
|-------|------------|
| Framework | React 18 + TypeScript |
| Build | Vite 6 |
| UI | Tailwind CSS 4, Radix UI |
| Database | Supabase |
| TMA SDK | @telegram-apps/sdk-react v3.3.9 |

---

## Application Structure

```
src/
├── main.tsx              # Entry point with TelegramProvider
├── App.tsx               # Main app with routing
├── providers/
│   └── TelegramProvider.tsx  # SDK initialization, mocking
├── components/
│   ├── NativeLayout.tsx  # Native viewport wrapper
│   ├── auth/             # SignIn, SignUp
│   ├── layout/           # SocialCardLayout (tab-based layout)
│   ├── navigation/       # BottomTabBar
│   ├── profile/          # ProfileTab, EditSheet
│   ├── tabs/             # PersonaTab
│   └── ui/               # shadcn/ui components
├── contexts/
│   ├── AuthContext.tsx   # Supabase auth state
│   ├── UserContext.tsx   # User profile state
│   └── SessionTagsContext.tsx
└── lib/
    ├── supabase.ts       # Supabase client
    ├── connectionService.ts  # Future Mates feature
    └── future_tools_for_mates_tab.ts  # Reserved logic
```

---

## Routing Architecture

### Tab-Based Navigation

The app uses in-memory state routing (no react-router) with 3 main tabs:

```tsx
type ViewMode = 'profile' | 'purpose' | 'feed';
type TabType = 'profile' | 'persona' | 'mates';
```

| Tab | ViewMode | Component | Status |
|-----|----------|-----------|--------|
| Profile | `profile` | `ProfileTab` | ✅ Active |
| Persona | `purpose` | `PersonaTab` | ✅ Active |
| Mates | `feed` | Coming Soon | 🔜 Placeholder |

### Navigation Flow

```mermaid
graph TD
    A[App.tsx] --> B{viewMode}
    B -->|profile| C[ProfileTab]
    B -->|purpose| D[PersonaTab]
    B -->|feed| E[Mates Placeholder]
    
    F[BottomTabBar] -->|onClick| G[handleTabChange]
    G --> H[setViewMode]
```

---

## TMA SDK Integration

### Provider Hierarchy

```tsx
// main.tsx
<TelegramProvider>        {/* SDK init + mocking */}
  <NativeLayout>          {/* Viewport + safe areas */}
    <App />               {/* Auth + main UI */}
  </NativeLayout>
</TelegramProvider>
```

### NativeLayout Features

| Feature | Method | Status |
|---------|--------|--------|
| Full-screen mode | `requestFullscreen()` | ✅ Enabled |
| Viewport expand | `expandViewport()` | ✅ Enabled |
| Disable swipes | `disableVerticalSwipes()` | ✅ Enabled |
| CSS vars binding | `bindViewportCssVars()` | ✅ Enabled |
| Safe area padding | `contentSafeAreaInsets` | ✅ Enabled |
| Add to Home Screen | `addToHomeScreen()` | ⚠️ Not yet |
| Back Button | `BackButton` | ❌ Not needed (single-screen) |

### Type Declarations

Custom Telegram WebApp types in `/src/types/telegram.d.ts`:

```typescript
interface Window {
  Telegram?: {
    WebApp?: {
      expand?: () => void;
      requestFullscreen?: () => void;
      HapticFeedback?: { ... };
      openTelegramLink?: (url: string) => void;
      // Add to Home Screen - TODO
    };
  };
}
```

---

## Add to Home Screen Feature

### Required Implementation

Per `blueprint.md` Section 5, we need:

1. **Check status**: `checkHomeScreenStatus()` → `'unsupported' | 'unknown' | 'missed' | 'added'`
2. **Show prompt**: Only if status is `'missed'` or `'unknown'`
3. **Add shortcut**: `addToHomeScreen()` on user action
4. **Listen result**: `homeScreenAdded` event

### Implementation Status: 🔜 Pending

The feature requires the `miniApp` component from `@telegram-apps/sdk-react` to be properly initialized and the `addToHomeScreen` method to be called at an appropriate time.

---

## Authentication Flow

```mermaid
sequenceDiagram
    participant U as User
    participant TG as Telegram
    participant App as Purpose App
    participant SB as Supabase

    U->>TG: Open Mini App
    TG->>App: initData (user info)
    App->>App: TelegramProvider parses initData
    App->>SB: Check/create user session
    SB-->>App: Auth session
    App->>App: Render ProfileTab
```

---

## CSS Architecture

### Native Styles

| File | Purpose |
|------|---------|
| `telegram-globals.css` | TG CSS variables, loading spinner |
| `native-overrides.css` | Mobile-specific overrides |
| `social-card-layout.css` | Tab layout, bottom bar |
| `ProfileTab.tsx` (inline) | Profile-specific styles |

### CSS Variables Used

```css
/* Telegram SDK injected */
--tg-viewport-height
--tg-viewport-content-safe-area-inset-top
--tg-viewport-content-safe-area-inset-bottom
--tg-theme-bg-color
--tg-theme-text-color
```

---

## Database Schema (Phase 1)

Only 2 tables are actively used:

| Table | Purpose |
|-------|---------|
| `profiles` | User profile data |
| `connections` | Future Mates feature |

---

## Future Enhancements

- [ ] Add to Home Screen prompt
- [ ] Mates tab with connection features
- [ ] Back button handling for nested views
- [ ] Theme sync with Telegram settings
