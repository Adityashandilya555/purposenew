# Contributing to Purpose

We are glad and thankful that you want to contribute to Purpose!

> **Important**: Please read these guidelines carefully. It will help save precious time for everyone involved.

---

## Table of Contents

1. [Introduction](#introduction)
2. [Getting Started](#getting-started)
3. [Project Architecture](#project-architecture)
4. [How to Commit Your Changes](#how-to-commit-your-changes)
5. [Coding Style Conventions](#coding-style-conventions)
6. [Module Guide](#module-guide)

---

## Introduction

Purpose is a social platform that uses AI-powered persona conversations to connect users with similar experiences. The application features:

- **Event Mode**: 3-persona AI chat sessions with similarity-based user matching
- **Social Features**: Threads, Strings (shared insights), Wall posts, and Connections
- **Anonymous Matching**: Users are grouped into custom rooms based on conversation similarity

### Communication

- For questions or discussions, open a GitHub Issue
- For feature proposals, create a detailed Issue first before implementing

---

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- Supabase account (for database)
- Google Gemini API key (for AI features)

### Setup

```bash
# Clone the repository
git clone <repository-url>
cd purpose

# Install dependencies
npm install

# Create environment file
cp .env.example .env.local
# Add your VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_GEMINI_API_KEY

# Start development server
npm run dev
```

### Running Tests

```bash
npm run test        # Run tests once
npm run test:watch  # Watch mode
```

### Building for Production

```bash
npm run build
```

---

## Project Architecture

### User Flow

```
Authentication
├── Landing Page
├── Has Account?
│   ├── No → Sign Up → Email Verification → Profile Auto-Created
│   └── Yes → Sign In
└── Dashboard
    ├── Profile Tab
    │   └── Threads / Wall / Connections
    ├── Feed Tab
    │   └── Browse Threads & Strings → Thread View → Engage/Comment/Poll
    └── Purpose Tab (Event Mode)
        └── Active Event?
            ├── Yes → 3-Persona Chat → Session Complete → Similarity Matching
            │         → Custom Room Assigned → Join Room → Thread Discussion
            └── No → No Event Screen
```

### Directory Structure

```
src/
├── components/          # React components
│   ├── admin/          # Admin portal (event management)
│   ├── auth/           # Authentication (SignIn, SignUp)
│   ├── events/         # Event chat interface
│   ├── feed/           # Strings and mentions feeds

│   ├── notifications/  # Notification system
│   ├── profile/        # User profile components
│   ├── strings/        # String creation
│   ├── threads/        # Thread views and comments
│   ├── ui/             # Reusable UI components (shadcn)
│   └── wall/           # Wall posts and connections
├── contexts/           # React contexts
├── hooks/              # Custom React hooks
├── lib/                # Services and utilities
└── types/              # TypeScript types
```

For detailed architecture, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## How to Commit Your Changes

### 1. Branch Naming Guidelines

Create a new branch for your patch using a self-descriptive name:

```bash
git pull origin main

# If there's an issue your patch addresses
git checkout -b issues/48-fix-thread-loading

# If there's no issue (we suggest creating one anyway)
git checkout -b feature/add-poll-reactions
```

### 2. Commit Message Style

Use the following format:

```
[module/component] Short description #<issue-number>

Detailed description of the change.

Fixes #<issue-number>
```

**Example:**

```
[threads] Fixed comment loading race condition #42

The ThreadViewPage was fetching comments before the thread
data was available, causing undefined errors. Added proper
loading state checks before initiating comment fetch.

Fixes #42
```

**Guidelines:**
- Keep the first line under 72 characters
- Use present tense ("Add feature" not "Added feature")
- Reference issue numbers when applicable
- Explain *why* not just *what* in the description

### 3. Pull Request Guidelines

1. From your forked repository, select your branch and click "New Pull Request"
2. Write a concise description and reference any related issues
3. Ensure all CI checks pass (TypeScript, build, tests)
4. Address review comments in new commits (don't amend)
5. One PR per feature/fix

### 4. Avoiding Unnecessary Changes

- Change the least amount of code needed
- Avoid unrelated white-space changes
- Configure your editor to:
  - Add a blank line at end of file
  - Clear empty lines containing only spaces
  - Show whitespace characters

---

## Coding Style Conventions

### TypeScript Conventions

- Use TypeScript strict mode
- Prefer `interface` over `type` for object shapes
- Use explicit return types for exported functions
- Use meaningful variable names

```typescript
// ✅ Good
interface ThreadComment {
  id: string;
  content: string;
  authorId: string;
}

export async function fetchThreadComments(threadId: string): Promise<ThreadComment[]> {
  // ...
}

// ❌ Bad
type TC = { id: string; c: string; a: string; }
export async function fetch(id: string) { /* ... */ }
```

### React Conventions

- Use functional components with hooks
- Use `lazy()` for heavy route components
- Prefer named exports for components
- Keep components focused (single responsibility)

```typescript
// ✅ Good - Named export, clear props
export function ThreadCard({ thread, onSelect }: ThreadCardProps) {
  return (/* ... */);
}

// ❌ Bad - Default export, unclear props
export default function Card(props: any) {
  return (/* ... */);
}
```

### CSS Conventions

- Use Tailwind CSS utility classes
- Use CSS variables for theme colors
- Avoid inline style objects when Tailwind works

### Logging

- Use `logger.debug()` for development-only logs
- Use `logger.error()` for errors that should always show
- Never use `console.log()` in production code

```typescript
import { logger } from '../lib/logger';

// ✅ Good - Only shows in development
logger.debug('Fetching thread:', threadId);

// ❌ Bad - Shows in production
console.log('Fetching thread:', threadId);
```

---

## Module Guide

This section explains each module and how to contribute to it.

### Authentication (`src/components/auth/`)

**Files:** `SignIn.tsx`, `SignUp.tsx`  
**Context:** `AuthContext.tsx`

**How it works:**
- Uses Supabase Auth for email/password authentication
- Profile is auto-created on signup via database trigger

**When contributing:**
- Don't store sensitive data in local storage
- Always use AuthContext for user state

---

### Event System (`src/components/events/`, `src/lib/eventService.ts`)

**Key Components:**
- `EventChatInterface.tsx` - 3-persona conversation UI
- `EventEditorPage.tsx` - Admin event creation

**Key Services:**
- `eventService.ts` - Event CRUD, persona management
- `eventAIService.ts` - Gemini AI integration for persona responses
- `eventGroupingService.ts` - Similarity matching algorithm

**How Event Flow Works:**
1. Admin creates event with questionnaire + 3 personas
2. User enters Purpose Tab → sees active event
3. Persona 1 asks questions, extracts parameters
4. Handoff to Persona 2, then Persona 3
5. Session completion triggers similarity matching
6. User assigned to custom room with similar users
7. User clicks "Join Room" → navigates to thread

**When contributing:**
- Test with real Gemini API key
- Ensure personas have distinct personalities
- Don't modify matching algorithm without understanding `eventGroupingService.ts`

---

### Threads (`src/components/threads/`)

**Key Components:**
- `ThreadViewPage.tsx` - Main thread view with comments/polls
- `ThreadRoomsList.tsx` - List of available threads
- `ThreadComments.tsx` - Comment system
- `ThreadPoll.tsx` - Poll voting

**Key Services:**
- `threadService.ts` - Thread CRUD, comments, memberships
- `threadAIService.ts` - AI summary generation
- `threadPollService.ts` - Poll management

**When contributing:**
- Comments support @mentions via `mentionsService.ts`
- Anonymous names are deterministic per user via `getAnonymousName()`

---

### Strings (`src/components/feed/`, `src/lib/stringsService.ts`)

**What are Strings?**
Strings are shared insights/moments extracted from conversations.

**Key Components:**
- `StringsFeed.tsx` - Browse all strings
- `StringCard.tsx` - Individual string display
- `StringCreationModal.tsx` - Create string with tags

**How Threading Works:**
1. User creates string with content
2. AI extracts hashtags + generates embedding
3. System looks for similar strings (tag overlap OR embedding similarity)
4. If match found → both strings grouped into thread
5. Users connected as thread members

**When contributing:**
- Strings are anonymous (use `getAnonymousName()`)
- Don't expose real user identities in strings

---

### Profile & Social (`src/components/profile/`, `src/components/wall/`)

**Key Components:**
- `ProfileHeader.tsx` - User profile display
- `EditProfileDialog.tsx` - Profile editing
- `Feed.tsx` - Wall posts
- `ConnectionsFeed.tsx` - User connections

**Key Services:**
- `connectionService.ts` - Follow/connect logic

---

### Admin Portal (`src/components/admin/`)

**Components:**
- `EventsListPage.tsx` - View/manage all events
- `EventEditorPage.tsx` - Create/edit events with questionnaires

**Access:** Currently not role-gated (add RLS for production)

---

## Thank You

Thank you for your interest in contributing to Purpose! Every contribution helps build a platform that connects people through shared experiences.
