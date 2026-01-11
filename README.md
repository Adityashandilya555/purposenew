# Purpose

A social platform with AI-powered event conversations that connect users through shared experiences and similarity-based matching.

## Features

- **Event Mode**: 3-persona AI chat sessions with automated user matching
- **Social Feed**: Threads, Strings (shared insights), and @mentions  
- **Profiles**: Wall posts, connections, and social networking
- **Admin Portal**: Create and manage events with custom questionnaires

## Quick Start

```bash
npm install
cp .env.example .env.local  # Add your API keys
npm run dev
```

## Documentation

| Document | Description |
|----------|-------------|
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Contributor guidelines, coding conventions, module guide |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | User flow, component connections, data flow |

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Styling**: Tailwind CSS + Radix UI
- **Database/Auth**: Supabase
- **AI**: Google Gemini API
