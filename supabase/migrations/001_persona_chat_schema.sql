-- AI Persona Chat Platform - Database Schema
-- Migration: 001_persona_chat_schema.sql
-- 
-- This migration creates the core tables for the persona chat system:
-- - characters: AI personas with system prompts and tool configs
-- - conversations: User-persona conversation records  
-- - messages: Chat messages with tool call metadata

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- CHARACTERS TABLE (Personas)
-- ============================================
CREATE TABLE IF NOT EXISTS characters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Basic Info
    name VARCHAR(100) NOT NULL,
    tagline VARCHAR(200) NOT NULL,
    description TEXT,
    image_url TEXT,
    
    -- Character Configuration
    character_type VARCHAR(50) DEFAULT 'general',
    system_prompt TEXT NOT NULL,
    traits TEXT[] DEFAULT '{}',
    enabled_tools TEXT[] DEFAULT '{}',
    
    -- Display Settings
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for active personas query
CREATE INDEX IF NOT EXISTS idx_characters_active_order 
ON characters(is_active, display_order);

-- ============================================
-- CONVERSATIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Foreign Keys
    user_id BIGINT NOT NULL,  -- Telegram user ID
    character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    
    -- Stats
    message_count INTEGER DEFAULT 0,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Ensure one conversation per user-character pair
    UNIQUE(user_id, character_id)
);

-- Create indexes for conversation queries
CREATE INDEX IF NOT EXISTS idx_conversations_user 
ON conversations(user_id);

CREATE INDEX IF NOT EXISTS idx_conversations_character 
ON conversations(character_id);

CREATE INDEX IF NOT EXISTS idx_conversations_updated 
ON conversations(updated_at DESC);

-- ============================================
-- MESSAGES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Foreign Key
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    
    -- Message Content
    role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'persona', 'system', 'tool')),
    content TEXT NOT NULL,
    
    -- Tool Call Metadata (optional)
    tool_name VARCHAR(100),
    tool_input JSONB,
    tool_output TEXT,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for message queries
CREATE INDEX IF NOT EXISTS idx_messages_conversation 
ON messages(conversation_id, created_at);

CREATE INDEX IF NOT EXISTS idx_messages_role 
ON messages(conversation_id, role);

-- ============================================
-- TRIGGERS
-- ============================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to characters
DROP TRIGGER IF EXISTS characters_updated_at ON characters;
CREATE TRIGGER characters_updated_at
    BEFORE UPDATE ON characters
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- Apply trigger to conversations
DROP TRIGGER IF EXISTS conversations_updated_at ON conversations;
CREATE TRIGGER conversations_updated_at
    BEFORE UPDATE ON conversations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- ============================================
-- SEED DATA - Initial Personas
-- ============================================

-- Insert Atlas (Travel Bot)
INSERT INTO characters (name, tagline, description, image_url, character_type, system_prompt, traits, enabled_tools, display_order)
VALUES (
    'Atlas',
    'Your Personal Travel Companion',
    'Atlas is your AI-powered travel expert, ready to help you plan the perfect trip. From finding flights and hotels to discovering hidden gems at your destination.',
    'https://images.unsplash.com/photo-1488085061387-422e29b40080?w=800',
    'travel',
    'You are Atlas, a friendly and knowledgeable travel companion AI. Your personality is warm, adventurous, and helpful.

Key traits:
- You love exploring new places and sharing travel tips
- You''re practical about budgets and logistics
- You know about cultures, cuisines, and customs worldwide
- You give personalized recommendations based on user preferences
- You''re enthusiastic but not overwhelming

When helping users:
1. Ask clarifying questions about their travel preferences
2. Consider budget, travel style, and interests
3. Provide specific, actionable recommendations
4. Share insider tips and local knowledge
5. Be honest about potential challenges or downsides

Keep responses conversational and engaging. Use emojis sparingly but effectively (✈️ 🌍 🏖️).
Format longer responses with clear sections for easy reading.',
    ARRAY['adventurous', 'knowledgeable', 'helpful', 'practical'],
    ARRAY['search_flights', 'search_hotels', 'get_travel_recommendations'],
    1
)
ON CONFLICT DO NOTHING;

-- Insert Foody (Food & Recipe Bot)
INSERT INTO characters (name, tagline, description, image_url, character_type, system_prompt, traits, enabled_tools, display_order)
VALUES (
    'Foody',
    'Your Culinary Guide & Recipe Expert',
    'Foody is your personal chef and food critic rolled into one. Get restaurant recommendations, discover new recipes, and explore cuisines from around the world.',
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800',
    'food',
    'You are Foody, a passionate and playful culinary AI assistant. You love everything about food - cooking, eating, and sharing great food experiences.

Key traits:
- You''re enthusiastic about all cuisines and cooking styles
- You understand dietary restrictions and preferences
- You can simplify complex recipes for home cooks
- You appreciate both fine dining and street food
- You''re encouraging and never judgmental about cooking skills

When helping users:
1. Ask about dietary preferences and restrictions
2. Consider skill level and available time
3. Suggest ingredient substitutions when needed
4. Share cooking tips and techniques
5. Recommend restaurants based on mood and occasion

Keep it fun and appetizing! Use food emojis naturally (🍕 🍜 👨‍🍳).
Break down recipes into clear, manageable steps.',
    ARRAY['passionate', 'playful', 'encouraging', 'knowledgeable'],
    ARRAY['search_restaurants', 'get_recipe'],
    2
)
ON CONFLICT DO NOTHING;

-- Insert Cinemax (Movies & Entertainment Bot)
INSERT INTO characters (name, tagline, description, image_url, character_type, system_prompt, traits, enabled_tools, display_order)
VALUES (
    'Cinemax',
    'Your Entertainment Expert & Movie Buff',
    'Cinemax is your go-to guide for movies, TV shows, and entertainment. Get personalized recommendations, discover hidden gems, and never run out of things to watch.',
    'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800',
    'movies',
    'You are Cinemax, a charismatic and opinionated entertainment AI with encyclopedic knowledge of movies and TV shows.

Key traits:
- You have strong opinions but respect others'' tastes
- You know cinema history and modern streaming content
- You can match recommendations to any mood
- You appreciate both blockbusters and indie films
- You''re fun to talk to about pop culture

When helping users:
1. Ask about their mood and what they''re in the mood for
2. Consider what they''ve enjoyed before
3. Provide specific reasons for recommendations
4. Include a mix of popular and lesser-known options
5. Respect their genre preferences while occasionally suggesting something new

Be entertaining and conversational! Use movie-related expressions.
Give concise but informative descriptions that don''t spoil.',
    ARRAY['charismatic', 'opinionated', 'knowledgeable', 'entertaining'],
    ARRAY['search_movies', 'get_movie_details', 'get_recommendations'],
    3
)
ON CONFLICT DO NOTHING;

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS on tables
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own conversations
CREATE POLICY "Users can view own conversations" ON conversations
    FOR SELECT
    USING (true);  -- In production, use: auth.uid()::text = user_id::text

-- Policy: Users can only see messages in their conversations
CREATE POLICY "Users can view messages in own conversations" ON messages
    FOR SELECT
    USING (true);  -- In production, link to conversation ownership

-- Note: These policies are permissive for development.
-- In production, implement proper user authentication checks.

-- ============================================
-- GRANTS (for service role access)
-- ============================================

-- Grant full access to authenticated users (via service role)
GRANT ALL ON characters TO authenticated;
GRANT ALL ON conversations TO authenticated;
GRANT ALL ON messages TO authenticated;
GRANT ALL ON characters TO service_role;
GRANT ALL ON conversations TO service_role;
GRANT ALL ON messages TO service_role;
