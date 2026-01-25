# 03. Frontend Client Documentation

The frontend is a **Single Page Application (SPA)** built with React, designed to look and feel like a native Telegram Mini App.

## 📱 Routing & Navigation
Unlike traditional web apps using `react-router`, this app uses **Conditional Rendering** to maintain state and provide instant tab switching, which is critical for the Mini App experience.

**State Management**: `App.tsx` manages `viewMode` state:
- `'profile'`: Shows the User Profile tab.
- `'purpose'` (mapped to 'persona'): Shows the Personas / Chat tab.
- **Components**: `SocialCardLayout` handles the bottom navigation bar switching.

## 🧩 Key Components

### 1. `src/components/layout/SocialCardLayout.tsx`
The main wrapper providing the "app shell" and bottom navigation.

### 2. `src/components/tabs/PersonaTab.tsx`
The core feature tab.
- **List Mode**: Displays `PersonaGrid` with all available personas.
- **Chat Mode**: When a persona is selected, it renders the chat interface.

### 3. `src/hooks/useChat.ts`
The brain of the chat system.
- Manages `messages` state.
- Handles **SSE Streaming** consumption.
- Deals with `token` accumulation for the typewriter effect.
- **Key Function**: `streamChat` (connects to `/api/chat/stream`).

### 4. `src/services/api.ts`
The centralized API client.
- **Auth**: Automatically injects `Authorization: tma <initData>` headers using `@telegram-apps/sdk-react`.
- **Environment**: Automatically switches base URL based on `.env` (local vs Cloudflare tunnel).

## 🎨 Styling
- **TailwindCSS**: Used for utility-first styling.
- **Modules**: `persona-chat.css` contains specific animations (like the typewriter cursor).
- **Theme**: Dark mode by default, matching Telegram's dark aesthetic.

## 🚀 Running Locally
```bash
npm run dev
```
Runs Vite on `http://localhost:5173` (or port 3000+ if occupied).
