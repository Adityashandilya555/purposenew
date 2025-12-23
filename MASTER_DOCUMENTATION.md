# Purpose Platform - Master Documentation

> A social platform combining AI-powered conversation rooms, threads, marketplace, and social networking.

---

## Table of Contents

1. [Architecture](#1-architecture)
2. [User Flow](#2-user-flow)
3. [Database Schema](#3-database-schema)
4. [Incomplete Features](#4-incomplete-features)

---

## 1. Architecture

### Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18 + TypeScript + Vite |
| Styling | Tailwind CSS + shadcn/ui |
| Database | Supabase (PostgreSQL) |
| Authentication | Supabase Auth (email/password) |
| AI | Google Gemini API (`gemini-2.0-flash`) |
| Embeddings | Gemini `text-embedding-004` (768d vectors) |
| Storage | Supabase Storage (avatars, images) |

### Project Structure

```
purpose/
├── src/
│   ├── App.tsx                  # Main app, routing, state management
│   ├── main.tsx                 # Entry point
│   │
│   ├── components/
│   │   ├── auth/                # SignIn, SignUp
│   │   ├── feed/                # StringsFeed, StringCard
│   │   ├── marketplace/         # MarketplacePage, ProductCard, ProductRecommendations
│   │   ├── notifications/       # NotificationsDropdown
│   │   ├── profile/             # ProfileHeader, EditProfileDialog, ConnectionSearchDialog
│   │   ├── rooms/               # ChatInterface, CreateRoomDialog
│   │   ├── threads/             # ThreadRoomsList, ThreadViewPage, ThreadComments, ThreadPoll
│   │   ├── wall/                # WallPost, WallPostEditor, Feed, ConnectionsFeed
│   │   └── ui/                  # shadcn/ui components (48 files)
│   │
│   ├── lib/
│   │   ├── supabase.ts          # Supabase client
│   │   ├── gemini.ts            # AI chat & prompt generation
│   │   ├── purposeDiscoveryAI.ts # Purpose discovery AI logic
│   │   ├── marketplaceAI.ts     # AI product recommendations
│   │   ├── embeddingService.ts  # Text embeddings & hashtag extraction
│   │   ├── threadService.ts     # Thread CRUD operations
│   │   ├── stringsService.ts    # Strings feed operations
│   │   ├── connectionService.ts # Social connections
│   │   ├── purposeRoomService.ts # Purpose room management
│   │   ├── marketplaceService.ts # Marketplace products
│   │   └── threadColors.ts      # Hashtag-based color system
│   │
│   └── contexts/
│       └── AuthContext.tsx      # Auth state provider
│
├── supabase/
│   ├── marketplace_schema.sql   # Marketplace tables
│   └── functions/               # Edge functions
│
└── *.sql                        # Database migration files
```

### System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Frontend (React + Vite)"]
        UI[UI Components]
        Auth[Auth Context]
        Services[Service Layer]
    end

    subgraph AI["AI Services"]
        Gemini[Gemini API]
        Embed[Embeddings API]
    end

    subgraph Backend["Supabase"]
        DB[(PostgreSQL)]
        Storage[File Storage]
        RLS[Row Level Security]
        RT[Realtime]
    end

    UI --> Auth
    UI --> Services
    Services --> Gemini
    Services --> Embed
    Services --> DB
    Services --> Storage
    DB --> RLS
    DB --> RT
```

---

## 2. User Flow

### Authentication Flow

```mermaid
flowchart LR
    A[Landing Page] --> B{Has Account?}
    B -->|No| C[Sign Up]
    B -->|Yes| D[Sign In]
    C --> E[Email Verification]
    E --> F[Profile Auto-Created]
    F --> G[Dashboard]
    D --> G
```

### Main User Journey

```mermaid
flowchart TB
    subgraph Entry["1. Entry"]
        Login[Login/Signup]
        Profile[Complete Profile]
    end

    subgraph Discovery["2. Purpose Discovery"]
        Chat[Chat with Captain Purpose]
        Share[Share String to Feed]
        Create[Create Purpose Room]
    end

    subgraph Threads["3. Thread Engagement"]
        Browse[Browse Threads]
        Engage[Click 'Start Thinking']
        Participate[Vote/Comment/Create Polls]
        CustomRoom[Join Custom Rooms]
    end

    subgraph Social["4. Social Features"]
        Wall[Personal Wall Posts]
        Connect[Find Connections]
        Network[Build Network]
    end

    subgraph Market["5. Marketplace"]
        Recommend[AI Recommendations in Chat]
        BrowseProducts[Browse Products]
        Purchase[Purchase/Affiliate]
    end

    Login --> Profile --> Chat
    Chat --> Share --> Browse
    Chat --> Create
    Browse --> Engage --> Participate
    Participate --> CustomRoom
    Chat --> Wall --> Connect --> Network
    Chat --> Recommend --> BrowseProducts --> Purchase
```

### Feature Details

| Feature | Entry Point | Description |
|---------|-------------|-------------|
| **Purpose Discovery** | Default room | AI-guided self-discovery via "Captain Purpose" persona |
| **Strings Feed** | Strings tab | Shared insights from users, auto-clustered into threads |
| **Thread Rooms** | Threads list | AI-generated discussion rooms from semantically similar strings |
| **Custom Rooms** | Within threads | User-created sub-communities within threads |
| **Wall Posts** | Profile wall | Text posts with optional polls, likes, comments |
| **Connections** | Profile | LinkedIn-style 1st/2nd/3rd degree networking |
| **Marketplace** | Chat + Browse | AI-recommended products based on conversation context |

---

## 3. Database Schema

### Core Tables

| Table | Purpose |
|-------|---------|
| `profiles` | User profiles (auto-created on signup) |
| `purpose_rooms` | AI conversation rooms with inference rules |
| `room_messages` | Chat message history for rooms |
| `wall_posts` | User wall posts with optional polls |
| `wall_likes` | Post likes |
| `wall_comments` | Post comments |
| `wall_poll_votes` | Poll voting records |
| `connections` | User connection requests/relationships |

### Strings & Threads Tables

| Table | Purpose |
|-------|---------|
| `strings` | Shared insights with embeddings & hashtags |
| `thread_rooms` | Auto-generated threads from clustered strings |
| `thread_memberships` | User engagement tracking for threads |
| `thread_polls` | Polls within thread rooms |
| `thread_poll_votes` | Thread poll votes |
| `thread_comments` | Thread discussion comments |
| `purpose_rooms` (custom) | Custom rooms within threads |

### Marketplace Tables

| Table | Purpose |
|-------|---------|
| `marketplace_products` | Product listings |
| `marketplace_product_images` | Product image gallery |
| `marketplace_reviews` | Product reviews |
| `marketplace_events` | Click/impression tracking |
| `marketplace_user_library` | Purchased/saved products |
| `marketplace_seller_profiles` | Seller business info |
| `marketplace_cart` | Shopping cart |
| `marketplace_orders` | Order history |

### Entity Relationship Diagram

```mermaid
erDiagram
    PROFILES ||--o{ PURPOSE_ROOMS : creates
    PROFILES ||--o{ WALL_POSTS : posts
    PROFILES ||--o{ CONNECTIONS : has
    PROFILES ||--o{ STRINGS : shares

    PURPOSE_ROOMS ||--o{ ROOM_MESSAGES : contains
    PURPOSE_ROOMS ||--o{ THREAD_ROOMS : has_threads

    STRINGS ||--o| THREAD_ROOMS : belongs_to
    STRINGS }o--|| PURPOSE_ROOMS : from_room

    THREAD_ROOMS ||--o{ THREAD_MEMBERSHIPS : has_members
    THREAD_ROOMS ||--o{ THREAD_POLLS : has_polls
    THREAD_ROOMS ||--o{ THREAD_COMMENTS : has_comments
    THREAD_ROOMS ||--o{ PURPOSE_ROOMS : has_custom_rooms

    THREAD_POLLS ||--o{ THREAD_POLL_VOTES : receives

    WALL_POSTS ||--o{ WALL_LIKES : receives
    WALL_POSTS ||--o{ WALL_COMMENTS : has
    WALL_POSTS ||--o{ WALL_POLL_VOTES : tracks
```

### Key Database Functions

| Function | Description |
|----------|-------------|
| `get_first_degree_connections(user_id)` | Get direct connections |
| `get_second_degree_connections(user_id)` | Friends of friends with mutual count |
| `get_third_degree_connections(user_id)` | 3 degrees of separation |
| `match_strings(query_id, threshold, count)` | Find semantically similar strings |
| `find_strings_by_hashtag(hashtag, room_id)` | Find strings by topic hashtag |
| `is_user_engaged(user_id, thread_id)` | Check if user has engaged with thread |
| `check_poll_rate_limit(user_id, thread_id)` | Rate limit poll creation |

---

## 4. Incomplete Features

### 🔴 Not Implemented

| Feature | Status | Notes |
|---------|--------|-------|
| **Marketplace Payments** | Not implemented | Stripe/payment integration needed |
| **Marketplace Orders** | Not implemented | Order processing flow missing |
| **Marketplace Cart** | Not implemented | Cart table exists but no UI |
| **n8n Workflow Execution** | Not implemented | Tables exist for workflows but no execution |
| **Push Notifications** | Not implemented | No mobile push support |
| **Email Notifications** | Not implemented | No email triggers for activity |

### 🟡 Partially Implemented

| Feature | Status | What's Missing |
|---------|--------|----------------|
| **Marketplace Browse** | Basic | No filtering, pagination limited |
| **Marketplace AI Recommendations** | Basic | Shows recommendations but no conversion tracking |
| **Thread Clustering** | Manual | Python script exists but not automated |
| **Custom Room Discovery** | Limited | Rooms created but discovery/search limited |
| **User Credentials for Workflows** | Not active | Schema exists but no UI to manage |

### 🟢 Fully Implemented

| Feature | Status |
|---------|--------|
| Authentication (signup, signin, email verification) | ✅ |
| User Profiles (edit, cover, avatar, bio) | ✅ |
| Purpose Rooms (create, chat, AI personas) | ✅ |
| Purpose Discovery (Captain Purpose AI) | ✅ |
| Strings Feed (create, view, real-time) | ✅ |
| Thread Rooms (view, join, polls, comments) | ✅ |
| Wall Posts (create, like, comment, polls) | ✅ |
| Connections (request, accept, reject, degrees) | ✅ |
| Hashtag-based Thread Colors | ✅ |
| Chat Message Persistence | ✅ |

### Future Enhancements

1. **Automated Thread Clustering** - Run embedding clustering on schedule/trigger
2. **Full Marketplace Flow** - Complete purchase, cart, checkout
3. **Agent System** - Display top agents in threads, agent marketplace
4. **Mobile App** - React Native version
5. **Analytics Dashboard** - Track engagement, thread growth, marketplace conversions

---

## Quick Reference

### Environment Variables

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_GEMINI_API_KEY=your-gemini-api-key
```

### Run Commands

```bash
npm install          # Install dependencies
npm run dev          # Start dev server
npm run build        # Production build
```

### SQL Migrations (Run in Supabase SQL Editor)

1. `database_schema.sql` - Core tables
2. `purpose_room_v2_migration.sql` - Room enhancements
3. `strings_migration.sql` - Strings table
4. `thread_system_migration.sql` - Thread system + pgvector
5. `thread_view_migration.sql` - Polls, comments, memberships
6. `update_captain_purpose_prompt.sql` - AI prompt config
7. `supabase/marketplace_schema.sql` - Marketplace tables

---

*Last Updated: December 2025*
