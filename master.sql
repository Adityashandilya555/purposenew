-- =============================================================================
-- PURPOSE APP - MASTER DATABASE SCHEMA
-- =============================================================================
-- Complete database schema for the Purpose social platform.
-- Run this in Supabase SQL Editor to set up all tables.
-- 
-- Generated: December 19, 2025
-- Tables are ordered to respect foreign key dependencies.
-- =============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;

-- =============================================================================
-- 1. PROFILES TABLE (Base table - references auth.users)
-- =============================================================================

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  updated_at timestamp with time zone,
  username text UNIQUE CHECK (char_length(username) >= 3),
  full_name text,
  avatar_url text,
  website text,
  location text,
  bio text,
  role text,
  cover_url text,
  title text,
  company text,
  education text,
  resume_content jsonb DEFAULT '{}'::jsonb,
  tags text[] DEFAULT '{}'::text[],
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- =============================================================================
-- 2. PERSONAS TABLE (No dependencies)
-- =============================================================================

CREATE TABLE public.personas (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  persona_id text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  icon text,
  domain_keywords text[],
  system_prompt text,
  is_active boolean DEFAULT true,
  display_order integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT personas_pkey PRIMARY KEY (id)
);

-- =============================================================================
-- 3. PURPOSE ROOMS TABLE (References auth.users)
-- =============================================================================

CREATE TABLE public.purpose_rooms (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) >= 3 AND char_length(name) <= 100),
  description text NOT NULL CHECK (char_length(description) >= 10),
  inference_rules text NOT NULL,
  color text NOT NULL,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  is_default boolean DEFAULT false,
  is_saved boolean DEFAULT false,
  is_public boolean DEFAULT false,
  persona_id text,
  is_gatekeeper_room boolean DEFAULT false,
  CONSTRAINT purpose_rooms_pkey PRIMARY KEY (id),
  CONSTRAINT purpose_rooms_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- =============================================================================
-- 4. CONNECTIONS TABLE (References profiles)
-- =============================================================================

CREATE TABLE public.connections (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL,
  addressee_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text])),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT connections_pkey PRIMARY KEY (id),
  CONSTRAINT connections_requester_id_fkey FOREIGN KEY (requester_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT connections_addressee_id_fkey FOREIGN KEY (addressee_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT no_self_connection CHECK (requester_id != addressee_id),
  CONSTRAINT unique_connection UNIQUE (requester_id, addressee_id)
);

-- =============================================================================
-- 5. ROOM MESSAGES TABLE (References purpose_rooms, auth.users)
-- =============================================================================

CREATE TABLE public.room_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role text NOT NULL CHECK (role = ANY (ARRAY['user'::text, 'assistant'::text])),
  content text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT room_messages_pkey PRIMARY KEY (id),
  CONSTRAINT room_messages_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.purpose_rooms(id) ON DELETE CASCADE,
  CONSTRAINT room_messages_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- =============================================================================
-- 6. CONVERSATION STATE TABLE (References purpose_rooms, profiles)
-- =============================================================================

CREATE TABLE public.conversation_state (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  room_id uuid,
  user_id uuid,
  turn_count integer DEFAULT 0,
  current_phase text DEFAULT 'opening'::text,
  detected_topics text[],
  string_suggested boolean DEFAULT false,
  last_updated timestamp with time zone DEFAULT now(),
  CONSTRAINT conversation_state_pkey PRIMARY KEY (id),
  CONSTRAINT conversation_state_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.purpose_rooms(id) ON DELETE CASCADE,
  CONSTRAINT conversation_state_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  UNIQUE(room_id, user_id)
);

-- =============================================================================
-- 7. THREAD ROOMS TABLE (References purpose_rooms)
-- =============================================================================

CREATE TABLE public.thread_rooms (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  parent_room_id uuid,
  title text NOT NULL CHECK (char_length(title) >= 3 AND char_length(title) <= 100),
  description text,
  primary_hashtags text[] DEFAULT '{}'::text[],
  string_count integer DEFAULT 0,
  cluster_id integer,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  summary text,
  poll_count integer DEFAULT 0,
  comment_count integer DEFAULT 0,
  view_count integer DEFAULT 0,
  CONSTRAINT thread_rooms_pkey PRIMARY KEY (id),
  CONSTRAINT thread_rooms_parent_room_id_fkey FOREIGN KEY (parent_room_id) REFERENCES public.purpose_rooms(id) ON DELETE CASCADE
);

-- =============================================================================
-- 8. STRINGS TABLE (References profiles, purpose_rooms, thread_rooms)
-- =============================================================================

CREATE TABLE public.strings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(title) >= 3 AND char_length(title) <= 200),
  content text NOT NULL CHECK (char_length(content) >= 10),
  room_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  embedding vector(768),
  hashtags text[] DEFAULT '{}'::text[],
  thread_room_id uuid,
  original_user_quotes text[],
  moment_type text,
  who_relates text,
  topic_tags text[],
  experience_tags text[],
  CONSTRAINT strings_pkey PRIMARY KEY (id),
  CONSTRAINT strings_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.purpose_rooms(id) ON DELETE SET NULL,
  CONSTRAINT strings_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_strings_thread_room FOREIGN KEY (thread_room_id) REFERENCES public.thread_rooms(id) ON DELETE SET NULL
);

-- =============================================================================
-- 9. THREAD AI SUMMARIES TABLE (References thread_rooms)
-- =============================================================================

CREATE TABLE public.thread_ai_summaries (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  thread_room_id uuid NOT NULL UNIQUE,
  overall_theme text NOT NULL,
  key_insights jsonb NOT NULL DEFAULT '[]'::jsonb,
  discussion_prompts jsonb NOT NULL DEFAULT '[]'::jsonb,
  engagement_level text DEFAULT 'thinking'::text CHECK (engagement_level = ANY (ARRAY['hot'::text, 'thinking'::text, 'insightful'::text])),
  version integer DEFAULT 1,
  last_refined_at timestamp with time zone DEFAULT now(),
  refinement_contributors jsonb DEFAULT '[]'::jsonb,
  source_string_count integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT thread_ai_summaries_pkey PRIMARY KEY (id),
  CONSTRAINT thread_ai_summaries_thread_room_id_fkey FOREIGN KEY (thread_room_id) REFERENCES public.thread_rooms(id) ON DELETE CASCADE
);

-- =============================================================================
-- 10. THREAD MEMBERSHIPS TABLE (References thread_rooms, profiles)
-- =============================================================================

CREATE TABLE public.thread_memberships (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  thread_room_id uuid NOT NULL,
  user_id uuid NOT NULL,
  viewed_at timestamp with time zone DEFAULT now(),
  engaged_at timestamp with time zone,
  engagement_type text CHECK (engagement_type = ANY (ARRAY['acknowledged'::text, 'time_based'::text, 'captain_interaction'::text])),
  member_type text DEFAULT 'contributor'::text CHECK (member_type = ANY (ARRAY['member'::text, 'contributor'::text])),
  CONSTRAINT thread_memberships_pkey PRIMARY KEY (id),
  CONSTRAINT thread_memberships_thread_room_id_fkey FOREIGN KEY (thread_room_id) REFERENCES public.thread_rooms(id) ON DELETE CASCADE,
  CONSTRAINT thread_memberships_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  UNIQUE(thread_room_id, user_id)
);

-- =============================================================================
-- 11. THREAD COMMENTS TABLE (References thread_rooms, profiles, self)
-- =============================================================================

CREATE TABLE public.thread_comments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  thread_room_id uuid NOT NULL,
  user_id uuid NOT NULL,
  content text NOT NULL CHECK (char_length(content) >= 1 AND char_length(content) <= 2000),
  created_at timestamp with time zone DEFAULT now(),
  insight_prompt_index integer,
  parent_comment_id uuid,
  CONSTRAINT thread_comments_pkey PRIMARY KEY (id),
  CONSTRAINT thread_comments_thread_room_id_fkey FOREIGN KEY (thread_room_id) REFERENCES public.thread_rooms(id) ON DELETE CASCADE,
  CONSTRAINT thread_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT thread_comments_parent_comment_id_fkey FOREIGN KEY (parent_comment_id) REFERENCES public.thread_comments(id) ON DELETE CASCADE
);

-- =============================================================================
-- 12. THREAD POLLS TABLE (References thread_rooms, profiles)
-- =============================================================================

CREATE TABLE public.thread_polls (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  thread_room_id uuid NOT NULL,
  created_by uuid NOT NULL,
  question text NOT NULL CHECK (char_length(question) >= 5 AND char_length(question) <= 500),
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamp with time zone DEFAULT now(),
  expires_at timestamp with time zone,
  CONSTRAINT thread_polls_pkey PRIMARY KEY (id),
  CONSTRAINT thread_polls_thread_room_id_fkey FOREIGN KEY (thread_room_id) REFERENCES public.thread_rooms(id) ON DELETE CASCADE,
  CONSTRAINT thread_polls_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE CASCADE
);

-- =============================================================================
-- 13. THREAD POLL VOTES TABLE (References thread_polls, profiles)
-- =============================================================================

CREATE TABLE public.thread_poll_votes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL,
  user_id uuid NOT NULL,
  option_id text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT thread_poll_votes_pkey PRIMARY KEY (id),
  CONSTRAINT thread_poll_votes_poll_id_fkey FOREIGN KEY (poll_id) REFERENCES public.thread_polls(id) ON DELETE CASCADE,
  CONSTRAINT thread_poll_votes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  UNIQUE(poll_id, user_id)
);

-- =============================================================================
-- 14. CONTRIBUTOR POINTS TABLE (References profiles, thread_rooms, thread_comments)
-- =============================================================================

CREATE TABLE public.contributor_points (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  thread_room_id uuid NOT NULL,
  points numeric NOT NULL DEFAULT 0,
  contribution_type text NOT NULL CHECK (contribution_type = ANY (ARRAY['insight_refinement'::text, 'valuable_comment'::text, 'poll_creation'::text, 'new_insight_added'::text, 'first_responder'::text, 'discussion'::text, 'insight_response'::text, 'ai_take_changed'::text, 'deletion_penalty'::text])),
  contribution_details text,
  awarded_at timestamp with time zone DEFAULT now(),
  comment_id uuid,
  CONSTRAINT contributor_points_pkey PRIMARY KEY (id),
  CONSTRAINT contributor_points_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT contributor_points_thread_room_id_fkey FOREIGN KEY (thread_room_id) REFERENCES public.thread_rooms(id) ON DELETE CASCADE,
  CONSTRAINT contributor_points_comment_id_fkey FOREIGN KEY (comment_id) REFERENCES public.thread_comments(id) ON DELETE SET NULL
);

-- =============================================================================
-- 15. USER MENTIONS TABLE (References thread_rooms, profiles)
-- =============================================================================

CREATE TABLE public.user_mentions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  source_type text NOT NULL CHECK (source_type = ANY (ARRAY['thread_comment'::text, 'custom_room_post'::text])),
  source_id uuid NOT NULL,
  thread_room_id uuid,
  mentioned_user_id uuid NOT NULL,
  mentioned_by_user_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT user_mentions_pkey PRIMARY KEY (id),
  CONSTRAINT user_mentions_thread_room_id_fkey FOREIGN KEY (thread_room_id) REFERENCES public.thread_rooms(id) ON DELETE CASCADE,
  CONSTRAINT user_mentions_mentioned_user_id_fkey FOREIGN KEY (mentioned_user_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT user_mentions_mentioned_by_user_id_fkey FOREIGN KEY (mentioned_by_user_id) REFERENCES public.profiles(id) ON DELETE CASCADE
);

-- =============================================================================
-- 16. WALL POSTS TABLE (References auth.users)
-- =============================================================================

CREATE TABLE public.wall_posts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  content text NOT NULL CHECK (char_length(content) > 0),
  images jsonb DEFAULT '[]'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  poll_question text,
  poll_options jsonb,
  CONSTRAINT wall_posts_pkey PRIMARY KEY (id),
  CONSTRAINT wall_posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- =============================================================================
-- 17. WALL LIKES TABLE (References wall_posts, auth.users)
-- =============================================================================

CREATE TABLE public.wall_likes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT wall_likes_pkey PRIMARY KEY (id),
  CONSTRAINT wall_likes_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.wall_posts(id) ON DELETE CASCADE,
  CONSTRAINT wall_likes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  UNIQUE(post_id, user_id)
);

-- =============================================================================
-- 18. WALL COMMENTS TABLE (References wall_posts, auth.users)
-- =============================================================================

CREATE TABLE public.wall_comments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL,
  user_id uuid NOT NULL,
  content text NOT NULL CHECK (char_length(content) > 0),
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT wall_comments_pkey PRIMARY KEY (id),
  CONSTRAINT wall_comments_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.wall_posts(id) ON DELETE CASCADE,
  CONSTRAINT wall_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- =============================================================================
-- 19. WALL POLL VOTES TABLE (References wall_posts, auth.users)
-- =============================================================================

CREATE TABLE public.wall_poll_votes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  post_id uuid,
  user_id uuid,
  option_id text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT wall_poll_votes_pkey PRIMARY KEY (id),
  CONSTRAINT wall_poll_votes_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.wall_posts(id) ON DELETE CASCADE,
  CONSTRAINT wall_poll_votes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  UNIQUE(post_id, user_id)
);

-- =============================================================================
-- 20. MARKETPLACE PRODUCTS TABLE (References auth.users)
-- =============================================================================

CREATE TABLE public.marketplace_products (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  seller_id uuid,
  name text NOT NULL CHECK (char_length(name) >= 3 AND char_length(name) <= 100),
  description text NOT NULL CHECK (char_length(description) >= 20),
  short_description text CHECK (char_length(short_description) <= 200),
  category text NOT NULL CHECK (category = ANY (ARRAY['n8n_workflow'::text, 'automation_tool'::text, 'ai_agent'::text, 'template'::text, 'prompt_library'::text, 'code_boilerplate'::text, 'course'::text, 'ebook'::text, 'guide'::text, 'saas_tool'::text, 'physical_product'::text, 'external_course'::text, 'consultation'::text, 'done_for_you'::text, 'mentorship'::text, 'other'::text])),
  tags text[] DEFAULT '{}'::text[],
  pricing_type text NOT NULL CHECK (pricing_type = ANY (ARRAY['free'::text, 'one_time'::text, 'subscription'::text, 'pay_per_use'::text, 'affiliate'::text])),
  price numeric DEFAULT 0,
  price_per_execution numeric,
  subscription_interval text CHECK (subscription_interval = ANY (ARRAY['monthly'::text, 'yearly'::text])),
  currency text DEFAULT 'INR'::text,
  affiliate_url text,
  affiliate_commission_rate numeric,
  workflow_json jsonb,
  required_credentials text[],
  demo_url text,
  embedding_keywords text[],
  use_cases text[],
  compatible_with text[],
  room_categories text[],
  thumbnail_url text,
  screenshots text[],
  documentation_url text,
  view_count integer DEFAULT 0,
  click_count integer DEFAULT 0,
  purchase_count integer DEFAULT 0,
  trial_count integer DEFAULT 0,
  execution_count integer DEFAULT 0,
  average_rating numeric DEFAULT 0,
  review_count integer DEFAULT 0,
  status text DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'archived'::text])),
  featured boolean DEFAULT false,
  trial_enabled boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT marketplace_products_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_products_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- =============================================================================
-- 21. MARKETPLACE SELLER PROFILES TABLE (References auth.users)
-- =============================================================================

CREATE TABLE public.marketplace_seller_profiles (
  id uuid NOT NULL,
  business_name text,
  business_description text,
  website_url text,
  support_email text,
  is_verified boolean DEFAULT false,
  stripe_account_id text,
  payout_enabled boolean DEFAULT false,
  total_sales integer DEFAULT 0,
  total_revenue numeric DEFAULT 0,
  seller_rating numeric DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT marketplace_seller_profiles_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_seller_profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- =============================================================================
-- 22. MARKETPLACE PRODUCT IMAGES TABLE (References marketplace_products)
-- =============================================================================

CREATE TABLE public.marketplace_product_images (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  product_id uuid,
  image_url text NOT NULL,
  display_order integer DEFAULT 0,
  alt_text text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT marketplace_product_images_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_product_images_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.marketplace_products(id) ON DELETE CASCADE
);

-- =============================================================================
-- 23. MARKETPLACE REVIEWS TABLE (References marketplace_products, auth.users)
-- =============================================================================

CREATE TABLE public.marketplace_reviews (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  product_id uuid,
  user_id uuid,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title text CHECK (char_length(title) <= 100),
  content text CHECK (char_length(content) <= 2000),
  helpful_count integer DEFAULT 0,
  verified_purchase boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT marketplace_reviews_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_reviews_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.marketplace_products(id) ON DELETE CASCADE,
  CONSTRAINT marketplace_reviews_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  UNIQUE(product_id, user_id)
);

-- =============================================================================
-- 24. MARKETPLACE ORDERS TABLE (References auth.users, purpose_rooms)
-- =============================================================================

CREATE TABLE public.marketplace_orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  total_amount numeric NOT NULL,
  currency text DEFAULT 'INR'::text,
  status text DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'processing'::text, 'completed'::text, 'failed'::text, 'refunded'::text])),
  stripe_payment_intent_id text,
  stripe_session_id text,
  source_room_id uuid,
  created_at timestamp with time zone DEFAULT now(),
  completed_at timestamp with time zone,
  CONSTRAINT marketplace_orders_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT marketplace_orders_source_room_id_fkey FOREIGN KEY (source_room_id) REFERENCES public.purpose_rooms(id) ON DELETE SET NULL
);

-- =============================================================================
-- 25. MARKETPLACE ORDER ITEMS TABLE (References marketplace_orders, marketplace_products, auth.users)
-- =============================================================================

CREATE TABLE public.marketplace_order_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid,
  product_id uuid,
  seller_id uuid,
  price numeric NOT NULL,
  platform_fee numeric,
  seller_payout numeric,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT marketplace_order_items_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.marketplace_orders(id) ON DELETE CASCADE,
  CONSTRAINT marketplace_order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.marketplace_products(id) ON DELETE SET NULL,
  CONSTRAINT marketplace_order_items_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES auth.users(id) ON DELETE SET NULL
);

-- =============================================================================
-- 26. MARKETPLACE CART TABLE (References auth.users, marketplace_products)
-- =============================================================================

CREATE TABLE public.marketplace_cart (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  product_id uuid,
  quantity integer DEFAULT 1,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT marketplace_cart_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_cart_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT marketplace_cart_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.marketplace_products(id) ON DELETE CASCADE,
  UNIQUE(user_id, product_id)
);

-- =============================================================================
-- 27. MARKETPLACE TRIALS TABLE (References auth.users, marketplace_products, purpose_rooms)
-- =============================================================================

CREATE TABLE public.marketplace_trials (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  product_id uuid,
  input_params jsonb,
  output_result jsonb,
  status text DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'running'::text, 'completed'::text, 'failed'::text])),
  error_message text,
  started_at timestamp with time zone DEFAULT now(),
  completed_at timestamp with time zone,
  converted_to_purchase boolean DEFAULT false,
  source_room_id uuid,
  CONSTRAINT marketplace_trials_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_trials_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT marketplace_trials_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.marketplace_products(id) ON DELETE CASCADE,
  CONSTRAINT marketplace_trials_source_room_id_fkey FOREIGN KEY (source_room_id) REFERENCES public.purpose_rooms(id) ON DELETE SET NULL,
  UNIQUE(user_id, product_id)
);

-- =============================================================================
-- 28. WORKFLOW EXECUTIONS TABLE (References auth.users, marketplace_products, purpose_rooms)
-- =============================================================================

CREATE TABLE public.workflow_executions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  product_id uuid,
  input_params jsonb NOT NULL,
  output_result jsonb,
  status text DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'running'::text, 'completed'::text, 'failed'::text])),
  error_message text,
  is_trial boolean DEFAULT false,
  billed_amount numeric,
  started_at timestamp with time zone DEFAULT now(),
  completed_at timestamp with time zone,
  source_room_id uuid,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT workflow_executions_pkey PRIMARY KEY (id),
  CONSTRAINT workflow_executions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT workflow_executions_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.marketplace_products(id) ON DELETE SET NULL,
  CONSTRAINT workflow_executions_source_room_id_fkey FOREIGN KEY (source_room_id) REFERENCES public.purpose_rooms(id) ON DELETE SET NULL
);

-- =============================================================================
-- 29. MARKETPLACE EVENTS TABLE (References marketplace_products, auth.users, purpose_rooms)
-- =============================================================================

CREATE TABLE public.marketplace_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  product_id uuid,
  user_id uuid,
  room_id uuid,
  event_type text NOT NULL CHECK (event_type = ANY (ARRAY['impression'::text, 'click'::text, 'affiliate_click'::text, 'trial_started'::text, 'trial_completed'::text, 'add_to_cart'::text, 'purchase'::text, 'execution'::text, 'recommendation_shown'::text])),
  conversation_context text,
  recommendation_reason text,
  source text CHECK (source = ANY (ARRAY['room_chat'::text, 'browse'::text, 'search'::text, 'featured'::text, 'direct'::text])),
  session_id text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT marketplace_events_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_events_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.marketplace_products(id) ON DELETE CASCADE,
  CONSTRAINT marketplace_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT marketplace_events_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.purpose_rooms(id) ON DELETE SET NULL
);

-- =============================================================================
-- 30. MARKETPLACE USER LIBRARY TABLE (References auth.users, marketplace_products)
-- =============================================================================

CREATE TABLE public.marketplace_user_library (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  product_id uuid,
  acquisition_type text NOT NULL CHECK (acquisition_type = ANY (ARRAY['purchased'::text, 'saved'::text, 'free_claimed'::text, 'subscription'::text])),
  purchase_amount numeric,
  subscription_status text CHECK (subscription_status = ANY (ARRAY['active'::text, 'cancelled'::text, 'expired'::text])),
  subscription_expires_at timestamp with time zone,
  total_executions integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT marketplace_user_library_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_user_library_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT marketplace_user_library_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.marketplace_products(id) ON DELETE CASCADE,
  UNIQUE(user_id, product_id)
);

-- =============================================================================
-- 31. MARKETPLACE USER CREDITS TABLE (References auth.users)
-- =============================================================================

CREATE TABLE public.marketplace_user_credits (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE,
  credits_balance numeric DEFAULT 0,
  credits_used numeric DEFAULT 0,
  last_purchase_at timestamp with time zone,
  last_used_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT marketplace_user_credits_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_user_credits_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- =============================================================================
-- 32. MARKETPLACE CREDIT TRANSACTIONS TABLE (References auth.users, workflow_executions, marketplace_orders)
-- =============================================================================

CREATE TABLE public.marketplace_credit_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  transaction_type text NOT NULL CHECK (transaction_type = ANY (ARRAY['purchase'::text, 'usage'::text, 'refund'::text, 'bonus'::text])),
  amount numeric NOT NULL,
  execution_id uuid,
  order_id uuid,
  description text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT marketplace_credit_transactions_pkey PRIMARY KEY (id),
  CONSTRAINT marketplace_credit_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT marketplace_credit_transactions_execution_id_fkey FOREIGN KEY (execution_id) REFERENCES public.workflow_executions(id) ON DELETE SET NULL,
  CONSTRAINT marketplace_credit_transactions_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.marketplace_orders(id) ON DELETE SET NULL
);

-- =============================================================================
-- INDEXES
-- =============================================================================

-- Profiles
CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles(username);

-- Purpose Rooms
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_default_room ON purpose_rooms(is_default) WHERE is_default = true;

-- Room Messages
CREATE INDEX IF NOT EXISTS idx_room_messages_room_id ON room_messages(room_id);
CREATE INDEX IF NOT EXISTS idx_room_messages_user_id ON room_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_room_messages_created_at ON room_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_room_messages_room_user ON room_messages(room_id, user_id);

-- Connections
CREATE INDEX IF NOT EXISTS idx_connections_requester ON connections(requester_id);
CREATE INDEX IF NOT EXISTS idx_connections_addressee ON connections(addressee_id);
CREATE INDEX IF NOT EXISTS idx_connections_status ON connections(status);

-- Strings
CREATE INDEX IF NOT EXISTS idx_strings_user_id ON strings(user_id);
CREATE INDEX IF NOT EXISTS idx_strings_created_at ON strings(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_strings_room_id ON strings(room_id);
CREATE INDEX IF NOT EXISTS idx_strings_thread_room ON strings(thread_room_id);
CREATE INDEX IF NOT EXISTS idx_strings_embedding ON strings USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX IF NOT EXISTS idx_strings_hashtags ON strings USING GIN(hashtags);
CREATE INDEX IF NOT EXISTS idx_strings_moment_type ON strings(moment_type) WHERE moment_type IS NOT NULL;

-- Thread Rooms
CREATE INDEX IF NOT EXISTS idx_thread_rooms_parent ON thread_rooms(parent_room_id);
CREATE INDEX IF NOT EXISTS idx_thread_rooms_created ON thread_rooms(created_at DESC);

-- Thread Memberships
CREATE INDEX IF NOT EXISTS idx_thread_memberships_thread ON thread_memberships(thread_room_id);
CREATE INDEX IF NOT EXISTS idx_thread_memberships_user ON thread_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_thread_memberships_engaged ON thread_memberships(engaged_at) WHERE engaged_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_thread_memberships_member_type ON thread_memberships(member_type);

-- Thread Comments
CREATE INDEX IF NOT EXISTS idx_thread_comments_thread ON thread_comments(thread_room_id);
CREATE INDEX IF NOT EXISTS idx_thread_comments_user ON thread_comments(user_id);
CREATE INDEX IF NOT EXISTS idx_thread_comments_created ON thread_comments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_thread_comments_parent ON thread_comments(parent_comment_id);

-- Thread Polls
CREATE INDEX IF NOT EXISTS idx_thread_polls_thread ON thread_polls(thread_room_id);
CREATE INDEX IF NOT EXISTS idx_thread_polls_created_by ON thread_polls(created_by);
CREATE INDEX IF NOT EXISTS idx_thread_polls_created ON thread_polls(created_at DESC);

-- Thread Poll Votes
CREATE INDEX IF NOT EXISTS idx_poll_votes_poll ON thread_poll_votes(poll_id);
CREATE INDEX IF NOT EXISTS idx_poll_votes_user ON thread_poll_votes(user_id);

-- Contributor Points
CREATE INDEX IF NOT EXISTS idx_contributor_points_user ON contributor_points(user_id);
CREATE INDEX IF NOT EXISTS idx_contributor_points_thread ON contributor_points(thread_room_id);
CREATE INDEX IF NOT EXISTS idx_contributor_points_score ON contributor_points(thread_room_id, points DESC);

-- Thread AI Summaries
CREATE INDEX IF NOT EXISTS idx_thread_ai_summaries_thread ON thread_ai_summaries(thread_room_id);
CREATE INDEX IF NOT EXISTS idx_thread_ai_summaries_updated ON thread_ai_summaries(updated_at DESC);

-- User Mentions
CREATE INDEX IF NOT EXISTS idx_mentions_mentioned_user ON user_mentions(mentioned_user_id);
CREATE INDEX IF NOT EXISTS idx_mentions_source ON user_mentions(source_type, source_id);
CREATE INDEX IF NOT EXISTS idx_mentions_thread ON user_mentions(thread_room_id);
CREATE INDEX IF NOT EXISTS idx_mentions_created ON user_mentions(created_at DESC);

-- Wall Posts
CREATE INDEX IF NOT EXISTS wall_posts_user_id_idx ON wall_posts(user_id);
CREATE INDEX IF NOT EXISTS wall_posts_created_at_idx ON wall_posts(created_at DESC);

-- Wall Likes
CREATE INDEX IF NOT EXISTS wall_likes_post_id_idx ON wall_likes(post_id);
CREATE INDEX IF NOT EXISTS wall_likes_user_id_idx ON wall_likes(user_id);

-- Wall Comments
CREATE INDEX IF NOT EXISTS wall_comments_post_id_idx ON wall_comments(post_id);
CREATE INDEX IF NOT EXISTS wall_comments_user_id_idx ON wall_comments(user_id);

-- Wall Poll Votes
CREATE INDEX IF NOT EXISTS wall_poll_votes_post_id_idx ON wall_poll_votes(post_id);
CREATE INDEX IF NOT EXISTS wall_poll_votes_user_id_idx ON wall_poll_votes(user_id);

-- Conversation State
CREATE INDEX IF NOT EXISTS idx_conversation_state_room_user ON conversation_state(room_id, user_id);

-- Personas
CREATE INDEX IF NOT EXISTS idx_personas_persona_id ON personas(persona_id);

-- Marketplace Products
CREATE INDEX IF NOT EXISTS idx_products_category ON marketplace_products(category);
CREATE INDEX IF NOT EXISTS idx_products_status ON marketplace_products(status);
CREATE INDEX IF NOT EXISTS idx_products_seller ON marketplace_products(seller_id);
CREATE INDEX IF NOT EXISTS idx_products_pricing_type ON marketplace_products(pricing_type);
CREATE INDEX IF NOT EXISTS idx_products_tags ON marketplace_products USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_products_keywords ON marketplace_products USING GIN(embedding_keywords);
CREATE INDEX IF NOT EXISTS idx_products_room_categories ON marketplace_products USING GIN(room_categories);
CREATE INDEX IF NOT EXISTS idx_products_featured ON marketplace_products(featured) WHERE featured = true;

-- Marketplace Events
CREATE INDEX IF NOT EXISTS idx_events_product ON marketplace_events(product_id);
CREATE INDEX IF NOT EXISTS idx_events_user ON marketplace_events(user_id);
CREATE INDEX IF NOT EXISTS idx_events_room ON marketplace_events(room_id);
CREATE INDEX IF NOT EXISTS idx_events_type ON marketplace_events(event_type);
CREATE INDEX IF NOT EXISTS idx_events_created ON marketplace_events(created_at);

-- Marketplace User Library
CREATE INDEX IF NOT EXISTS idx_library_user ON marketplace_user_library(user_id);

-- =============================================================================
-- SEED DATA: DEFAULT PERSONAS
-- =============================================================================

INSERT INTO personas (persona_id, name, description, icon, domain_keywords, display_order) VALUES
  ('career_compass', 'Career Compass', 'Job hunting, internships, career decisions, "what should I do with my life"', '🧭', ARRAY['job', 'career', 'internship', 'interview', 'resume', 'work', 'profession', 'salary', 'offer', 'company', 'linkedin', 'application', 'hire'], 1),
  ('academic_ally', 'Academic Ally', 'Study strategies, course selection, research, grad school decisions', '📚', ARRAY['study', 'course', 'exam', 'grade', 'professor', 'research', 'thesis', 'grad school', 'academic', 'class', 'gpa', 'major', 'degree'], 2),
  ('relationship_realist', 'Relationship Realist', 'Friendships, dating, family dynamics, roommate issues', '💬', ARRAY['relationship', 'friend', 'dating', 'family', 'roommate', 'partner', 'boyfriend', 'girlfriend', 'lonely', 'social', 'love', 'breakup', 'trust'], 3),
  ('fitness_forge', 'Fitness Forge', 'Workout plans, nutrition, body image, building habits', '💪', ARRAY['fitness', 'workout', 'gym', 'diet', 'nutrition', 'weight', 'muscle', 'exercise', 'health', 'body', 'run', 'lift', 'protein'], 4),
  ('money_mentor', 'Money Mentor', 'Budgeting, saving, investing basics, student loans', '💰', ARRAY['money', 'budget', 'save', 'invest', 'loan', 'debt', 'finance', 'spending', 'income', 'afford', 'credit', 'bank', 'rent'], 5),
  ('mental_clarity', 'Mental Clarity', 'Anxiety, stress, motivation, self-doubt, burnout', '🧠', ARRAY['anxiety', 'stress', 'mental', 'depression', 'motivation', 'burnout', 'therapy', 'overwhelm', 'procrastinate', 'stuck', 'worried', 'scared', 'sad'], 6),
  ('startup_spark', 'Startup Spark', 'Business ideas, validation, building MVPs, founder mindset', '🚀', ARRAY['startup', 'business', 'idea', 'founder', 'mvp', 'product', 'launch', 'entrepreneur', 'venture', 'build', 'customer', 'market', 'pitch'], 7),
  ('creative_catalyst', 'Creative Catalyst', 'Writing, art, music, content creation, creative blocks', '🎨', ARRAY['creative', 'write', 'art', 'music', 'content', 'design', 'create', 'blog', 'video', 'portfolio', 'story', 'paint', 'draw'], 8),
  ('tech_tutor', 'Tech Tutor', 'Programming, CS concepts, project building, tech career', '💻', ARRAY['code', 'programming', 'software', 'developer', 'python', 'javascript', 'project', 'tech', 'computer', 'algorithm', 'bug', 'learn', 'build'], 9)
ON CONFLICT (persona_id) DO NOTHING;

-- =============================================================================
-- SCHEMA COMPLETE
-- =============================================================================
SELECT 'Purpose App master.sql schema created successfully!' as status;
