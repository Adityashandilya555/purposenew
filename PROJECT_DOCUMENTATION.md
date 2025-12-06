# Purpose App - Complete Project Documentation

> A social platform with AI-powered "Purpose Rooms" for focused conversations, user profiles, connections, and a personal wall.

---

## Table of Contents

1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Database Schema](#database-schema)
5. [Authentication System](#authentication-system)
6. [Gemini AI Integration](#gemini-ai-integration)
7. [Core Features](#core-features)
8. [Environment Setup](#environment-setup)
9. [Running the App](#running-the-app)

---

## Overview

Purpose is a social platform that combines:
- **AI-powered conversation rooms** - Users create "Purpose Rooms" with specific topics; Gemini AI generates a custom persona that strictly adheres to that topic
- **Personal walls** - Users can post content, polls, and engage with likes/comments
- **Connections** - LinkedIn-style network with 1st, 2nd, and 3rd degree connections
- **Profiles** - Customizable user profiles with cover photos, avatars, bios, and tags

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18 + TypeScript + Vite |
| Styling | Tailwind CSS + shadcn/ui components |
| Database | Supabase (PostgreSQL) |
| Authentication | Supabase Auth (email/password) |
| AI | Google Gemini API (`gemini-2.0-flash`) |
| Storage | Supabase Storage (avatars, post images) |

---

## Project Structure

```
purpose/
├── src/
│   ├── App.tsx                    # Main app component, routing, state
│   ├── main.tsx                   # Entry point
│   ├── index.css                  # Global styles
│   │
│   ├── components/
│   │   ├── auth/                  # Authentication components
│   │   │   ├── SignIn.tsx         # Login form with email verification
│   │   │   └── SignUp.tsx         # Registration with password strength
│   │   │
│   │   ├── rooms/                 # Purpose Room components
│   │   │   ├── ChatInterface.tsx  # AI chat UI with streaming responses
│   │   │   └── CreateRoomDialog.tsx # Room creation form
│   │   │
│   │   ├── wall/                  # Wall/Feed components
│   │   │   ├── WallPost.tsx       # Individual post with likes/comments/polls
│   │   │   ├── WallPostEditor.tsx # Create new posts with images/polls
│   │   │   ├── Feed.tsx           # User's wall feed
│   │   │   └── ConnectionsFeed.tsx # Feed from connections
│   │   │
│   │   ├── profile/               # Profile components
│   │   │   ├── ProfileHeader.tsx  # Cover, avatar, name, tags
│   │   │   ├── EditProfileDialog.tsx # Edit profile modal
│   │   │   ├── AboutMeDialog.tsx  # View full bio/resume
│   │   │   └── ConnectionSearchDialog.tsx # Find & manage connections
│   │   │
│   │   ├── notifications/         # Notification system
│   │   │   └── NotificationsDropdown.tsx # Connection request alerts
│   │   │
│   │   └── ui/                    # shadcn/ui components
│   │
│   ├── contexts/
│   │   └── AuthContext.tsx        # Auth state provider
│   │
│   ├── lib/
│   │   ├── supabase.ts           # Supabase client initialization
│   │   ├── gemini.ts             # Gemini AI functions
│   │   ├── roomStore.ts          # Room caching middleware
│   │   ├── connectionService.ts  # Connection CRUD operations
│   │   ├── constants.ts          # Color options, constants
│   │   ├── dateUtils.ts          # Date formatting utilities
│   │   └── imageUtils.ts         # Image upload/processing
│   │
│   └── hooks/
│       └── useWallPosts.ts       # Wall posts data fetching
│
├── database_schema.sql            # Complete database schema
├── package.json                   # Dependencies
└── vite.config.ts                # Vite configuration
```

---

## Database Schema

All tables use Row Level Security (RLS) for data protection.

### Tables Overview

| Table | Purpose |
|-------|---------|
| `profiles` | User profiles (linked to auth.users) |
| `purpose_rooms` | AI-powered conversation rooms |
| `wall_posts` | User posts with optional polls |
| `wall_likes` | Post likes |
| `wall_comments` | Post comments |
| `wall_poll_votes` | Poll voting records |
| `connections` | User connection requests/relationships |

### Key Relationships

```
auth.users (Supabase Auth)
    │
    ├── profiles (1:1) - Auto-created on signup via trigger
    │
    ├── purpose_rooms (1:many) - Rooms created by user
    │
    ├── wall_posts (1:many) - Posts created by user
    │   ├── wall_likes (1:many)
    │   ├── wall_comments (1:many)
    │   └── wall_poll_votes (1:many)
    │
    └── connections (many:many via requester_id/addressee_id)
```

### Helper Functions

| Function | Description |
|----------|-------------|
| `get_first_degree_connections(user_id)` | Direct connections |
| `get_second_degree_connections(user_id)` | Friends of friends with mutual count |
| `get_third_degree_connections(user_id)` | 3 degrees of separation |
| `get_connection_count(user_id)` | Total accepted connections |
| `get_connection_status(user1, user2)` | Status between two users |

### Storage Buckets

| Bucket | Contents |
|--------|----------|
| `avatars` | User profile pictures |
| `post-images` | Images attached to wall posts |

---

## Authentication System

**Location:** `src/contexts/AuthContext.tsx`, `src/components/auth/`

### Flow

1. **Sign Up** → Creates account → Sends verification email → Profile auto-created via DB trigger
2. **Email Verification** → User clicks link → Account activated
3. **Sign In** → Validates credentials → Checks email verified → Creates session
4. **Session** → Persisted in localStorage → Auto-restored on refresh
5. **Sign Out** → Confirmation dialog → Clears session

### Key Code

```typescript
// src/lib/supabase.ts - Client initialization
import { createClient } from '@supabase/supabase-js';
export const supabase = createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_ANON_KEY
);

// src/contexts/AuthContext.tsx - Auth state management
export function AuthProvider({ children }) {
    // Listens to supabase.auth.onAuthStateChange()
    // Provides: session, user, loading, signOut
}
```

---

## Gemini AI Integration

**Location:** `src/lib/gemini.ts`

### How Purpose Rooms Work

1. **Room Creation** (`CreateRoomDialog.tsx`)
   - User enters room name + description
   - `generateInferenceRules()` calls Gemini to create a custom system prompt
   - Room saved to `purpose_rooms` table with inference rules

2. **Chat Experience** (`ChatInterface.tsx`)
   - Opens room → loads `inference_rules` from database
   - User sends message → `streamChatMessage()` sends to Gemini with:
     - System instruction (inference rules)
     - Conversation history
   - Response streams back chunk-by-chunk for real-time display

### Gemini Prompt Generation

The meta-prompt used to generate room-specific AI personas:

```typescript
// src/lib/gemini.ts - generateInferenceRules()

const metaPrompt = `You are an expert system prompt generator...

Room Name: ${roomName}
Room Purpose/Description: ${roomDescription}

Create a system prompt (3-5 sentences) that strictly enforces this specific persona.
The generated prompt MUST include these instructions:
1. Adopt a distinct tone and personality matching the room's purpose
2. STRICTLY REFUSE unrelated questions - redirect to room's topic
3. Format output using Markdown (bold terms, lists)
4. Never break character
5. Suggest 1-2 areas where human insight would be valuable

Return ONLY the system prompt text.`;
```

### Chat Message Flow

```typescript
// src/lib/gemini.ts - streamChatMessage()

export async function streamChatMessage(
    message: string,
    inferenceRules: string,        // Room's AI persona
    conversationHistory: ChatMessage[],
    onChunk: (chunk: string) => void
) {
    const model = genAI.getGenerativeModel({
        model: 'gemini-2.0-flash',
        systemInstruction: inferenceRules  // Enforces room personality
    });
    
    const chat = model.startChat({ history: chatHistory });
    const result = await chat.sendMessageStream(message);
    
    for await (const chunk of result.stream) {
        onChunk(chunk.text());  // Real-time streaming
    }
}
```

### Room Store (Caching)

**Location:** `src/lib/roomStore.ts`

In-memory cache for room data to avoid repeated database queries:

```typescript
class RoomStore {
    private rooms: Map<string, RoomData> = new Map();
    
    setRoom(room: RoomData): void { ... }
    getRoom(roomId: string): RoomData | undefined { ... }
    getInferenceRules(roomId: string): string | undefined { ... }
}

export const roomStore = new RoomStore();
```

---

## Core Features

### 1. Purpose Rooms (AI Chat)

| Component | File | Function |
|-----------|------|----------|
| Room List | `App.tsx` | Displays sidebar with user's rooms |
| Create Room | `CreateRoomDialog.tsx` | Form with name, description, color picker |
| Chat UI | `ChatInterface.tsx` | Message display, input, streaming |

**Data Flow:**
```
User creates room → Gemini generates inference rules → Saved to DB
User opens room → Loads inference rules → User chats → Gemini responds
```

### 2. Wall Posts

| Component | File | Function |
|-----------|------|----------|
| Post Editor | `WallPostEditor.tsx` | Create posts with text, images, polls |
| Post Display | `WallPost.tsx` | Render posts with engagement |
| User Feed | `Feed.tsx` | User's own posts |
| Connections Feed | `ConnectionsFeed.tsx` | Posts from connections |

**Poll System:**
- Posts can include a poll question + options
- Votes stored in `wall_poll_votes` (one vote per user per poll)
- Real-time vote counts displayed

### 3. Connections

| Component | File | Function |
|-----------|------|----------|
| Search Dialog | `ConnectionSearchDialog.tsx` | Find users, view requests |
| Service | `connectionService.ts` | Send/accept/remove connections |
| Notifications | `NotificationsDropdown.tsx` | Pending request alerts |

**Connection States:** `pending` → `accepted` | `rejected`

**Network Degrees:**
- 1st degree: Direct connections
- 2nd degree: Friends of friends (shows mutual count)
- 3rd degree: 3 hops away

### 4. Profile

| Component | File | Function |
|-----------|------|----------|
| Header | `ProfileHeader.tsx` | Cover, avatar, name, tags, stats |
| Edit Dialog | `EditProfileDialog.tsx` | Update profile info |
| About Me | `AboutMeDialog.tsx` | View full bio/resume |

**Profile Fields:** full_name, username, avatar_url, cover_url, bio, location, title, company, education, resume_content, tags[]

---

## Environment Setup

### Required Environment Variables

Create `.env.local` in project root:

```env
# Supabase
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key

# Gemini AI
VITE_GEMINI_API_KEY=your-gemini-api-key
```

### Supabase Setup

1. Create project at [supabase.com](https://supabase.com)
2. Go to SQL Editor → Run `database_schema.sql`
3. Enable email authentication in Authentication settings
4. Create storage buckets: `avatars`, `post-images`

### Gemini API Setup

1. Get API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Add to `.env.local` as `VITE_GEMINI_API_KEY`

---

## Running the App

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

---

## Security Notes

- All tables use RLS - users can only modify their own data
- Supabase anon key is safe for client-side (limited permissions)
- Never expose service role key in frontend code
- Email verification required before sign-in
- API keys loaded from environment variables (not hardcoded)

---

*Last Updated: December 2025*
