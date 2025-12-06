-- =============================================================================
-- PURPOSE APP - CONSOLIDATED DATABASE SCHEMA
-- =============================================================================
-- This is the complete database schema for the Purpose social platform.
-- Run this in Supabase SQL Editor to set up all tables, policies, and functions.
-- 
-- Last Updated: December 6, 2025
-- =============================================================================

-- =============================================================================
-- TABLE OF CONTENTS
-- =============================================================================
-- 1. PROFILES TABLE (User profiles linked to auth.users)
-- 2. PURPOSE ROOMS TABLE (AI-powered conversation rooms)
-- 3. WALL POSTS TABLE (User posts with optional polls)
-- 4. WALL LIKES TABLE (Post likes)
-- 5. WALL COMMENTS TABLE (Post comments)
-- 6. WALL POLL VOTES TABLE (Poll voting)
-- 7. CONNECTIONS TABLE (User connections/network)
-- 8. HELPER FUNCTIONS (Connection degree calculations, triggers)
-- 9. STORAGE BUCKETS (Avatar and post images)
-- =============================================================================


-- =============================================================================
-- 1. PROFILES TABLE
-- =============================================================================
-- User profiles, automatically created when users sign up via auth trigger

CREATE TABLE IF NOT EXISTS profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    updated_at TIMESTAMPTZ,
    username TEXT UNIQUE,
    full_name TEXT,
    avatar_url TEXT,
    website TEXT,
    location TEXT,
    bio TEXT,
    role TEXT,
    cover_url TEXT,
    title TEXT,
    company TEXT,
    education TEXT,
    resume_content TEXT,
    tags TEXT[] DEFAULT '{}',
    
    CONSTRAINT username_length CHECK (char_length(username) >= 3)
);

-- RLS Policies
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON profiles;
CREATE POLICY "Profiles are viewable by everyone" ON profiles
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile" ON profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile" ON profiles
    FOR UPDATE USING (auth.uid() = id);

-- Trigger: Auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, updated_at)
    VALUES (
        NEW.id,
        COALESCE(
            NEW.raw_user_meta_data->>'full_name',
            NEW.raw_user_meta_data->>'name',
            split_part(NEW.email, '@', 1),
            'User'
        ),
        NOW()
    )
    ON CONFLICT (id) DO UPDATE
    SET 
        full_name = COALESCE(
            EXCLUDED.full_name,
            profiles.full_name,
            split_part(NEW.email, '@', 1),
            'User'
        ),
        updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Comment on tags column
COMMENT ON COLUMN profiles.tags IS 'Array of user traits/interests displayed as colored tags (e.g., Creative, Innovative, Leader)';


-- =============================================================================
-- 2. PURPOSE ROOMS TABLE
-- =============================================================================
-- AI-powered conversation rooms with customizable inference rules

CREATE TABLE IF NOT EXISTS purpose_rooms (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    inference_rules TEXT NOT NULL,
    color TEXT NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    CONSTRAINT name_length CHECK (char_length(name) >= 3 AND char_length(name) <= 100),
    CONSTRAINT description_length CHECK (char_length(description) >= 10)
);

-- RLS Policies
ALTER TABLE purpose_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Purpose rooms are viewable by everyone" ON purpose_rooms;
CREATE POLICY "Purpose rooms are viewable by everyone" ON purpose_rooms
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Authenticated users can create purpose rooms" ON purpose_rooms;
CREATE POLICY "Authenticated users can create purpose rooms" ON purpose_rooms
    FOR INSERT WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "Users can update their own purpose rooms" ON purpose_rooms;
CREATE POLICY "Users can update their own purpose rooms" ON purpose_rooms
    FOR UPDATE USING (auth.uid() = created_by);

DROP POLICY IF EXISTS "Users can delete their own purpose rooms" ON purpose_rooms;
CREATE POLICY "Users can delete their own purpose rooms" ON purpose_rooms
    FOR DELETE USING (auth.uid() = created_by);


-- =============================================================================
-- 3. WALL POSTS TABLE
-- =============================================================================
-- User posts with optional poll support

CREATE TABLE IF NOT EXISTS wall_posts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    content TEXT NOT NULL,
    images JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    poll_question TEXT,
    poll_options JSONB,  -- Array of {id: string, text: string}
    
    CONSTRAINT content_not_empty CHECK (char_length(content) > 0),
    CONSTRAINT content_max_length CHECK (char_length(content) <= 3000)
);

-- Indexes
CREATE INDEX IF NOT EXISTS wall_posts_user_id_idx ON wall_posts(user_id);
CREATE INDEX IF NOT EXISTS wall_posts_created_at_idx ON wall_posts(created_at DESC);

-- RLS Policies
ALTER TABLE wall_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view posts" ON wall_posts;
CREATE POLICY "Anyone can view posts" ON wall_posts
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can create their own posts" ON wall_posts;
CREATE POLICY "Users can create their own posts" ON wall_posts
    FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own posts" ON wall_posts;
CREATE POLICY "Users can update their own posts" ON wall_posts
    FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own posts" ON wall_posts;
CREATE POLICY "Users can delete their own posts" ON wall_posts
    FOR DELETE USING (auth.uid() = user_id);


-- =============================================================================
-- 4. WALL LIKES TABLE
-- =============================================================================

CREATE TABLE IF NOT EXISTS wall_likes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    post_id UUID REFERENCES wall_posts(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    UNIQUE(post_id, user_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS wall_likes_post_id_idx ON wall_likes(post_id);
CREATE INDEX IF NOT EXISTS wall_likes_user_id_idx ON wall_likes(user_id);

-- RLS Policies
ALTER TABLE wall_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view likes" ON wall_likes;
CREATE POLICY "Anyone can view likes" ON wall_likes
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can create their own likes" ON wall_likes;
CREATE POLICY "Users can create their own likes" ON wall_likes
    FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own likes" ON wall_likes;
CREATE POLICY "Users can delete their own likes" ON wall_likes
    FOR DELETE USING (auth.uid() = user_id);


-- =============================================================================
-- 5. WALL COMMENTS TABLE
-- =============================================================================

CREATE TABLE IF NOT EXISTS wall_comments (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    post_id UUID REFERENCES wall_posts(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    CONSTRAINT comment_not_empty CHECK (char_length(content) > 0),
    CONSTRAINT comment_max_length CHECK (char_length(content) <= 1000)
);

-- Indexes
CREATE INDEX IF NOT EXISTS wall_comments_post_id_idx ON wall_comments(post_id);
CREATE INDEX IF NOT EXISTS wall_comments_user_id_idx ON wall_comments(user_id);

-- RLS Policies
ALTER TABLE wall_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view comments" ON wall_comments;
CREATE POLICY "Anyone can view comments" ON wall_comments
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can create their own comments" ON wall_comments;
CREATE POLICY "Users can create their own comments" ON wall_comments
    FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own comments" ON wall_comments;
CREATE POLICY "Users can delete their own comments" ON wall_comments
    FOR DELETE USING (auth.uid() = user_id);


-- =============================================================================
-- 6. WALL POLL VOTES TABLE
-- =============================================================================

CREATE TABLE IF NOT EXISTS wall_poll_votes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    post_id UUID REFERENCES wall_posts(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    option_id TEXT NOT NULL,  -- References poll_options[].id in wall_posts
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    UNIQUE(post_id, user_id)  -- One vote per user per poll
);

-- Indexes
CREATE INDEX IF NOT EXISTS wall_poll_votes_post_id_idx ON wall_poll_votes(post_id);
CREATE INDEX IF NOT EXISTS wall_poll_votes_user_id_idx ON wall_poll_votes(user_id);

-- RLS Policies
ALTER TABLE wall_poll_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view poll votes" ON wall_poll_votes;
CREATE POLICY "Anyone can view poll votes" ON wall_poll_votes
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can vote on polls" ON wall_poll_votes;
CREATE POLICY "Users can vote on polls" ON wall_poll_votes
    FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can change their vote" ON wall_poll_votes;
CREATE POLICY "Users can change their vote" ON wall_poll_votes
    FOR DELETE USING (auth.uid() = user_id);


-- =============================================================================
-- 7. CONNECTIONS TABLE
-- =============================================================================
-- LinkedIn-style connection system with pending/accepted/rejected states

CREATE TABLE IF NOT EXISTS connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    addressee_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT no_self_connection CHECK (requester_id != addressee_id),
    CONSTRAINT unique_connection UNIQUE (requester_id, addressee_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_connections_requester ON connections(requester_id);
CREATE INDEX IF NOT EXISTS idx_connections_addressee ON connections(addressee_id);
CREATE INDEX IF NOT EXISTS idx_connections_status ON connections(status);

-- RLS Policies
ALTER TABLE connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view accepted connections" ON connections;
CREATE POLICY "Anyone can view accepted connections" ON connections
    FOR SELECT USING (status = 'accepted');

DROP POLICY IF EXISTS "Users can view own connections" ON connections;
CREATE POLICY "Users can view own connections" ON connections
    FOR SELECT USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

DROP POLICY IF EXISTS "Users can send connection requests" ON connections;
CREATE POLICY "Users can send connection requests" ON connections
    FOR INSERT WITH CHECK (auth.uid() = requester_id);

DROP POLICY IF EXISTS "Addressee can update connection status" ON connections;
CREATE POLICY "Addressee can update connection status" ON connections
    FOR UPDATE USING (auth.uid() = addressee_id);

DROP POLICY IF EXISTS "Either party can remove connection" ON connections;
CREATE POLICY "Either party can remove connection" ON connections
    FOR DELETE USING (auth.uid() = requester_id OR auth.uid() = addressee_id);


-- =============================================================================
-- 8. HELPER FUNCTIONS
-- =============================================================================

-- Function: Get 1st degree connections
CREATE OR REPLACE FUNCTION get_first_degree_connections(user_uuid UUID)
RETURNS TABLE (
    connected_user_id UUID,
    connection_id UUID,
    connected_since TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        CASE 
            WHEN c.requester_id = user_uuid THEN c.addressee_id
            ELSE c.requester_id
        END as connected_user_id,
        c.id as connection_id,
        c.updated_at as connected_since
    FROM connections c
    WHERE c.status = 'accepted'
    AND (c.requester_id = user_uuid OR c.addressee_id = user_uuid);
END;
$$;

-- Function: Get 2nd degree connections (friends of friends)
CREATE OR REPLACE FUNCTION get_second_degree_connections(user_uuid UUID)
RETURNS TABLE (
    user_id UUID,
    mutual_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    WITH first_degree AS (
        SELECT 
            CASE 
                WHEN c.requester_id = user_uuid THEN c.addressee_id
                ELSE c.requester_id
            END as friend_id
        FROM connections c
        WHERE c.status = 'accepted'
        AND (c.requester_id = user_uuid OR c.addressee_id = user_uuid)
    ),
    second_degree AS (
        SELECT 
            CASE 
                WHEN c.requester_id = fd.friend_id THEN c.addressee_id
                ELSE c.requester_id
            END as friend_of_friend_id,
            fd.friend_id as mutual_friend
        FROM first_degree fd
        JOIN connections c ON (
            c.status = 'accepted' AND
            (c.requester_id = fd.friend_id OR c.addressee_id = fd.friend_id)
        )
        WHERE 
            CASE 
                WHEN c.requester_id = fd.friend_id THEN c.addressee_id
                ELSE c.requester_id
            END != user_uuid
    )
    SELECT 
        sd.friend_of_friend_id as user_id,
        COUNT(DISTINCT sd.mutual_friend) as mutual_count
    FROM second_degree sd
    WHERE sd.friend_of_friend_id NOT IN (SELECT friend_id FROM first_degree)
    GROUP BY sd.friend_of_friend_id
    ORDER BY mutual_count DESC;
END;
$$;

-- Function: Get 3rd degree connections
CREATE OR REPLACE FUNCTION get_third_degree_connections(user_uuid UUID)
RETURNS TABLE (user_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    WITH first_degree AS (
        SELECT 
            CASE 
                WHEN c.requester_id = user_uuid THEN c.addressee_id
                ELSE c.requester_id
            END as friend_id
        FROM connections c
        WHERE c.status = 'accepted'
        AND (c.requester_id = user_uuid OR c.addressee_id = user_uuid)
    ),
    second_degree AS (
        SELECT DISTINCT
            CASE 
                WHEN c.requester_id = fd.friend_id THEN c.addressee_id
                ELSE c.requester_id
            END as friend_of_friend_id
        FROM first_degree fd
        JOIN connections c ON (
            c.status = 'accepted' AND
            (c.requester_id = fd.friend_id OR c.addressee_id = fd.friend_id)
        )
        WHERE 
            CASE 
                WHEN c.requester_id = fd.friend_id THEN c.addressee_id
                ELSE c.requester_id
            END != user_uuid
            AND CASE 
                WHEN c.requester_id = fd.friend_id THEN c.addressee_id
                ELSE c.requester_id
            END NOT IN (SELECT friend_id FROM first_degree)
    ),
    third_degree AS (
        SELECT DISTINCT
            CASE 
                WHEN c.requester_id = sd.friend_of_friend_id THEN c.addressee_id
                ELSE c.requester_id
            END as friend_of_friend_of_friend_id
        FROM second_degree sd
        JOIN connections c ON (
            c.status = 'accepted' AND
            (c.requester_id = sd.friend_of_friend_id OR c.addressee_id = sd.friend_of_friend_id)
        )
        WHERE 
            CASE 
                WHEN c.requester_id = sd.friend_of_friend_id THEN c.addressee_id
                ELSE c.requester_id
            END != user_uuid
    )
    SELECT td.friend_of_friend_of_friend_id as user_id
    FROM third_degree td
    WHERE td.friend_of_friend_of_friend_id NOT IN (SELECT friend_id FROM first_degree)
    AND td.friend_of_friend_of_friend_id NOT IN (SELECT friend_of_friend_id FROM second_degree);
END;
$$;

-- Function: Get connection count
CREATE OR REPLACE FUNCTION get_connection_count(user_uuid UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    count INTEGER;
BEGIN
    SELECT COUNT(*) INTO count
    FROM connections c
    WHERE c.status = 'accepted'
    AND (c.requester_id = user_uuid OR c.addressee_id = user_uuid);
    
    RETURN count;
END;
$$;

-- Function: Get connection status between two users
CREATE OR REPLACE FUNCTION get_connection_status(user1_uuid UUID, user2_uuid UUID)
RETURNS TABLE (
    connection_id UUID,
    status TEXT,
    is_requester BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.id as connection_id,
        c.status,
        c.requester_id = user1_uuid as is_requester
    FROM connections c
    WHERE 
        (c.requester_id = user1_uuid AND c.addressee_id = user2_uuid)
        OR (c.requester_id = user2_uuid AND c.addressee_id = user1_uuid)
    LIMIT 1;
END;
$$;


-- =============================================================================
-- 9. STORAGE BUCKETS
-- =============================================================================

-- Create buckets
INSERT INTO storage.buckets (id, name, public) 
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public) 
VALUES ('post-images', 'post-images', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for avatars
DROP POLICY IF EXISTS "Avatar images are publicly accessible" ON storage.objects;
CREATE POLICY "Avatar images are publicly accessible" ON storage.objects
    FOR SELECT USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;
CREATE POLICY "Authenticated users can upload avatars" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'avatars' AND
        auth.uid()::text = (storage.foldername(name))[1]
    );

DROP POLICY IF EXISTS "Users can update their own avatars" ON storage.objects;
CREATE POLICY "Users can update their own avatars" ON storage.objects
    FOR UPDATE USING (
        bucket_id = 'avatars' AND
        auth.uid()::text = (storage.foldername(name))[1]
    );

DROP POLICY IF EXISTS "Users can delete their own avatars" ON storage.objects;
CREATE POLICY "Users can delete their own avatars" ON storage.objects
    FOR DELETE USING (
        bucket_id = 'avatars' AND
        auth.uid()::text = (storage.foldername(name))[1]
    );

-- Storage policies for post-images
DROP POLICY IF EXISTS "Post images are publicly accessible" ON storage.objects;
CREATE POLICY "Post images are publicly accessible" ON storage.objects
    FOR SELECT USING (bucket_id = 'post-images');

DROP POLICY IF EXISTS "Users can upload post images" ON storage.objects;
CREATE POLICY "Users can upload post images" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'post-images' AND
        auth.uid()::text = (storage.foldername(name))[1]
    );

DROP POLICY IF EXISTS "Users can delete their post images" ON storage.objects;
CREATE POLICY "Users can delete their post images" ON storage.objects
    FOR DELETE USING (
        bucket_id = 'post-images' AND
        auth.uid()::text = (storage.foldername(name))[1]
    );


-- =============================================================================
-- SCHEMA COMPLETE
-- =============================================================================
SELECT 'Purpose App database schema created successfully!' as status;
