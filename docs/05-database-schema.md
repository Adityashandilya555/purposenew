# 05. Database Schema & Architecture

The database is **PostgreSQL**, hosted on **Supabase**. Below is the schema breakdown.

## 🗄 Core Tables

### 1. `characters` (Personas)
Defines the AI personas available for chat.
- `id` (PK): Text ID (e.g., 'navi').
- `system_prompt`: The core instruction set for the LLM.
- `character_type`: Classification ('travel', 'food', etc.).
- `supports_tools`: Boolean, whether this persona can trigger n8n workflows.

### 2. `conversations`
Tracks the relationship between a User and a Persona.
- `id` (PK): UUID.
- `user_id`: Telegram User ID.
- `character_id`: FK to `characters`.
- `message_count`: Aggregated count (cached for simple UI display).

### 3. `messages`
Stores the actual chat history.
- `conversation_id`: FK to `conversations`.
- `role`: 'user', 'assistant', 'system', 'tool'.
- `content`: The text content.
- `tool_name` / `tool_input`: Metadata if the message involved a tool call.

### 4. `character_memories` (Long-term Memory)
Stores extracted facts about the user.
- `memory_key` / `memory_value`: e.g., "favorite_city": "Paris".
- `memory_type`: 'preference', 'fact', etc.
- Used to inject context into future conversations.

### 5. `tools` & `character_tools`
Defines available executable tools.
- `tools`: Definition of tools (e.g., "search_flight").
- `character_tools`: Junction table linking tools to specific characters (e.g., NAVI can use "search_flight").


```mermaid
erDiagram
    USERS ||--o{ CONVERSATIONS : "has many"
    CHARACTERS ||--o{ CONVERSATIONS : "participates in"
    CONVERSATIONS ||--o{ MESSAGES : "contains"
    
    CHARACTERS ||--o{ CHARACTER_MEMORIES : "stores"
    USERS ||--o{ CHARACTER_MEMORIES : "about"
    
    TOOLS ||--o{ CHARACTER_TOOLS : "defined in"
    CHARACTERS ||--o{ CHARACTER_TOOLS : "can use"
    
    CHARACTERS {
        string id PK
        string name
        string system_prompt
        string character_type
    }
    
    CONVERSATIONS {
        uuid id PK
        string user_id FK
        string character_id FK
        int message_count
    }
    
    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        string role
        string content
        string tool_name
    }
```

## 🔗 Relationships
- **One User** can have **Many Conversations** (one per persona).
- **One Conversation** has **Many Messages**.
- **One Character** can have **Many Memories** about a specific user.

## 📝 SQL Schema Reference
(Refer to key tables defined in `purpose/supabase/migrations/`)

```sql
-- Example Relationship
ALTER TABLE messages
ADD CONSTRAINT messages_conversation_id_fkey
FOREIGN KEY (conversation_id) REFERENCES conversations(id);
```
