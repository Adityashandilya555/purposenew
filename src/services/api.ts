/**
 * API Service
 * Handles all HTTP requests to the FastAPI backend
 */

import { retrieveLaunchParams } from '@telegram-apps/sdk-react';

// API Configuration
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

/**
 * Get Telegram initData for authentication
 */
function getInitData(): string | null {
    try {
        const { initDataRaw } = retrieveLaunchParams();
        return (initDataRaw as string | undefined) || null;
    } catch {
        // Not in Telegram environment
        return null;
    }
}

/**
 * Create headers with Telegram authentication
 */
function createAuthHeaders(): HeadersInit {
    const headers: HeadersInit = {
        'Content-Type': 'application/json',
    };

    const initData = getInitData();
    if (initData) {
        headers['Authorization'] = `tma ${initData}`;
    }

    return headers;
}

/**
 * Base fetch wrapper with error handling
 */
async function apiFetch<T>(
    endpoint: string,
    options: RequestInit = {}
): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;

    const response = await fetch(url, {
        ...options,
        headers: {
            ...createAuthHeaders(),
            ...options.headers,
        },
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
        throw new Error(error.detail || `HTTP ${response.status}`);
    }

    return response.json();
}

// ============================================
// Types
// ============================================

export interface Persona {
    id: string;
    name: string;
    tagline: string;
    description: string | null;
    image_url: string | null;
    character_type: 'travel' | 'food' | 'movies' | 'general';
    traits: string[];
    is_active: boolean;
    display_order: number;
}

export interface Message {
    id: string;
    conversation_id: string;
    role: 'user' | 'persona' | 'system' | 'tool';
    content: string;
    created_at: string;
    tool_name?: string;
    tool_input?: Record<string, unknown>;
    tool_output?: string;
}

export interface Conversation {
    id: string;
    user_id: number;
    persona_id: string;
    created_at: string;
    updated_at: string;
    message_count: number;
}

export interface ChatHistoryResponse {
    conversation: Conversation | null;
    messages: Message[];
    has_more: boolean;
}

export interface StreamEvent {
    type: 'token' | 'tool_call' | 'tool_result' | 'complete' | 'error';
    content?: string;
    tool_name?: string;
    tool_input?: Record<string, unknown>;
    message?: Message;
    error?: string;
}

// ============================================
// Persona API
// ============================================

/**
 * Fetch all active personas
 */
export async function fetchPersonas(): Promise<Persona[]> {
    const response = await apiFetch<{ personas: Persona[]; total: number }>('/personas');
    return response.personas;
}

/**
 * Fetch a single persona by ID
 */
export async function fetchPersona(personaId: string): Promise<Persona> {
    return apiFetch<Persona>(`/personas/${personaId}`);
}

// ============================================
// Chat API
// ============================================

/**
 * Fetch chat history for a persona (requires Telegram auth)
 */
export async function fetchChatHistory(
    personaId: string,
    limit = 50,
    offset = 0
): Promise<ChatHistoryResponse> {
    return apiFetch<ChatHistoryResponse>(
        `/chat/history/${personaId}?limit=${limit}&offset=${offset}`
    );
}

/**
 * Fetch chat history for a persona (test endpoint, no auth required)
 */
export async function fetchChatHistoryTest(
    personaId: string,
    limit = 50,
    offset = 0
): Promise<ChatHistoryResponse> {
    const url = `${API_BASE_URL}/chat/test/history/${personaId}?limit=${limit}&offset=${offset}`;
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
}

/**
 * Clear chat history for a persona (requires Telegram auth)
 */
export async function clearChatHistory(personaId: string): Promise<void> {
    await apiFetch(`/chat/history/${personaId}`, { method: 'DELETE' });
}

/**
 * Clear chat history for a persona (test endpoint, no auth required)
 */
export async function clearChatHistoryTest(personaId: string): Promise<void> {
    const url = `${API_BASE_URL}/chat/test/history/${personaId}`;
    const response = await fetch(url, { method: 'DELETE' });
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
}

/**
 * Stream chat response using Server-Sent Events
 * @param personaId - The persona ID to chat with
 * @param content - The user's message
 * @param onEvent - Callback for each stream event
 * @param onError - Callback for errors
 * @returns Abort controller to cancel the stream
 */
export function streamChat(
    personaId: string,
    content: string,
    onEvent: (event: StreamEvent) => void,
    onError: (error: Error) => void
): AbortController {
    const controller = new AbortController();
    const url = `${API_BASE_URL}/chat/stream/${personaId}`;
    const initData = getInitData();

    // Use fetch for SSE (EventSource doesn't support custom headers)
    fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(initData ? { Authorization: `tma ${initData}` } : {}),
        },
        body: JSON.stringify({
            content,
            persona_id: personaId
        }),
        signal: controller.signal,
    })
        .then(async (response) => {
            if (!response.ok) {
                const error = await response.json().catch(() => ({ detail: 'Stream failed' }));
                throw new Error(error.detail || `HTTP ${response.status}`);
            }

            const reader = response.body?.getReader();
            if (!reader) {
                throw new Error('No response body');
            }

            const decoder = new TextDecoder();
            let buffer = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });

                // Parse SSE events from buffer
                const lines = buffer.split('\n');
                buffer = lines.pop() || ''; // Keep incomplete line in buffer

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        try {
                            const data = JSON.parse(line.slice(6));
                            onEvent(data as StreamEvent);
                        } catch {
                            // Ignore parse errors for incomplete data
                        }
                    }
                }
            }
        })
        .catch((error) => {
            if (error.name !== 'AbortError') {
                onError(error);
            }
        });

    return controller;
}

/**
 * Test endpoint for streaming (no auth required)
 * For development/testing only
 */
export function streamChatTest(
    personaId: string,
    content: string,
    onEvent: (event: StreamEvent) => void,
    onError: (error: Error) => void
): AbortController {
    const controller = new AbortController();
    const url = `${API_BASE_URL}/chat/test/stream/${personaId}`;

    fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            content,
            persona_id: personaId
        }),
        signal: controller.signal,
    })
        .then(async (response) => {
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const reader = response.body?.getReader();
            if (!reader) throw new Error('No response body');

            const decoder = new TextDecoder();
            let buffer = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        try {
                            const data = JSON.parse(line.slice(6));
                            onEvent(data as StreamEvent);
                        } catch {
                            // Ignore
                        }
                    }
                }
            }
        })
        .catch((error) => {
            if (error.name !== 'AbortError') {
                onError(error);
            }
        });

    return controller;
}

// ============================================
// Health API
// ============================================

/**
 * Check API health
 */
export async function checkHealth(): Promise<{ status: string }> {
    return apiFetch<{ status: string }>('/health');
}
