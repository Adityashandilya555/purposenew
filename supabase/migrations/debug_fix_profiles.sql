-- ============================================================================
-- DEBUG & FIX SCRIPT: Profile UPDATE Issues
-- ============================================================================
-- Run this in Supabase SQL Editor to diagnose and fix profile update issues
-- ============================================================================

-- STEP 1: Check if profiles table exists and has correct columns
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'profiles' AND table_schema = 'public';

-- STEP 2: Check current RLS policies on profiles table
SELECT 
    policyname, 
    permissive, 
    roles, 
    cmd, 
    qual, 
    with_check 
FROM pg_policies 
WHERE tablename = 'profiles';

-- STEP 3: Check if your user has a profile
-- Replace YOUR_USER_ID with actual user ID
-- SELECT * FROM public.profiles WHERE id = 'YOUR_USER_ID';

-- ============================================================================
-- FIX 1: Drop and recreate UPDATE policy with simpler syntax
-- ============================================================================

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

CREATE POLICY "Users can update own profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- ============================================================================
-- FIX 2: Ensure INSERT policy allows upserts
-- ============================================================================

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;

CREATE POLICY "Users can insert own profile"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (id = auth.uid());

-- ============================================================================
-- FIX 3: Grant explicit permissions
-- ============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT ON public.profiles TO anon;

-- ============================================================================
-- VERIFICATION: Test that policies are working
-- ============================================================================

-- After running, check policies again:
SELECT policyname, cmd, roles FROM pg_policies WHERE tablename = 'profiles';
