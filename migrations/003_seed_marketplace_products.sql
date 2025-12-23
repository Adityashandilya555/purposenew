-- =========================================================
-- Migration: Seed Marketplace Products
-- Adds sample products for testing the marketplace
-- =========================================================

-- 1. N8N Workflow Products
INSERT INTO marketplace_products (
    name, description, short_description, category, tags, status,
    pricing_type, price, currency, featured, thumbnail_url, average_rating, review_count
) VALUES
(
    'LinkedIn Job Alert Automation',
    'Automatically monitors LinkedIn for new job postings matching your criteria and sends daily digest emails. Includes filtering by company size, location, and remote options. Perfect for passive job seekers who want to stay informed without constant browsing.',
    'Auto-monitor LinkedIn jobs and get daily email digests',
    'n8n_workflow',
    ARRAY['jobs', 'linkedin', 'automation', 'career', 'email'],
    'approved',
    'one_time',
    499,
    'INR',
    true,
    'https://images.unsplash.com/photo-1611532736597-de2d4265fba3?w=400',
    4.5,
    12
),
(
    'Resume Analyzer Bot',
    'AI-powered resume analysis workflow. Upload any resume and get detailed feedback on formatting, keyword optimization, ATS compatibility, and improvement suggestions. Uses GPT-4 for intelligent analysis and returns structured JSON results.',
    'AI resume analysis with keyword and ATS optimization',
    'n8n_workflow',
    ARRAY['resume', 'ai', 'career', 'analysis', 'gpt'],
    'approved',
    'pay_per_use',
    10,
    'INR',
    true,
    'https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=400',
    4.8,
    28
),
(
    'Weekly Newsletter Generator',
    'Curates content from RSS feeds, Twitter, and news APIs to automatically generate a weekly newsletter. Includes AI summarization, categorization, and Mailchimp integration for sending.',
    'Auto-curate and send weekly newsletters from your sources',
    'n8n_workflow',
    ARRAY['newsletter', 'content', 'automation', 'email', 'marketing'],
    'approved',
    'one_time',
    799,
    'INR',
    false,
    'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=400',
    4.2,
    8
);

-- 2. AI Agent Products
INSERT INTO marketplace_products (
    name, description, short_description, category, tags, status,
    pricing_type, price, currency, featured, thumbnail_url, average_rating, review_count
) VALUES
(
    'Career Path Advisor AI',
    'Personal AI career counselor trained on thousands of career trajectories. Ask about industry transitions, skill gaps, salary negotiations, and get personalized advice based on your background. Integrates with your Purpose profile for context.',
    'AI mentor for career decisions and transitions',
    'ai_agent',
    ARRAY['career', 'ai', 'mentor', 'advice', 'coaching'],
    'approved',
    'subscription',
    299,
    'INR',
    true,
    'https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=400',
    4.7,
    45
),
(
    'Study Buddy AI',
    'AI tutor that adapts to your learning style. Explains concepts, creates practice problems, tracks your progress, and identifies knowledge gaps. Supports multiple subjects from programming to philosophy.',
    'Adaptive AI tutor for all subjects',
    'ai_agent',
    ARRAY['study', 'ai', 'tutor', 'learning', 'education'],
    'approved',
    'subscription',
    199,
    'INR',
    false,
    'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400',
    4.4,
    32
);

-- 3. Template/Prompt Library Products
INSERT INTO marketplace_products (
    name, description, short_description, category, tags, status,
    pricing_type, price, currency, featured, thumbnail_url, average_rating, review_count
) VALUES
(
    'Job Interview Prep Kit',
    'Collection of 200+ curated interview questions with sample answers for tech, consulting, finance, and startup roles. Includes behavioral (STAR method), technical, and case study formats. PDF + Notion template included.',
    '200+ interview questions with expert answers',
    'prompt_library',
    ARRAY['interview', 'career', 'preparation', 'questions', 'tech'],
    'approved',
    'one_time',
    299,
    'INR',
    true,
    'https://images.unsplash.com/photo-1565688534245-05d6b5be184a?w=400',
    4.6,
    67
),
(
    'ChatGPT Prompt Templates for Students',
    'Over 100 optimized prompts for academic use: essay structuring, research assistance, study planning, concept explanations, and exam prep. Includes prompt engineering tips to get better results.',
    '100+ academic prompts for ChatGPT power users',
    'prompt_library',
    ARRAY['chatgpt', 'prompts', 'academic', 'study', 'ai'],
    'approved',
    'one_time',
    149,
    'INR',
    false,
    'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=400',
    4.3,
    89
),
(
    'Notion Finance Dashboard Template',
    'Complete personal finance management system in Notion. Track income, expenses, investments, and savings goals. Includes budget tracker, net worth calculator, and subscription manager. Mobile-friendly.',
    'All-in-one Notion template for personal finance',
    'template',
    ARRAY['notion', 'finance', 'budget', 'template', 'productivity'],
    'approved',
    'one_time',
    399,
    'INR',
    true,
    'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=400',
    4.9,
    112
);

-- 4. Course Products
INSERT INTO marketplace_products (
    name, description, short_description, category, tags, status,
    pricing_type, price, currency, featured, thumbnail_url, average_rating, review_count
) VALUES
(
    'AI Side Hustle Masterclass',
    'Learn to build and monetize AI-powered tools as a solopreneur. Covers idea validation, MVP development with no-code tools, pricing strategies, and marketing. 8 modules with practical exercises and case studies.',
    'Build AI side hustles with no-code tools',
    'course',
    ARRAY['ai', 'startup', 'nocode', 'business', 'course'],
    'approved',
    'one_time',
    2499,
    'INR',
    true,
    'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=400',
    4.7,
    156
),
(
    'Freelance Cold Emailing System',
    'The exact system used to land $100k+ in freelance projects through cold email. Templates, follow-up sequences, prospecting techniques, and CRM setup guide. Includes 30+ real email examples that worked.',
    'Proven cold email system for freelancers',
    'course',
    ARRAY['freelance', 'email', 'sales', 'business', 'marketing'],
    'approved',
    'one_time',
    999,
    'INR',
    false,
    'https://images.unsplash.com/photo-1516387938699-a93567ec168e?w=400',
    4.5,
    78
);

-- 5. Free Products (Lead Magnets)
INSERT INTO marketplace_products (
    name, description, short_description, category, tags, status,
    pricing_type, price, currency, featured, thumbnail_url, average_rating, review_count
) VALUES
(
    'Startup Idea Validation Checklist',
    'Free 15-point checklist to validate your startup idea before building. Covers market research, competitor analysis, pricing validation, and customer discovery. PDF format.',
    'Free checklist to validate startup ideas',
    'guide',
    ARRAY['startup', 'validation', 'free', 'checklist', 'business'],
    'approved',
    'free',
    0,
    'INR',
    false,
    'https://images.unsplash.com/photo-1559136555-9303baea8ebd?w=400',
    4.1,
    234
),
(
    'Remote Work Setup Guide',
    'Free guide to setting up an effective remote work environment. Covers ergonomics, productivity software, communication tools, and work-life balance tips. Perfect for new remote workers.',
    'Free guide for remote work productivity',
    'guide',
    ARRAY['remote', 'productivity', 'free', 'guide', 'work'],
    'approved',
    'free',
    0,
    'INR',
    false,
    'https://images.unsplash.com/photo-1585974738771-84483dd9f89f?w=400',
    4.0,
    189
);

-- Done!
SELECT 'Marketplace seeded with 12 sample products!' as status;
