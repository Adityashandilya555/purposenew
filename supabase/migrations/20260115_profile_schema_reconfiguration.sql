-- ============================================================================
-- PROFILE SCHEMA RECONFIGURATION
-- ============================================================================
-- This migration drops the existing profiles table and recreates it with
-- a schema optimized for the new Telegram Mini App Profile UI.
--
-- KEY CONSTRAINT: Traits array is limited to exactly 3 items maximum.
-- This enforces the UI requirement where users can only select up to 3
-- characteristic traits (e.g., Passionate, Driven, Dynamic).
-- ============================================================================

-- ============================================================================
-- STEP 1: DESTRUCTIVE UPDATE - Drop existing tables with dependencies
-- ============================================================================
-- WARNING: This will DELETE all existing profile data!
-- Ensure you have backups before running in production.

-- Drop dependent tables that reference profiles
DROP TABLE IF EXISTS public.connections CASCADE;
DROP TABLE IF EXISTS public.contributor_points CASCADE;

-- Drop the existing profiles table
DROP TABLE IF EXISTS public.profiles CASCADE;

-- Drop existing triggers and functions
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- ============================================================================
-- STEP 2: CREATE NEW PROFILES TABLE
-- ============================================================================
-- Schema designed to match the new Profile UI components:
-- - ProfileTab.tsx (displays: name, year, traits, bio, avatar)
-- - EditSheet.tsx (edits: name, year, traits, about, image)

CREATE TABLE public.profiles (
    -- Primary key linked to Supabase Auth
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- User identity
    full_name TEXT,
    
    -- Academic year: '1st Year', '2nd Year', '3rd Year', '4th Year'
    year TEXT DEFAULT '1st Year',
    
    -- Role type (default for students)
    role TEXT DEFAULT 'Student',
    
    -- Bio/About section (limited to 250 characters)
    bio TEXT CHECK (char_length(bio) <= 250),
    
    -- ============================================================
    -- TRAITS ARRAY - Maximum 3 characteristics
    -- ============================================================
    -- This array stores the user's selected personality traits.
    -- Examples: 'Passionate', 'Driven', 'Dynamic', 'Creative'
    -- The CHECK constraint below enforces max 3 traits.
    -- The frontend implements FIFO rotation when selecting a 4th.
    traits TEXT[] DEFAULT '{}',
    
    -- Profile image URL (stored in Supabase Storage)
    avatar_url TEXT,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- STEP 3: STRICT CONSTRAINT - Maximum 3 Traits
-- ============================================================================
-- This constraint ensures data integrity at the database level.
-- Even if the frontend allows more selections, the database will reject them.
-- The "3 Characteristics" rule is a core business requirement.

ALTER TABLE public.profiles
ADD CONSTRAINT check_traits_length
CHECK (array_length(traits, 1) IS NULL OR array_length(traits, 1) <= 3);

-- Add comment explaining the constraint
COMMENT ON CONSTRAINT check_traits_length ON public.profiles IS 
'Enforces max 3 traits per profile. UI implements FIFO rotation when 4th is selected.';

-- ============================================================================
-- STEP 4: AUTOMATION - Auto-create profile on user signup
-- ============================================================================
-- This function is triggered automatically when a new user signs up.
-- It creates a profile with default values from the auth metadata.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (
        id,
        full_name,
        year,
        role,
        traits,
        created_at,
        updated_at
    ) VALUES (
        NEW.id,
        -- Try to get name from user metadata (set during signup)
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
        '1st Year',    -- Default year
        'Student',     -- Default role
        '{}',          -- Empty traits array
        NOW(),
        NOW()
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on auth.users table
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- STEP 5: SECURITY - Row Level Security Policies
-- ============================================================================
-- Enable RLS to protect profile data

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Policy 1: Anyone can view all profiles (public directory)
CREATE POLICY "Public profiles are viewable by everyone"
ON public.profiles
FOR SELECT
USING (true);

-- Policy 2: Users can insert their own profile (handled by trigger, but allowing manual)
CREATE POLICY "Users can insert their own profile"
ON public.profiles
FOR INSERT
WITH CHECK (auth.uid() = id);

-- Policy 3: Users can only update their own profile
CREATE POLICY "Users can update their own profile"
ON public.profiles
FOR UPDATE
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- Policy 4: Users can delete their own profile
CREATE POLICY "Users can delete their own profile"
ON public.profiles
FOR DELETE
USING (auth.uid() = id);

-- ============================================================================
-- INDEXES for performance
-- ============================================================================

CREATE INDEX idx_profiles_year ON public.profiles(year);
CREATE INDEX idx_profiles_created_at ON public.profiles(created_at DESC);

-- ============================================================================
-- GRANT PERMISSIONS
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON public.profiles TO anon, authenticated;

-- ============================================================================
-- VERIFICATION QUERY (run after migration)
-- ============================================================================
-- SELECT column_name, data_type, column_default, is_nullable
-- FROM information_schema.columns
-- WHERE table_name = 'profiles' AND table_schema = 'public';
