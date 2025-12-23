-- =============================================================================
-- MIGRATION: Add persona_id to room_messages for unified memory
-- =============================================================================
-- Run this migration to add persona source tracking to room messages.
-- This enables cross-room memory and context awareness.
-- =============================================================================

-- Add persona_id column to room_messages
ALTER TABLE public.room_messages 
ADD COLUMN IF NOT EXISTS persona_id text;

-- Create index for efficient persona-based queries
CREATE INDEX IF NOT EXISTS idx_room_messages_persona_id ON room_messages(persona_id);

-- Create index for user's messages across all rooms (for unified memory queries)
CREATE INDEX IF NOT EXISTS idx_room_messages_user_persona ON room_messages(user_id, persona_id);

-- =============================================================================
-- Function: Get cross-room memory for a user
-- Returns recent messages from other rooms to inject as context
-- =============================================================================
CREATE OR REPLACE FUNCTION get_cross_room_memory(
    p_user_id uuid,
    p_current_room_id uuid,
    p_limit integer DEFAULT 10
)
RETURNS TABLE (
    room_id uuid,
    room_name text,
    persona_id text,
    role text,
    content text,
    created_at timestamp with time zone
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        rm.room_id,
        pr.name as room_name,
        rm.persona_id,
        rm.role,
        rm.content,
        rm.created_at
    FROM room_messages rm
    JOIN purpose_rooms pr ON rm.room_id = pr.id
    WHERE rm.user_id = p_user_id
        AND rm.room_id != p_current_room_id
        AND rm.role IN ('user', 'assistant')
    ORDER BY rm.created_at DESC
    LIMIT p_limit;
END;
$$;

SELECT 'Migration complete: persona_id column and cross-room memory function added' as status;
