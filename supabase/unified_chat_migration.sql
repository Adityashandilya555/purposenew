-- Unified Chat Architecture Migration
-- Adds persona tracking to messages and user unlocked personas table

-- 1. Add persona_id column to room_messages (already exists in your schema, so skip if exists)
-- The column persona_id already exists based on your schema dump

-- 2. Create user_unlocked_personas table
CREATE TABLE IF NOT EXISTS user_unlocked_personas (
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    persona_id TEXT NOT NULL,
    unlocked_at TIMESTAMPTZ DEFAULT now(),
    PRIMARY KEY (user_id, persona_id)
);

-- 3. Enable RLS
ALTER TABLE user_unlocked_personas ENABLE ROW LEVEL SECURITY;

-- 4. Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Users can view own unlocked personas" ON user_unlocked_personas;
DROP POLICY IF EXISTS "Users can unlock personas" ON user_unlocked_personas;
DROP POLICY IF EXISTS "Users can reset unlocked personas" ON user_unlocked_personas;

-- 5. Create RLS policies
CREATE POLICY "Users can view own unlocked personas"
    ON user_unlocked_personas FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can unlock personas"
    ON user_unlocked_personas FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can reset unlocked personas"
    ON user_unlocked_personas FOR DELETE
    USING (auth.uid() = user_id);

-- 6. Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_unlocked_personas_user_id 
    ON user_unlocked_personas(user_id);

-- 7. Grant access to authenticated users
GRANT SELECT, INSERT, DELETE ON user_unlocked_personas TO authenticated;
