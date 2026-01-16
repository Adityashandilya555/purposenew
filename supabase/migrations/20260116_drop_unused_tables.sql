-- Migration: Drop Unused Tables
-- Date: 2026-01-16
-- Purpose: Remove tables for deleted features (Events, Threads, Strings, Wall, Mentions)
-- KEEP: profiles, connections

-- =============================================================================
-- WARNING: This migration is DESTRUCTIVE. All data in these tables will be lost.
-- Make sure to backup any data you want to preserve before running this.
-- =============================================================================

BEGIN;

-- =====================================================
-- 1. DROP TABLES WITH FOREIGN KEY DEPENDENCIES FIRST
-- (Child tables before parent tables)
-- =====================================================

-- Wall-related (no dependencies on other tables being dropped)
DROP TABLE IF EXISTS public.wall_poll_votes CASCADE;
DROP TABLE IF EXISTS public.wall_likes CASCADE;
DROP TABLE IF EXISTS public.wall_comments CASCADE;
DROP TABLE IF EXISTS public.wall_posts CASCADE;

-- Mentions
DROP TABLE IF EXISTS public.user_mentions CASCADE;

-- Thread poll votes (depends on thread_polls)
DROP TABLE IF EXISTS public.thread_poll_votes CASCADE;

-- Thread polls (depends on thread_rooms)
DROP TABLE IF EXISTS public.thread_polls CASCADE;

-- Thread AI summaries (depends on thread_rooms)
DROP TABLE IF EXISTS public.thread_ai_summaries CASCADE;

-- Thread comments (depends on thread_rooms)
DROP TABLE IF EXISTS public.thread_comments CASCADE;

-- Thread memberships (depends on thread_rooms)
DROP TABLE IF EXISTS public.thread_memberships CASCADE;

-- Custom room messages (depends on thread_custom_rooms)
DROP TABLE IF EXISTS public.custom_room_messages CASCADE;

-- Custom room members (depends on thread_custom_rooms, event_sessions)
DROP TABLE IF EXISTS public.thread_custom_room_members CASCADE;

-- Thread custom rooms (depends on thread_rooms, startup_events)
DROP TABLE IF EXISTS public.thread_custom_rooms CASCADE;

-- Strings (depends on purpose_rooms, thread_rooms)
DROP TABLE IF EXISTS public.strings CASCADE;

-- =====================================================
-- 2. DROP EVENT-RELATED TABLES
-- =====================================================

-- Event session messages (depends on event_sessions)
DROP TABLE IF EXISTS public.event_session_messages CASCADE;

-- Event sessions (depends on startup_events)
DROP TABLE IF EXISTS public.event_sessions CASCADE;

-- Event personas (depends on startup_events)
DROP TABLE IF EXISTS public.event_personas CASCADE;

-- Event param schema (depends on startup_events)
DROP TABLE IF EXISTS public.event_param_schema CASCADE;

-- =====================================================
-- 3. DROP PARENT TABLES
-- =====================================================

-- Thread rooms (parent for many tables)
DROP TABLE IF EXISTS public.thread_rooms CASCADE;

-- Startup events (parent for event tables)
DROP TABLE IF EXISTS public.startup_events CASCADE;

-- Purpose rooms (parent for strings)
DROP TABLE IF EXISTS public.purpose_rooms CASCADE;

COMMIT;

-- =====================================================
-- VERIFICATION: Check remaining tables
-- =====================================================
-- After running this migration, you should have:
-- - profiles (user profile data)
-- - connections (for future Mates feature)
-- - Any Supabase system tables
-- =====================================================
