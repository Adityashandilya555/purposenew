-- Migration: Add RPC function to link strings to threads
-- This function uses SECURITY DEFINER to bypass RLS, allowing the system
-- to link any user's string to a thread during clustering.

-- Function to link a string to a thread (used during clustering)
CREATE OR REPLACE FUNCTION link_string_to_thread(
    p_string_id UUID,
    p_thread_room_id UUID
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Update the string's thread_room_id
    UPDATE strings
    SET thread_room_id = p_thread_room_id
    WHERE id = p_string_id;
    
    -- Also update the thread's string_count
    UPDATE thread_rooms
    SET string_count = (
        SELECT COUNT(*) FROM strings WHERE thread_room_id = p_thread_room_id
    )
    WHERE id = p_thread_room_id;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION link_string_to_thread(UUID, UUID) TO authenticated;

-- Add comment
COMMENT ON FUNCTION link_string_to_thread IS 'Links a string to a thread, bypassing RLS for clustering. Updates both the string and thread count.';
