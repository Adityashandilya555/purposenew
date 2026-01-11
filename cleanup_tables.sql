-- =====================================================
-- PURPOSE DATABASE CLEANUP SCRIPT
-- Run in Supabase SQL Editor
-- =====================================================

-- =====================================================
-- STEP 1: DROP MARKETPLACE TABLES (feature removed)
-- Must drop in order due to foreign key constraints
-- =====================================================

-- Drop tables that depend on marketplace_products first
DROP TABLE IF EXISTS marketplace_cart CASCADE;
DROP TABLE IF EXISTS marketplace_reviews CASCADE;
DROP TABLE IF EXISTS marketplace_product_images CASCADE;
DROP TABLE IF EXISTS marketplace_user_library CASCADE;
DROP TABLE IF EXISTS marketplace_trials CASCADE;
DROP TABLE IF EXISTS marketplace_events CASCADE;
DROP TABLE IF EXISTS workflow_executions CASCADE;
DROP TABLE IF EXISTS marketplace_order_items CASCADE;
DROP TABLE IF EXISTS marketplace_credit_transactions CASCADE;
DROP TABLE IF EXISTS marketplace_orders CASCADE;

-- Now drop the main marketplace tables
DROP TABLE IF EXISTS marketplace_products CASCADE;
DROP TABLE IF EXISTS marketplace_user_credits CASCADE;
DROP TABLE IF EXISTS marketplace_seller_profiles CASCADE;

-- =====================================================
-- STEP 2: DROP LEGACY CHAT TABLES (replaced by event system)
-- =====================================================

-- Old chat system (replaced by event_sessions + event_session_messages)
DROP TABLE IF EXISTS chat_messages CASCADE;
DROP TABLE IF EXISTS chat_sessions CASCADE;

-- Old conversation state tracking
DROP TABLE IF EXISTS conversation_state CASCADE;

-- Old room messages (now using thread_comments for discussion)
DROP TABLE IF EXISTS room_messages CASCADE;

-- Old hardcoded personas (now using event_personas from DB)
DROP TABLE IF EXISTS personas CASCADE;
DROP TABLE IF EXISTS user_unlocked_personas CASCADE;

-- =====================================================
-- TABLES TO REVIEW (may or may not be needed)
-- =====================================================

-- purpose_rooms: Check if still used by your app
-- If NOT used, uncomment:
-- DROP TABLE IF EXISTS purpose_rooms CASCADE;

-- event_param_schema: Only needed if using custom param extraction
-- If NOT used, uncomment:
-- DROP TABLE IF EXISTS event_param_schema CASCADE;

-- =====================================================
-- VERIFICATION: Check remaining tables
-- =====================================================
-- After running above, run this to see what's left:
-- SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;
