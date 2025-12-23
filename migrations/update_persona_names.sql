-- Purpose AI Prompt Overhaul - Persona Name Migration
-- Updates persona display names from descriptive to human names

-- Migration: Update persona names to human names
UPDATE personas SET name = 'Priya' WHERE persona_id = 'career_compass';
UPDATE personas SET name = 'Marcus' WHERE persona_id = 'academic_ally';
UPDATE personas SET name = 'Aisha' WHERE persona_id = 'relationship_realist';
UPDATE personas SET name = 'Javi' WHERE persona_id = 'fitness_forge';
UPDATE personas SET name = 'Nadia' WHERE persona_id = 'money_mentor';
UPDATE personas SET name = 'Sage' WHERE persona_id = 'mental_clarity';
UPDATE personas SET name = 'Zain' WHERE persona_id = 'startup_spark';
UPDATE personas SET name = 'Luna' WHERE persona_id = 'creative_catalyst';
UPDATE personas SET name = 'Dev' WHERE persona_id = 'tech_tutor';

-- Update descriptions to match new focus areas
UPDATE personas SET description = 'Work identity, job decisions, professional direction' WHERE persona_id = 'career_compass';
UPDATE personas SET description = 'Learning struggles, academic pressure, grades' WHERE persona_id = 'academic_ally';
UPDATE personas SET description = 'Romantic relationships, family dynamics, friendships, loneliness' WHERE persona_id = 'relationship_realist';
UPDATE personas SET description = 'Body image, exercise habits, health goals' WHERE persona_id = 'fitness_forge';
UPDATE personas SET description = 'Financial stress, spending patterns, money avoidance' WHERE persona_id = 'money_mentor';
UPDATE personas SET description = 'Emotional overwhelm, anxiety patterns, feeling stuck' WHERE persona_id = 'mental_clarity';
UPDATE personas SET description = 'Building something, side projects, entrepreneurship, execution' WHERE persona_id = 'startup_spark';
UPDATE personas SET description = 'Creative blocks, sharing work, artistic identity' WHERE persona_id = 'creative_catalyst';
UPDATE personas SET description = 'Coding struggles, learning programming, tech impostor syndrome' WHERE persona_id = 'tech_tutor';
