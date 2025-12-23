# Thread Creation System - Implementation Plan

> **Goal**: Auto-generate thread rooms from semantically similar strings using AI embeddings + clustering

---

## Architecture Overview

```mermaid
flowchart TD
    A[String Created] --> B[Generate Embedding<br/>Gemini text-embedding-004]
    B --> C[Extract Hashtags<br/>Gemini Flash]
    C --> D[Store in Supabase<br/>pgvector + hashtags]
    D --> E{Batch Job<br/>Daily/Weekly}
    E --> F[Cluster by Hashtags First]
    F --> G[Refine by Embedding Similarity]
    G --> H{Cluster Size ≥ 5?}
    H -->|Yes| I[Create Thread Room]
    H -->|No| J[Keep Unclustered]
    I --> K[Generate Thread Title<br/>Gemini Flash]
    K --> L[Assign Strings to Thread]
```

---

## Phase 1: Database Schema

### 1.1 Enable pgvector Extension

```sql
-- Run in Supabase SQL Editor (one-time setup)
CREATE EXTENSION IF NOT EXISTS vector;
```

### 1.2 Update Strings Table

```sql
-- Add embedding and hashtags columns to strings table
ALTER TABLE strings 
ADD COLUMN IF NOT EXISTS embedding vector(768),
ADD COLUMN IF NOT EXISTS hashtags TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS thread_room_id UUID;

-- Create HNSW index (works immediately, no training needed)
CREATE INDEX IF NOT EXISTS idx_strings_embedding 
ON strings USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- Create GIN index for hashtag search
CREATE INDEX IF NOT EXISTS idx_strings_hashtags 
ON strings USING GIN(hashtags);

-- Comments
COMMENT ON COLUMN strings.embedding IS '768-dimensional vector from Gemini text-embedding-004';
COMMENT ON COLUMN strings.hashtags IS 'AI-extracted topic hashtags for clustering';
```

### 1.3 Create Thread Rooms Table

```sql
CREATE TABLE IF NOT EXISTS thread_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parent_room_id UUID REFERENCES purpose_rooms(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    primary_hashtags TEXT[] DEFAULT '{}',
    string_count INT DEFAULT 0,
    cluster_id INT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT thread_rooms_title_length CHECK (char_length(title) >= 3 AND char_length(title) <= 100)
);

-- Add foreign key to strings
ALTER TABLE strings 
ADD CONSTRAINT fk_strings_thread_room 
FOREIGN KEY (thread_room_id) REFERENCES thread_rooms(id) ON DELETE SET NULL;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_thread_rooms_parent ON thread_rooms(parent_room_id);
CREATE INDEX IF NOT EXISTS idx_thread_rooms_created ON thread_rooms(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_strings_thread_room ON strings(thread_room_id);

-- Comments
COMMENT ON TABLE thread_rooms IS 'Auto-generated thread rooms from clustered strings';
COMMENT ON COLUMN thread_rooms.primary_hashtags IS 'Dominant hashtags that formed this thread';
COMMENT ON COLUMN thread_rooms.cluster_id IS 'Internal tracking ID for the cluster that created this thread';
```

### 1.4 Row Level Security

```sql
-- Enable RLS
ALTER TABLE thread_rooms ENABLE ROW LEVEL SECURITY;

-- Everyone can view thread rooms
CREATE POLICY "Thread rooms are viewable by everyone" ON thread_rooms
    FOR SELECT USING (true);

-- Only backend/system can create/update thread rooms
CREATE POLICY "Service role can manage thread rooms" ON thread_rooms
    FOR ALL USING (auth.role() = 'service_role');
```

### 1.5 Postgres Functions

```sql
-- Function to find similar strings by embedding
CREATE OR REPLACE FUNCTION match_strings(
    query_string_id UUID,
    match_threshold FLOAT DEFAULT 0.75,
    match_count INT DEFAULT 10
)
RETURNS TABLE (
    id UUID,
    content TEXT,
    hashtags TEXT[],
    similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        s.id,
        s.content,
        s.hashtags,
        1 - (s.embedding <=> q.embedding) AS similarity
    FROM strings s
    CROSS JOIN (SELECT embedding FROM strings WHERE strings.id = query_string_id) q
    WHERE s.id != query_string_id
        AND s.embedding IS NOT NULL
        AND 1 - (s.embedding <=> q.embedding) > match_threshold
    ORDER BY s.embedding <=> q.embedding
    LIMIT match_count;
END;
$$;

-- Function to find strings by hashtag with similarity
CREATE OR REPLACE FUNCTION find_strings_by_hashtag(
    target_hashtag TEXT,
    room_id UUID DEFAULT NULL,
    result_limit INT DEFAULT 50
)
RETURNS TABLE (
    id UUID,
    content TEXT,
    hashtags TEXT[],
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        s.id,
        s.content,
        s.hashtags,
        s.created_at
    FROM strings s
    WHERE target_hashtag = ANY(s.hashtags)
        AND (room_id IS NULL OR s.room_id = room_id)
        AND s.thread_room_id IS NULL
    ORDER BY s.created_at DESC
    LIMIT result_limit;
END;
$$;

-- Function to update thread string count
CREATE OR REPLACE FUNCTION update_thread_string_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        -- Decrement old thread count
        IF OLD.thread_room_id IS NOT NULL AND OLD.thread_room_id != NEW.thread_room_id THEN
            UPDATE thread_rooms 
            SET string_count = string_count - 1,
                updated_at = NOW()
            WHERE id = OLD.thread_room_id;
        END IF;
        
        -- Increment new thread count
        IF NEW.thread_room_id IS NOT NULL AND (OLD.thread_room_id IS NULL OR OLD.thread_room_id != NEW.thread_room_id) THEN
            UPDATE thread_rooms 
            SET string_count = string_count + 1,
                updated_at = NOW()
            WHERE id = NEW.thread_room_id;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_thread_count
AFTER UPDATE OF thread_room_id ON strings
FOR EACH ROW
EXECUTE FUNCTION update_thread_string_count();
```

---

## Phase 2: TypeScript Services

### 2.1 Embedding Service

Create `src/lib/services/embeddingService.ts`:

```typescript
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY);

/**
 * Generate embedding for text content using Gemini
 * Uses text-embedding-004 model (768 dimensions)
 * Free tier: 1,500 requests/day
 */
export async function generateEmbedding(content: string): Promise<number[]> {
  try {
    const model = genAI.getGenerativeModel({ model: "text-embedding-004" });
    const result = await model.embedContent(content);
    return result.embedding.values;
  } catch (error) {
    console.error("Error generating embedding:", error);
    throw error;
  }
}

/**
 * Extract relevant hashtags from content using Gemini
 */
export async function extractHashtags(content: string): Promise<string[]> {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });
    
    const prompt = `Extract 2-5 relevant topic hashtags from this text. 
Return ONLY a JSON array of lowercase hashtags without the # symbol.
Example output: ["entrepreneurship", "work-life-balance", "burnout"]

Text: "${content}"

JSON array:`;

    const result = await model.generateContent(prompt);
    const response = result.response.text().trim();
    
    // Parse JSON array from response
    const jsonMatch = response.match(/\[.*\]/s);
    if (jsonMatch) {
      const hashtags = JSON.parse(jsonMatch[0]);
      return hashtags.map((tag: string) => 
        tag.toLowerCase().replace(/[^a-z0-9-]/g, '')
      ).filter((tag: string) => tag.length > 0);
    }
    
    return [];
  } catch (error) {
    console.error("Error extracting hashtags:", error);
    return [];
  }
}

/**
 * Generate a thread title based on sample strings
 */
export async function generateThreadTitle(sampleContents: string[]): Promise<string> {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });
    
    const prompt = `These user posts discuss similar topics:

${sampleContents.slice(0, 3).map((c, i) => `${i + 1}. "${c.slice(0, 200)}..."`).join('\n')}

Generate a concise, engaging thread title (5-8 words) that captures the common theme.
Return ONLY the title, no quotes or explanation.`;

    const result = await model.generateContent(prompt);
    return result.response.text().trim().replace(/^["']|["']$/g, '');
  } catch (error) {
    console.error("Error generating thread title:", error);
    return "Community Discussion";
  }
}
```

### 2.2 Updated Strings Service

Update `src/lib/services/stringsService.ts`:

```typescript
import { supabase } from '../supabase';
import { generateEmbedding, extractHashtags } from './embeddingService';

interface CreateStringInput {
  title: string;
  content: string;
  roomId?: string;
  userId: string;
}

/**
 * Create a new string with embedding and hashtags
 */
export async function createString(input: CreateStringInput) {
  const { title, content, roomId, userId } = input;
  
  // Generate embedding and extract hashtags in parallel
  const [embedding, hashtags] = await Promise.all([
    generateEmbedding(`${title}\n${content}`),
    extractHashtags(content)
  ]);
  
  const { data, error } = await supabase
    .from('strings')
    .insert({
      title,
      content,
      room_id: roomId,
      user_id: userId,
      embedding,
      hashtags,
    })
    .select(`
      *,
      profiles:user_id (id, full_name, avatar_url)
    `)
    .single();
    
  if (error) throw error;
  return data;
}

/**
 * Find strings similar to a given string
 */
export async function findSimilarStrings(stringId: string, threshold = 0.75, limit = 10) {
  const { data, error } = await supabase.rpc('match_strings', {
    query_string_id: stringId,
    match_threshold: threshold,
    match_count: limit
  });
  
  if (error) throw error;
  return data;
}

/**
 * Get strings grouped by hashtag (for thread preview)
 */
export async function getStringsByHashtag(hashtag: string, roomId?: string) {
  const { data, error } = await supabase.rpc('find_strings_by_hashtag', {
    target_hashtag: hashtag,
    room_id: roomId || null,
    result_limit: 50
  });
  
  if (error) throw error;
  return data;
}

/**
 * Get unclustered strings for batch processing
 */
export async function getUnclusteredStrings(roomId?: string) {
  let query = supabase
    .from('strings')
    .select('id, title, content, hashtags, embedding')
    .is('thread_room_id', null)
    .not('embedding', 'is', null);
    
  if (roomId) {
    query = query.eq('room_id', roomId);
  }
  
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
```

### 2.3 Thread Rooms Service

Create `src/lib/services/threadService.ts`:

```typescript
import { supabase } from '../supabase';
import { generateThreadTitle } from './embeddingService';

interface ThreadRoom {
  id: string;
  parent_room_id: string;
  title: string;
  description?: string;
  primary_hashtags: string[];
  string_count: number;
  created_at: string;
}

/**
 * Get all thread rooms for a purpose room
 */
export async function getThreadRooms(parentRoomId: string): Promise<ThreadRoom[]> {
  const { data, error } = await supabase
    .from('thread_rooms')
    .select('*')
    .eq('parent_room_id', parentRoomId)
    .order('string_count', { ascending: false });
    
  if (error) throw error;
  return data || [];
}

/**
 * Get strings in a specific thread room
 */
export async function getThreadStrings(threadRoomId: string) {
  const { data, error } = await supabase
    .from('strings')
    .select(`
      *,
      profiles:user_id (id, full_name, avatar_url)
    `)
    .eq('thread_room_id', threadRoomId)
    .order('created_at', { ascending: false });
    
  if (error) throw error;
  return data || [];
}

/**
 * Create a new thread room (called by clustering job)
 */
export async function createThreadRoom(
  parentRoomId: string,
  title: string,
  primaryHashtags: string[],
  description?: string,
  clusterId?: number
): Promise<ThreadRoom> {
  const { data, error } = await supabase
    .from('thread_rooms')
    .insert({
      parent_room_id: parentRoomId,
      title,
      description,
      primary_hashtags: primaryHashtags,
      cluster_id: clusterId,
    })
    .select()
    .single();
    
  if (error) throw error;
  return data;
}

/**
 * Assign strings to a thread room
 */
export async function assignStringsToThread(stringIds: string[], threadRoomId: string) {
  const { error } = await supabase
    .from('strings')
    .update({ thread_room_id: threadRoomId })
    .in('id', stringIds);
    
  if (error) throw error;
}

/**
 * Manual thread creation from similar strings
 */
export async function createThreadFromStrings(
  stringIds: string[],
  parentRoomId: string,
  customTitle?: string
): Promise<ThreadRoom> {
  // Get string contents for title generation
  const { data: strings } = await supabase
    .from('strings')
    .select('content, hashtags')
    .in('id', stringIds);
    
  if (!strings || strings.length === 0) {
    throw new Error('No strings found');
  }
  
  // Generate title if not provided
  const title = customTitle || await generateThreadTitle(strings.map(s => s.content));
  
  // Extract common hashtags
  const hashtagCounts: Record<string, number> = {};
  strings.forEach(s => {
    (s.hashtags || []).forEach((tag: string) => {
      hashtagCounts[tag] = (hashtagCounts[tag] || 0) + 1;
    });
  });
  
  const primaryHashtags = Object.entries(hashtagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([tag]) => tag);
  
  // Create thread room
  const threadRoom = await createThreadRoom(parentRoomId, title, primaryHashtags);
  
  // Assign strings
  await assignStringsToThread(stringIds, threadRoom.id);
  
  return threadRoom;
}
```

---

## Phase 3: Clustering Job

### Option A: Supabase Edge Function (Recommended)

Create `supabase/functions/cluster-strings/index.ts`:

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { room_id } = await req.json();

    // Step 1: Get unclustered strings
    let query = supabase
      .from("strings")
      .select("id, content, hashtags, embedding, room_id")
      .is("thread_room_id", null)
      .not("embedding", "is", null);

    if (room_id) {
      query = query.eq("room_id", room_id);
    }

    const { data: strings, error: fetchError } = await query;
    if (fetchError) throw fetchError;

    if (!strings || strings.length < 5) {
      return new Response(
        JSON.stringify({ message: "Not enough strings to cluster", count: strings?.length || 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Step 2: Group by hashtags first (cheap clustering)
    const hashtagGroups: Record<string, typeof strings> = {};
    
    for (const str of strings) {
      if (str.hashtags && str.hashtags.length > 0) {
        // Use primary hashtag as group key
        const primaryTag = str.hashtags[0];
        if (!hashtagGroups[primaryTag]) {
          hashtagGroups[primaryTag] = [];
        }
        hashtagGroups[primaryTag].push(str);
      }
    }

    // Step 3: Create threads for groups with 5+ strings
    const createdThreads = [];
    
    for (const [hashtag, groupStrings] of Object.entries(hashtagGroups)) {
      if (groupStrings.length >= 5) {
        // Generate thread title using Gemini
        const sampleContent = groupStrings.slice(0, 3).map(s => s.content.slice(0, 200)).join("\n\n");
        
        const geminiResponse = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${Deno.env.get("GEMINI_API_KEY")}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{
                parts: [{
                  text: `These posts share a common theme:\n\n${sampleContent}\n\nGenerate a 5-8 word thread title. Return ONLY the title.`
                }]
              }]
            })
          }
        );

        const geminiData = await geminiResponse.json();
        const title = geminiData.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 
                      `${hashtag.charAt(0).toUpperCase() + hashtag.slice(1)} Discussion`;

        // Create thread room
        const parentRoomId = groupStrings[0].room_id;
        const { data: thread, error: threadError } = await supabase
          .from("thread_rooms")
          .insert({
            parent_room_id: parentRoomId,
            title,
            primary_hashtags: [hashtag],
            string_count: groupStrings.length,
          })
          .select()
          .single();

        if (threadError) {
          console.error("Error creating thread:", threadError);
          continue;
        }

        // Assign strings to thread
        const stringIds = groupStrings.map(s => s.id);
        await supabase
          .from("strings")
          .update({ thread_room_id: thread.id })
          .in("id", stringIds);

        createdThreads.push({ id: thread.id, title, stringCount: groupStrings.length });
      }
    }

    return new Response(
      JSON.stringify({ 
        message: "Clustering complete", 
        threadsCreated: createdThreads.length,
        threads: createdThreads 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Clustering error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
```

### Option B: GitHub Actions (Alternative)

Create `.github/workflows/cluster-strings.yml`:

```yaml
name: Cluster Strings into Threads

on:
  schedule:
    - cron: '0 0 * * *'  # Run daily at midnight UTC
  workflow_dispatch:  # Allow manual trigger

jobs:
  cluster:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.11'
          
      - name: Install dependencies
        run: |
          pip install supabase google-generativeai numpy scikit-learn hdbscan
          
      - name: Run clustering job
        env:
          SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          SUPABASE_KEY: ${{ secrets.SUPABASE_SERVICE_KEY }}
          GEMINI_API_KEY: ${{ secrets.GEMINI_API_KEY }}
        run: python scripts/cluster_strings.py
```

Create `scripts/cluster_strings.py`:

```python
import os
import numpy as np
from supabase import create_client
from hdbscan import HDBSCAN
import google.generativeai as genai

# Initialize clients
supabase = create_client(
    os.environ['SUPABASE_URL'],
    os.environ['SUPABASE_KEY']
)
genai.configure(api_key=os.environ['GEMINI_API_KEY'])

def run_clustering():
    # Fetch unclustered strings with embeddings
    response = supabase.table('strings')\
        .select('id, content, hashtags, embedding, room_id')\
        .is_('thread_room_id', 'null')\
        .not_.is_('embedding', 'null')\
        .execute()
    
    strings = response.data
    if len(strings) < 5:
        print(f"Not enough strings to cluster: {len(strings)}")
        return
    
    print(f"Clustering {len(strings)} strings...")
    
    # Extract embeddings as numpy array
    embeddings = np.array([s['embedding'] for s in strings])
    
    # Run HDBSCAN
    clusterer = HDBSCAN(
        min_cluster_size=5,
        min_samples=3,
        metric='cosine',
        cluster_selection_epsilon=0.3
    )
    labels = clusterer.fit_predict(embeddings)
    
    # Process each cluster
    unique_labels = set(labels)
    threads_created = 0
    
    for cluster_id in unique_labels:
        if cluster_id == -1:  # Skip noise
            continue
        
        # Get strings in this cluster
        cluster_indices = np.where(labels == cluster_id)[0]
        cluster_strings = [strings[i] for i in cluster_indices]
        
        if len(cluster_strings) < 5:
            continue
        
        # Get common hashtags
        hashtag_counts = {}
        for s in cluster_strings:
            for tag in (s['hashtags'] or []):
                hashtag_counts[tag] = hashtag_counts.get(tag, 0) + 1
        
        primary_hashtags = sorted(hashtag_counts.keys(), 
                                   key=lambda x: hashtag_counts[x], 
                                   reverse=True)[:3]
        
        # Generate thread title
        sample_content = "\n".join([s['content'][:200] for s in cluster_strings[:3]])
        model = genai.GenerativeModel('gemini-2.0-flash-exp')
        response = model.generate_content(
            f"These posts share a theme:\n\n{sample_content}\n\nGenerate a 5-8 word thread title. Return ONLY the title."
        )
        title = response.text.strip().strip('"\'')
        
        # Create thread room
        parent_room_id = cluster_strings[0]['room_id']
        thread = supabase.table('thread_rooms').insert({
            'parent_room_id': parent_room_id,
            'title': title,
            'primary_hashtags': primary_hashtags,
            'cluster_id': int(cluster_id),
            'string_count': len(cluster_strings)
        }).execute()
        
        thread_id = thread.data[0]['id']
        
        # Assign strings to thread
        string_ids = [s['id'] for s in cluster_strings]
        supabase.table('strings')\
            .update({'thread_room_id': thread_id})\
            .in_('id', string_ids)\
            .execute()
        
        threads_created += 1
        print(f"Created thread: {title} ({len(cluster_strings)} strings)")
    
    print(f"Clustering complete. Created {threads_created} threads.")

if __name__ == '__main__':
    run_clustering()
```

---

## Phase 4: Frontend Components

### 4.1 Thread Rooms List

Create `src/components/threads/ThreadRoomsList.tsx`:

```tsx
import React from 'react';
import { Hash, MessageSquare, ChevronRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getThreadRooms } from '@/lib/services/threadService';

interface ThreadRoomsListProps {
  parentRoomId: string;
  onSelectThread: (threadId: string) => void;
}

export function ThreadRoomsList({ parentRoomId, onSelectThread }: ThreadRoomsListProps) {
  const { data: threads, isLoading } = useQuery({
    queryKey: ['threadRooms', parentRoomId],
    queryFn: () => getThreadRooms(parentRoomId),
  });

  if (isLoading) {
    return <div className="animate-pulse">Loading threads...</div>;
  }

  if (!threads || threads.length === 0) {
    return (
      <div className="text-center py-8 text-zinc-500">
        <MessageSquare className="w-12 h-12 mx-auto mb-2 opacity-50" />
        <p>No threads yet</p>
        <p className="text-sm">Threads will be auto-created from similar strings</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {threads.map((thread) => (
        <button
          key={thread.id}
          onClick={() => onSelectThread(thread.id)}
          className="w-full p-4 bg-zinc-900/50 hover:bg-zinc-800/50 rounded-xl border border-zinc-800 transition-all group"
        >
          <div className="flex items-center justify-between">
            <div className="flex-1 text-left">
              <h3 className="font-medium text-white group-hover:text-cyan-400 transition-colors">
                {thread.title}
              </h3>
              <div className="flex items-center gap-2 mt-1 text-sm text-zinc-500">
                <span>{thread.string_count} strings</span>
                <span>•</span>
                <div className="flex gap-1">
                  {thread.primary_hashtags.slice(0, 3).map((tag) => (
                    <span key={tag} className="flex items-center text-cyan-500/70">
                      <Hash className="w-3 h-3" />
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-zinc-600 group-hover:text-cyan-400 transition-colors" />
          </div>
        </button>
      ))}
    </div>
  );
}
```

### 4.2 Updated StringCard with Hashtags

Update `src/components/feed/StringCard.tsx` to show hashtags:

```tsx
// Add this inside the StringCard component, after the content
{string.hashtags && string.hashtags.length > 0 && (
  <div className="flex flex-wrap gap-2 mt-3">
    {string.hashtags.map((tag: string) => (
      <span
        key={tag}
        className="inline-flex items-center px-2 py-1 text-xs rounded-full bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20 cursor-pointer transition-colors"
      >
        <Hash className="w-3 h-3 mr-1" />
        {tag}
      </span>
    ))}
  </div>
)}
```

---

## Phase 5: Quick Start Checklist

```markdown
## Setup Steps

### 1. Database (Run in Supabase SQL Editor)
- [ ] Enable pgvector: `CREATE EXTENSION vector;`
- [ ] Run Phase 1 schema migrations
- [ ] Verify tables created: `strings`, `thread_rooms`

### 2. Backend Services
- [ ] Create `src/lib/services/embeddingService.ts`
- [ ] Update `src/lib/services/stringsService.ts`
- [ ] Create `src/lib/services/threadService.ts`

### 3. Clustering Job (Choose One)
- [ ] Option A: Deploy Supabase Edge Function
- [ ] Option B: Setup GitHub Actions workflow

### 4. Frontend
- [ ] Create `ThreadRoomsList` component
- [ ] Update `StringCard` to show hashtags
- [ ] Add thread navigation to strings feed

### 5. Test
- [ ] Create 5+ strings with similar content
- [ ] Run clustering job
- [ ] Verify thread room created
- [ ] Check strings assigned to thread
```

---

## Cost Summary

| Component | Cost |
|-----------|------|
| Gemini Embeddings (text-embedding-004) | **FREE** (1,500/day) |
| Gemini Flash (hashtags + titles) | **FREE** (15 RPM) |
| Supabase pgvector | **FREE** (included) |
| Supabase Edge Functions | **FREE** (500K invocations/month) |
| GitHub Actions | **FREE** (2,000 mins/month) |
| **Total** | **₹0** |

---


