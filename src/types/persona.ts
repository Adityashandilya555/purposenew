/**
 * Persona and Chat TypeScript Types
 * 
 * Type definitions for the AI persona chat platform.
 */

export interface Persona {
    id: string;
    name: string;
    tagline: string;
    description: string | null;
    image_url: string | null;
    character_type: 'travel' | 'food' | 'movies' | 'general';
    is_active: boolean;
    display_order: number;
    traits: string[];
    system_prompt?: string;
}

export interface Message {
    id: string;
    conversation_id: string;
    role: 'user' | 'persona' | 'system' | 'tool';
    content: string;
    tool_name?: string;
    tool_result?: string;
    created_at: string;
}

export interface Conversation {
    id: string;
    user_id: string;
    persona_id: string;
    created_at: string;
    updated_at: string;
}

export interface TelegramUser {
    id: number;
    first_name: string;
    last_name?: string;
    username?: string;
    photo_url?: string;
    language_code?: string;
}

export interface StreamEvent {
    type: 'token' | 'tool_call' | 'tool_result' | 'complete' | 'error';
    content?: string;
    tool_name?: string;
    message?: Message;
    error?: string;
}

export interface ChatState {
    currentPersona: Persona | null;
    messages: Message[];
    isLoading: boolean;
    isStreaming: boolean;
    streamingContent: string;
    inputText: string;
    error: string | null;
}
