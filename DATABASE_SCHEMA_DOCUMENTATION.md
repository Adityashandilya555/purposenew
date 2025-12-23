# Purpose App - Complete Database Schema Documentation

> **Generated**: December 19, 2025  
> **Database**: Supabase (PostgreSQL)  
> **Extensions**: pgvector (for embeddings)

---

## Table of Contents

1. [Overview](#overview)
2. [Entity Relationship Diagram](#entity-relationship-diagram)
3. [Core Tables](#core-tables)
4. [Thread System Tables](#thread-system-tables)
5. [Marketplace Tables](#marketplace-tables)
6. [Helper Functions](#helper-functions)
7. [Row Level Security Policies](#row-level-security-policies)
8. [Indexes](#indexes)

---

## Overview

The Purpose App database consists of **30+ tables** organized into three main domains:

| Domain | Tables | Purpose |
|--------|--------|---------|
| **Core** | `profiles`, `purpose_rooms`, `room_messages`, `connections`, `wall_*` | User profiles, AI rooms, wall posts, connections |
| **Threads** | `strings`, `thread_rooms`, `thread_*`, `contributor_points` | Shared insights, thread discussions, gamification |
| **Marketplace** | `marketplace_*`, `workflow_executions` | Product listings, purchases, seller profiles |

---

## Entity Relationship Diagram

```mermaid
erDiagram
    %% Core User System
    auth_users ||--|| profiles : "has"
    profiles ||--o{ connections : "requester_id"
    profiles ||--o{ connections : "addressee_id"
    profiles ||--o{ wall_posts : "user_id"
    profiles ||--o{ strings : "user_id"
    
    %% Purpose Rooms
    auth_users ||--o{ purpose_rooms : "created_by"
    purpose_rooms ||--o{ room_messages : "room_id"
    purpose_rooms ||--o{ strings : "room_id"
    purpose_rooms ||--o{ thread_rooms : "parent_room_id"
    
    %% Thread System
    thread_rooms ||--o{ strings : "thread_room_id"
    thread_rooms ||--|| thread_ai_summaries : "thread_room_id"
    thread_rooms ||--o{ thread_memberships : "thread_room_id"
    thread_rooms ||--o{ thread_comments : "thread_room_id"
    thread_rooms ||--o{ thread_polls : "thread_room_id"
    thread_rooms ||--o{ contributor_points : "thread_room_id"
    
    profiles ||--o{ thread_memberships : "user_id"
    profiles ||--o{ thread_comments : "user_id"
    profiles ||--o{ thread_polls : "created_by"
    profiles ||--o{ contributor_points : "user_id"
    
    thread_polls ||--o{ thread_poll_votes : "poll_id"
    thread_comments ||--o{ thread_comments : "parent_comment_id"
    
    %% Wall System
    wall_posts ||--o{ wall_likes : "post_id"
    wall_posts ||--o{ wall_comments : "post_id"
    wall_posts ||--o{ wall_poll_votes : "post_id"
    
    %% Marketplace
    auth_users ||--o{ marketplace_products : "seller_id"
    auth_users ||--|| marketplace_seller_profiles : "id"
    auth_users ||--o{ marketplace_orders : "user_id"
    auth_users ||--|| marketplace_user_credits : "user_id"
    
    marketplace_products ||--o{ marketplace_product_images : "product_id"
    marketplace_products ||--o{ marketplace_reviews : "product_id"
    marketplace_products ||--o{ marketplace_events : "product_id"
    marketplace_products ||--o{ marketplace_trials : "product_id"
    marketplace_products ||--o{ workflow_executions : "product_id"
    
    marketplace_orders ||--o{ marketplace_order_items : "order_id"
    marketplace_orders ||--o{ marketplace_credit_transactions : "order_id"
    
    %% Personas & Conversation
    personas ||--o{ purpose_rooms : "persona_id"
    purpose_rooms ||--o{ conversation_state : "room_id"
    profiles ||--o{ conversation_state : "user_id"
    
    %% Mentions
    profiles ||--o{ user_mentions : "mentioned_user_id"
    profiles ||--o{ user_mentions : "mentioned_by_user_id"
    thread_rooms ||--o{ user_mentions : "thread_room_id"

    %% Table Definitions
    profiles {
        uuid id PK
        text username UK
        text full_name
        text avatar_url
        text bio
        text title
        text company
        text location
        text[] tags
        jsonb resume_content
        timestamptz updated_at
    }
    
    purpose_rooms {
        uuid id PK
        text name
        text description
        text inference_rules
        text color
        uuid created_by FK
        boolean is_default
        boolean is_saved
        boolean is_public
        text persona_id
        boolean is_gatekeeper_room
        timestamptz created_at
    }
    
    connections {
        uuid id PK
        uuid requester_id FK
        uuid addressee_id FK
        text status
        timestamptz created_at
        timestamptz updated_at
    }
    
    strings {
        uuid id PK
        uuid user_id FK
        text title
        text content
        uuid room_id FK
        uuid thread_room_id FK
        vector embedding
        text[] hashtags
        text[] original_user_quotes
        text moment_type
        text who_relates
        text[] topic_tags
        text[] experience_tags
        timestamptz created_at
    }
    
    thread_rooms {
        uuid id PK
        uuid parent_room_id FK
        text title
        text description
        text summary
        text[] primary_hashtags
        integer string_count
        integer poll_count
        integer comment_count
        integer view_count
        integer cluster_id
        timestamptz created_at
        timestamptz updated_at
    }
    
    marketplace_products {
        uuid id PK
        uuid seller_id FK
        text name
        text description
        text category
        text pricing_type
        decimal price
        text[] tags
        text status
        boolean featured
        integer view_count
        integer purchase_count
        timestamptz created_at
    }
```

---

## Core Tables

### 1. `profiles`
> User profiles, automatically created when users sign up via auth trigger

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK, FK → auth.users | User ID |
| `username` | `text` | UNIQUE, min 3 chars | Unique username |
| `full_name` | `text` | | Display name |
| `avatar_url` | `text` | | Profile picture URL |
| `website` | `text` | | User website |
| `location` | `text` | | User location |
| `bio` | `text` | | User biography |
| `role` | `text` | | User role |
| `cover_url` | `text` | | Cover image URL |
| `title` | `text` | | Job title |
| `company` | `text` | | Company name |
| `education` | `text` | | Education info |
| `resume_content` | `jsonb` | DEFAULT '{}' | Resume data |
| `tags` | `text[]` | DEFAULT '{}' | Interest/trait tags |
| `updated_at` | `timestamptz` | | Last update time |

---

### 2. `purpose_rooms`
> AI-powered conversation rooms with customizable inference rules

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Room ID |
| `name` | `text` | NOT NULL, 3-100 chars | Room name |
| `description` | `text` | NOT NULL, min 10 chars | Room description |
| `inference_rules` | `text` | NOT NULL | AI system prompt |
| `color` | `text` | NOT NULL | Gradient color class |
| `created_by` | `uuid` | FK → auth.users | Creator (NULL for system rooms) |
| `is_default` | `boolean` | DEFAULT false | System default room flag |
| `is_saved` | `boolean` | DEFAULT false | Saved by user flag |
| `is_public` | `boolean` | DEFAULT false | Publicly visible flag |
| `persona_id` | `text` | | Linked persona identifier |
| `is_gatekeeper_room` | `boolean` | DEFAULT false | Gatekeeper room flag |
| `created_at` | `timestamptz` | DEFAULT NOW() | Creation time |

---

### 3. `room_messages`
> Chat message persistence (private per user)

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Message ID |
| `room_id` | `uuid` | FK → purpose_rooms | Room reference |
| `user_id` | `uuid` | FK → auth.users | Message owner |
| `role` | `text` | 'user' or 'assistant' | Message sender role |
| `content` | `text` | NOT NULL | Message content |
| `created_at` | `timestamptz` | DEFAULT NOW() | Creation time |

---

### 4. `connections`
> LinkedIn-style connection system with pending/accepted/rejected states

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Connection ID |
| `requester_id` | `uuid` | FK → profiles | Who sent the request |
| `addressee_id` | `uuid` | FK → profiles | Who received the request |
| `status` | `text` | 'pending', 'accepted', 'rejected' | Connection status |
| `created_at` | `timestamptz` | DEFAULT NOW() | Request time |
| `updated_at` | `timestamptz` | DEFAULT NOW() | Status update time |

---

### 5. `personas`
> Stores the 9 specialized AI personas for the gatekeeper system

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Internal ID |
| `persona_id` | `text` | UNIQUE, NOT NULL | Identifier (e.g., 'career_compass') |
| `name` | `text` | NOT NULL | Display name |
| `description` | `text` | NOT NULL | Short description |
| `icon` | `text` | | Emoji icon |
| `domain_keywords` | `text[]` | | Keywords for matching |
| `system_prompt` | `text` | | Custom prompt (future use) |
| `is_active` | `boolean` | DEFAULT true | Active status |
| `display_order` | `integer` | DEFAULT 0 | Sort order |

**Default Personas:**
- 🧭 Career Compass
- 📚 Academic Ally
- 💬 Relationship Realist
- 💪 Fitness Forge
- 💰 Money Mentor
- 🧠 Mental Clarity
- 🚀 Startup Spark
- 🎨 Creative Catalyst
- 💻 Tech Tutor

---

### 6. `conversation_state`
> Tracks conversation phase and turn count for each user-room pair

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | State ID |
| `room_id` | `uuid` | FK → purpose_rooms | Room reference |
| `user_id` | `uuid` | FK → profiles | User reference |
| `turn_count` | `integer` | DEFAULT 0 | Conversation turns |
| `current_phase` | `text` | DEFAULT 'opening' | Phase: opening, digging, mirror, handoff |
| `detected_topics` | `text[]` | | Detected conversation topics |
| `string_suggested` | `boolean` | DEFAULT false | String suggestion shown |
| `last_updated` | `timestamptz` | DEFAULT NOW() | Last update time |

---

## Wall System Tables

### 7. `wall_posts`
> User posts with optional poll support

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Post ID |
| `user_id` | `uuid` | FK → auth.users | Post author |
| `content` | `text` | NOT NULL, 1-3000 chars | Post content |
| `images` | `jsonb` | DEFAULT '[]' | Image URLs |
| `poll_question` | `text` | | Optional poll question |
| `poll_options` | `jsonb` | | Poll options array |
| `created_at` | `timestamptz` | DEFAULT NOW() | Creation time |

### 8. `wall_likes`
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Like ID |
| `post_id` | `uuid` | FK → wall_posts | Post reference |
| `user_id` | `uuid` | FK → auth.users | Who liked |
| `created_at` | `timestamptz` | | Like time |

### 9. `wall_comments`
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Comment ID |
| `post_id` | `uuid` | FK → wall_posts | Post reference |
| `user_id` | `uuid` | FK → auth.users | Commenter |
| `content` | `text` | NOT NULL, 1-1000 chars | Comment text |
| `created_at` | `timestamptz` | | Comment time |

### 10. `wall_poll_votes`
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Vote ID |
| `post_id` | `uuid` | FK → wall_posts | Poll post reference |
| `user_id` | `uuid` | FK → auth.users | Voter |
| `option_id` | `text` | NOT NULL | Selected option ID |
| `created_at` | `timestamptz` | | Vote time |

---

## Thread System Tables

### 11. `strings`
> Shared insights from Purpose Discovery chat conversations

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | String ID |
| `user_id` | `uuid` | FK → profiles | Creator |
| `title` | `text` | NOT NULL, 3-200 chars | String title |
| `content` | `text` | NOT NULL, min 10 chars | String content |
| `room_id` | `uuid` | FK → purpose_rooms | Source room |
| `thread_room_id` | `uuid` | FK → thread_rooms | Assigned thread |
| `embedding` | `vector(768)` | | Gemini text-embedding-004 |
| `hashtags` | `text[]` | DEFAULT '{}' | AI-extracted hashtags |
| `original_user_quotes` | `text[]` | | Verbatim user quotes |
| `moment_type` | `text` | | realization, confession, question, shift, tension |
| `who_relates` | `text` | | Target audience description |
| `topic_tags` | `text[]` | | Canonical topic tags |
| `experience_tags` | `text[]` | | Pattern-based tags |
| `created_at` | `timestamptz` | | Creation time |

---

### 12. `thread_rooms`
> Auto-generated thread rooms from clustered strings

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Thread ID |
| `parent_room_id` | `uuid` | FK → purpose_rooms | Parent room |
| `title` | `text` | NOT NULL, 3-100 chars | Thread title |
| `description` | `text` | | Thread description |
| `summary` | `text` | | AI-generated summary |
| `primary_hashtags` | `text[]` | DEFAULT '{}' | Dominant hashtags |
| `string_count` | `integer` | DEFAULT 0 | Number of strings |
| `poll_count` | `integer` | DEFAULT 0 | Number of polls |
| `comment_count` | `integer` | DEFAULT 0 | Number of comments |
| `view_count` | `integer` | DEFAULT 0 | View counter |
| `cluster_id` | `integer` | | Internal cluster ID |
| `created_at` | `timestamptz` | | Creation time |
| `updated_at` | `timestamptz` | | Last update time |

---

### 13. `thread_ai_summaries`
> Cached AI-generated summaries for threads - stable conclusions that only update on refinement

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Summary ID |
| `thread_room_id` | `uuid` | UNIQUE, FK → thread_rooms | Thread reference |
| `overall_theme` | `text` | NOT NULL | Main theme summary |
| `key_insights` | `jsonb` | DEFAULT '[]' | Array of insight strings |
| `discussion_prompts` | `jsonb` | DEFAULT '[]' | Array of prompt strings |
| `engagement_level` | `text` | 'hot', 'thinking', 'insightful' | Activity level |
| `version` | `integer` | DEFAULT 1 | Refinement version |
| `last_refined_at` | `timestamptz` | | Last refinement time |
| `refinement_contributors` | `jsonb` | DEFAULT '[]' | Users who refined |
| `source_string_count` | `integer` | DEFAULT 0 | Strings used to generate |

---

### 14. `thread_memberships`
> Tracks user engagement with threads for contribution gating

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Membership ID |
| `thread_room_id` | `uuid` | FK → thread_rooms | Thread reference |
| `user_id` | `uuid` | FK → profiles | User reference |
| `viewed_at` | `timestamptz` | DEFAULT NOW() | First view time |
| `engaged_at` | `timestamptz` | | Engagement time (button click) |
| `engagement_type` | `text` | 'acknowledged', 'time_based', 'captain_interaction' | How user engaged |
| `member_type` | `text` | DEFAULT 'contributor' | 'member' (string contributor) or 'contributor' |

---

### 15. `thread_comments`
> Comments in thread room discussions

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Comment ID |
| `thread_room_id` | `uuid` | FK → thread_rooms | Thread reference |
| `user_id` | `uuid` | FK → profiles | Commenter |
| `content` | `text` | NOT NULL, 1-2000 chars | Comment text |
| `insight_prompt_index` | `integer` | | Related insight prompt index |
| `parent_comment_id` | `uuid` | FK → thread_comments | Parent for replies |
| `created_at` | `timestamptz` | | Creation time |

---

### 16. `thread_polls`
> Polls within thread rooms for community voting

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Poll ID |
| `thread_room_id` | `uuid` | FK → thread_rooms | Thread reference |
| `created_by` | `uuid` | FK → profiles | Poll creator |
| `question` | `text` | NOT NULL, 5-500 chars | Poll question |
| `options` | `jsonb` | DEFAULT '[]' | Array of {id, text} |
| `expires_at` | `timestamptz` | | Expiration time |
| `created_at` | `timestamptz` | | Creation time |

### 17. `thread_poll_votes`
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Vote ID |
| `poll_id` | `uuid` | FK → thread_polls | Poll reference |
| `user_id` | `uuid` | FK → profiles | Voter |
| `option_id` | `text` | NOT NULL | Selected option |
| `created_at` | `timestamptz` | | Vote time |

---

### 18. `contributor_points`
> Tracks points awarded to users for valuable thread contributions

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Points entry ID |
| `user_id` | `uuid` | FK → profiles | User receiving points |
| `thread_room_id` | `uuid` | FK → thread_rooms | Thread reference |
| `points` | `numeric` | NOT NULL, DEFAULT 0 | Points awarded |
| `contribution_type` | `text` | CHECK constraint | Type of contribution |
| `contribution_details` | `text` | | Description |
| `comment_id` | `uuid` | FK → thread_comments | Related comment |
| `awarded_at` | `timestamptz` | | Award time |

**Contribution Types & Points:**
| Type | Points | Description |
|------|--------|-------------|
| `insight_refinement` | 10 | Comment that refined AI take |
| `valuable_comment` | 5 | High-quality discussion |
| `poll_creation` | 3 | Created a poll |
| `new_insight_added` | 15 | String added new insight |
| `first_responder` | 7 | First to respond |
| `discussion` | 0.5 | Regular comment |
| `insight_response` | 0.75 | Responding to insight prompt |
| `ai_take_changed` | 0.8 | Caused AI summary refinement |
| `deletion_penalty` | -25% | Negative points for deletions |

> **Note:** Legacy members (string contributors) receive **1.5x points multiplier**

---

### 19. `user_mentions`
> Tracks @mentions in thread comments and custom room posts

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Mention ID |
| `source_type` | `text` | 'thread_comment', 'custom_room_post' | Source type |
| `source_id` | `uuid` | NOT NULL | Comment/post ID |
| `thread_room_id` | `uuid` | FK → thread_rooms | Thread reference |
| `mentioned_user_id` | `uuid` | FK → profiles | Who was mentioned |
| `mentioned_by_user_id` | `uuid` | FK → profiles | Who mentioned |
| `created_at` | `timestamptz` | | Mention time |

---

## Marketplace Tables

### 20. `marketplace_products`
> Product listings for the marketplace

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK | Product ID |
| `seller_id` | `uuid` | FK → auth.users | Seller |
| `name` | `text` | NOT NULL, 3-100 chars | Product name |
| `description` | `text` | NOT NULL, min 20 chars | Full description |
| `short_description` | `text` | max 200 chars | Short description |
| `category` | `text` | CHECK constraint | Product category |
| `tags` | `text[]` | DEFAULT '{}' | Product tags |
| `pricing_type` | `text` | CHECK constraint | free, one_time, subscription, pay_per_use, affiliate |
| `price` | `decimal(10,2)` | DEFAULT 0 | Product price |
| `price_per_execution` | `decimal(10,2)` | | Per-use price |
| `currency` | `text` | DEFAULT 'INR' | Currency code |
| `affiliate_url` | `text` | | Affiliate link |
| `workflow_json` | `jsonb` | | n8n workflow data |
| `status` | `text` | DEFAULT 'pending' | pending, approved, rejected, archived |
| `featured` | `boolean` | DEFAULT false | Featured flag |
| `view_count` | `integer` | DEFAULT 0 | Views |
| `purchase_count` | `integer` | DEFAULT 0 | Purchases |

**Product Categories:**
- `n8n_workflow`, `automation_tool`, `ai_agent`, `template`
- `prompt_library`, `code_boilerplate`, `course`, `ebook`
- `guide`, `saas_tool`, `physical_product`, `external_course`
- `consultation`, `done_for_you`, `mentorship`, `other`

---

### 21. `marketplace_seller_profiles`
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | `uuid` | PK, FK → auth.users | Seller ID |
| `business_name` | `text` | | Business name |
| `business_description` | `text` | | Description |
| `website_url` | `text` | | Website |
| `support_email` | `text` | | Support email |
| `is_verified` | `boolean` | DEFAULT false | Verification status |
| `stripe_account_id` | `text` | | Stripe Connect ID |
| `payout_enabled` | `boolean` | DEFAULT false | Can receive payouts |
| `total_sales` | `integer` | DEFAULT 0 | Total sales count |
| `total_revenue` | `decimal(12,2)` | DEFAULT 0 | Total revenue |
| `seller_rating` | `decimal(2,1)` | DEFAULT 0 | Average rating |

---

### 22-30. Other Marketplace Tables

| Table | Purpose |
|-------|---------|
| `marketplace_product_images` | Product image gallery |
| `marketplace_reviews` | Product reviews & ratings |
| `marketplace_trials` | Free trial tracking |
| `marketplace_events` | Analytics & attribution |
| `marketplace_user_library` | User purchased products |
| `marketplace_cart` | Shopping cart |
| `marketplace_orders` | Order records |
| `marketplace_order_items` | Order line items |
| `marketplace_user_credits` | User credit balance |
| `marketplace_credit_transactions` | Credit history |
| `workflow_executions` | Workflow run history |

---

## Helper Functions

### Connection Functions
```sql
-- Get 1st degree connections
get_first_degree_connections(user_uuid UUID)

-- Get 2nd degree connections (friends of friends)
get_second_degree_connections(user_uuid UUID)

-- Get 3rd degree connections  
get_third_degree_connections(user_uuid UUID)

-- Get connection count
get_connection_count(user_uuid UUID) → INTEGER

-- Get connection status between two users
get_connection_status(user1_uuid UUID, user2_uuid UUID)
```

### Room Functions
```sql
-- Clear messages from default room
clear_default_room_messages(user_uuid UUID)

-- Delete unsaved rooms
cleanup_unsaved_rooms(user_uuid UUID)

-- Combined cleanup (call on logout)
user_logout_cleanup(user_uuid UUID)

-- Save a purpose room
save_purpose_room(room_uuid UUID, user_uuid UUID) → BOOLEAN
```

### Thread Functions
```sql
-- Find similar strings by embedding
match_strings(query_string_id UUID, match_threshold FLOAT, match_count INT)

-- Find strings by hashtag
find_strings_by_hashtag(target_hashtag TEXT, room_id UUID, result_limit INT)

-- Check if user is engaged in thread
is_user_engaged(p_user_id UUID, p_thread_room_id UUID) → BOOLEAN

-- Rate limiting
check_poll_rate_limit(p_user_id UUID, p_thread_room_id UUID) → BOOLEAN
check_comment_rate_limit(p_user_id UUID) → BOOLEAN
```

### Points Functions
```sql
-- Get top contributors for a thread
get_top_contributors(p_thread_room_id UUID, p_limit INT)

-- Award points to a user
award_contributor_points(p_user_id, p_thread_room_id, p_contribution_type, p_points, p_details, p_comment_id)

-- Deduct points with 25% penalty
deduct_contributor_points_with_penalty(p_user_id, p_thread_room_id, p_original_contribution_type, p_original_points, p_comment_id)

-- Get user's total points
get_user_total_points(p_user_id UUID)
```

### Mention Functions
```sql
-- Get mentions for user profile feed
get_user_mentions(p_user_id UUID, p_limit INT)

-- Get thread members for @ autocomplete
get_thread_members(p_thread_room_id UUID)
```

---

## Row Level Security Policies

### Profiles
- ✅ Everyone can **view** all profiles
- ✅ Users can **insert** their own profile
- ✅ Users can **update** their own profile

### Purpose Rooms
- ✅ Users can **view** their own rooms OR public rooms
- ✅ Authenticated users can **create** rooms
- ✅ Users can **update** their own rooms
- ✅ Users can **delete** their own non-default rooms

### Room Messages
- ✅ Users can only **view** their own messages
- ✅ Users can **insert** their own messages
- ✅ Users can **delete** their own messages

### Connections
- ✅ Anyone can **view** accepted connections
- ✅ Users can **view** their own connections
- ✅ Users can **send** connection requests
- ✅ Addressee can **update** connection status
- ✅ Either party can **delete** connection

### Strings
- ✅ Everyone can **view** all strings (public feed)
- ✅ Users can **create** their own strings
- ✅ Users can **delete** their own strings

### Thread Comments/Polls
- ✅ Everyone can **view** comments and polls
- ✅ **Engaged users** can create comments/vote
- ✅ Users can **delete** their own content

---

## Indexes

### Performance Indexes
```sql
-- Profiles
idx_profiles_username

-- Purpose Rooms
idx_single_default_room (is_default WHERE true)

-- Room Messages  
idx_room_messages_room_id
idx_room_messages_user_id
idx_room_messages_created_at
idx_room_messages_room_user

-- Connections
idx_connections_requester
idx_connections_addressee
idx_connections_status

-- Strings
idx_strings_user_id
idx_strings_created_at
idx_strings_room_id
idx_strings_embedding (HNSW for vector search)
idx_strings_hashtags (GIN)
idx_strings_thread_room
idx_strings_moment_type

-- Thread Rooms
idx_thread_rooms_parent
idx_thread_rooms_created

-- Thread Memberships
idx_thread_memberships_thread
idx_thread_memberships_user
idx_thread_memberships_engaged
idx_thread_memberships_member_type

-- Contributor Points
idx_contributor_points_user
idx_contributor_points_thread
idx_contributor_points_score

-- Marketplace
idx_products_category
idx_products_status
idx_products_seller
idx_products_tags (GIN)
idx_products_keywords (GIN)
idx_products_featured
idx_events_product
idx_events_user
idx_events_room
```

---

## Storage Buckets

| Bucket | Public | Purpose |
|--------|--------|---------|
| `avatars` | ✅ | User profile pictures |
| `post-images` | ✅ | Wall post images |

---

## Realtime Subscriptions

The following tables are added to `supabase_realtime` publication:

- `strings`
- `thread_rooms`
- `thread_polls`
- `thread_poll_votes`
- `thread_comments`
- `contributor_points`
- `thread_ai_summaries`
- `user_mentions`

---

*This documentation was auto-generated from the SQL migration files in the Purpose App repository.*
