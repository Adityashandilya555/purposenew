# Purpose Architecture

This document provides a complete technical overview of the Purpose application architecture, component relationships, and data flow.

---

## User Flow Diagram

```mermaid
flowchart TB
    subgraph Authentication
        LP[Landing Page] --> HA{Has Account?}
        HA -->|No| SU[Sign Up]
        SU --> EV[Email Verification]
        EV --> PAC[Profile Auto-Created]
        HA -->|Yes| SI[Sign In]
        PAC --> DB[Dashboard]
        SI --> DB
    end

    DB --> SF[Social Features]
    DB --> EM[Event Mode]

    subgraph Social Features
        SF --> PT[Profile Tab]
        SF --> FT[Feed Tab]
        PT --> TWC[Threads / Wall / Connections]
        FT --> BTS[Browse Threads & Strings]
        BTS --> TV[Thread View]
        TV --> ECP[Engage / Comment / Poll]
    end

    subgraph Event Mode
        EM --> PTab[Purpose Tab]
        PTab --> AE{Active Event?}
        AE -->|Yes| PC[3-Persona Chat]
        AE -->|No| NES[No Event Screen]
        PC --> SC[Session Complete]
        SC --> SM[Similarity Matching]
        SM --> CRA[Custom Room Assigned]
        CRA --> JRB[Join Room Button]
        JRB --> TD[Thread Discussion]
    end
```


---

## Component Architecture

### Main Application (`App.tsx`)

The root component manages:
- View mode state (`profile`, `feed`, `purpose`, `admin`)
- User authentication state
- Event mode state
- Navigation between features

```
App.tsx
├── AuthProvider (context)
├── SessionTagsProvider (context)
├── Left Sidebar
│   └── Event Personas / Thread Stats
├── Main Content
│   ├── Profile View
│   ├── Feed View
│   ├── Purpose View (EventChatInterface)

│   └── Admin View
└── Bottom Navigation
```

---

## Module Dependencies

### Service Layer (`src/lib/`)

```mermaid
flowchart TB
    subgraph Core ["Core Infrastructure"]
        SUPA[(Supabase DB)]
        GEM[Gemini AI]
    end

    subgraph EventSystem ["Event System"]
        ES[eventService] --> EAS[eventAIService]
        EAS --> EGS[eventGroupingService]
        ES -.-> SUPA
        EAS -.-> GEM
    end

    subgraph ThreadSystem ["Thread System"]
        TS[threadService] --> TAS[threadAIService]
        TS --> TPS[threadPollService]
        TS -.-> SUPA
        TAS -.-> GEM
    end

    subgraph StringsSystem ["Strings System"]
        SS[stringsService] --> SMS[stringMomentService]
        SS -.-> SUPA
    end

    subgraph SocialSystem ["Social System"]
        CS[connectionService]
        MS[mentionsService]
        CS -.-> SUPA
        MS -.-> SUPA
    end

    subgraph Utilities ["Utilities"]
        LOG[logger]
        IMG[imageUtils]
        DATE[dateUtils]
    end
```


---

## Component → Service Mapping

| Component | Primary Services | Description |
|-----------|-----------------|-------------|
| `EventChatInterface` | `eventService`, `eventAIService`, `eventGroupingService` | 3-persona chat flow |
| `ThreadViewPage` | `threadService`, `threadPollService`, `mentionsService` | Thread comments & polls |
| `ThreadRoomsList` | `threadService`, `stringsService` | List threads |
| `StringsFeed` | `stringsService` | Browse strings |
| `StringCreationModal` | `stringMomentService` | Create strings |
| `ProfileHeader` | `connectionService` | Profile display |
| `ConnectionsFeed` | `connectionService` | Manage connections |
| `EventEditorPage` | `eventService` | Admin event creation |


---

## Hook Dependencies

| Hook | Purpose | Used By |
|------|---------|---------|
| `useEventChat` | Manages event chat state, AI calls, handoffs | `EventChatInterface` |
| `useWallPosts` | Wall post CRUD & real-time updates | `Feed`, `ProfileVisitorView` |
| `useDebounce` | Debounce input values | Search components |
| `useAuth` | Authentication state | All authenticated components |

---

## Context Providers

| Context | Purpose | Components That Consume |
|---------|---------|------------------------|
| `AuthContext` | User auth state, sign in/out | All authenticated views |
| `SessionTagsContext` | Track conversation tags for thread ranking | `StringsFeed`, `ThreadRoomsList` |

---

## Data Flow: Event → Custom Room → Thread

```
1. User enters Purpose Tab
         │
         ▼
2. EventChatInterface loads active event
         │
         ▼
3. useEventChat manages persona conversation
         │
         ├──► eventAIService.generatePersonaResponse()
         │           │
         │           ▼
         │    Gemini API call with persona prompt
         │           │
         │           ▼
         │    Extract parameters from response
         │
         ▼
4. After 3 personas complete:
         │
         ├──► eventGroupingService.assignUserToRoom()
         │           │
         │           ▼
         │    Calculate similarity with existing rooms
         │           │
         │           ▼
         │    Assign to existing room OR create new
         │
         ▼
5. Show "Custom Room Created" screen
         │
         ▼
6. User clicks "Join Room"
         │
         ├──► Navigate to ThreadViewPage
         │
         ▼
7. ThreadViewPage loads with custom room highlighted
         │
         ├──► threadService.fetchThreadRoom()
         ├──► threadService.fetchComments()
         └──► threadPollService.fetchPolls()
```

---

## Data Architecture (Conceptual)

```mermaid
erDiagram
    USER_IDENTITY ||--o{ DISCOVERY_SESSION : participates
    USER_IDENTITY ||--o{ SOCIAL_GRAPH : connects
    USER_IDENTITY ||--o{ CONTENT_CONTRIBUTION : creates
    
    DISCOVERY_EVENT ||--|{ AI_GUIDE : has
    DISCOVERY_EVENT ||--o{ DISCOVERY_SESSION : triggers
    DISCOVERY_SESSION ||--|{ SESSION_DIALOGUE : contains
    DISCOVERY_SESSION }|--|| AFFINITY_GROUP : matches_to
    
    AFFINITY_GROUP }|--|| DISCUSSION_SPACE : belongs_to
    DISCUSSION_SPACE ||--|{ CONTENT_CONTRIBUTION : hosts
    DISCUSSION_SPACE ||--|{ COMMUNITY_POLL : contains
    DISCUSSION_SPACE ||--o{ AI_SYNTHESIS : summarizes
    
    CONTENT_CONTRIBUTION ||--o{ ENGAGEMENT_SIGNAL : tracks
    COMMUNITY_POLL ||--o{ VOTE_RECORD : captures
    
    USER_IDENTITY {
        uuid identity_ref
        text display_info
        jsonb profile_metadata
    }
    
    DISCOVERY_EVENT {
        uuid event_ref
        text theme_context
        jsonb experience_config
        enum lifecycle_state
    }
    
    AI_GUIDE {
        uuid guide_ref
        text interaction_style
        text behavioral_prompt
        jsonb extraction_rules
    }
    
    AFFINITY_GROUP {
        uuid group_ref
        float cohesion_score
        int capacity_limit
    }
    
    CONTENT_CONTRIBUTION {
        uuid content_ref
        text semantic_payload
        vector embedding_repr
        array topic_markers
    }
```

### Domain Concepts

| Concept | Purpose |
|---------|---------|
| **Discovery Session** | Interactive experience where users engage with AI guides |
| **Affinity Group** | Cohort of users matched by response similarity |
| **Discussion Space** | Collaborative environment for matched users |
| **AI Synthesis** | Generated insights from collective contributions |
| **Engagement Signal** | Gamified contribution tracking |

### Matching Algorithm (Conceptual)

1. **User completes discovery session** → extracted parameters
2. **Similarity vector calculated** → weighted by question importance
3. **Compared against existing groups** → cosine similarity
4. **Threshold routing**: Join existing OR create new cohort
5. **Discussion space unlocked** → user gains access

---

## Key Algorithms

### Similarity Matching

1. **Calculate user vector** from questionnaire answers
2. **Compare with existing rooms** using weighted similarity
3. **Threshold check**: If similarity > threshold, join existing
4. **Create new group** if no match found
5. **Trigger rebalancing** after capacity exceeded

### Semantic Clustering

1. **Tag overlap check**: ≥N matching tags OR M%+ overlap
2. **Embedding similarity fallback**: Cosine similarity > threshold
3. **Create discussion** if match found
4. **Add both users** as participants

