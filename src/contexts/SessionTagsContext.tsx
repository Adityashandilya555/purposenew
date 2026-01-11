/**
import { logger } from '../lib/logger';
 * Session Tags Context
 * 
 * Shares tags detected during conversation with the string feed.
 * Tags are stored in localStorage for persistence across components.
 */

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';

interface SessionTagsContextType {
    sessionTags: string[];
    addTags: (tags: string[]) => void;
    clearTags: () => void;
}

const SESSION_TAGS_KEY = 'purpose_session_tags';

const SessionTagsContext = createContext<SessionTagsContextType | null>(null);

export function SessionTagsProvider({ children }: { children: ReactNode }) {
    const [sessionTags, setSessionTags] = useState<string[]>(() => {
        // Load from localStorage on init
        try {
            const stored = localStorage.getItem(SESSION_TAGS_KEY);
            return stored ? JSON.parse(stored) : [];
        } catch {
            return [];
        }
    });

    // Persist to localStorage when tags change
    useEffect(() => {
        try {
            localStorage.setItem(SESSION_TAGS_KEY, JSON.stringify(sessionTags));
        } catch {
            // Ignore storage errors
        }
    }, [sessionTags]);

    const addTags = useCallback((newTags: string[]) => {
        setSessionTags(prev => {
            const unique = newTags.filter(t => !prev.includes(t));
            if (unique.length === 0) return prev;
            logger.debug('[SessionTags] Adding tags:', unique);
            return [...prev, ...unique];
        });
    }, []);

    const clearTags = useCallback(() => {
        setSessionTags([]);
        try {
            localStorage.removeItem(SESSION_TAGS_KEY);
        } catch {
            // Ignore
        }
    }, []);

    return (
        <SessionTagsContext.Provider value={{ sessionTags, addTags, clearTags }}>
            {children}
        </SessionTagsContext.Provider>
    );
}

export function useSessionTags() {
    const context = useContext(SessionTagsContext);
    if (!context) {
        // Return a fallback for components outside provider
        return {
            sessionTags: [],
            addTags: () => { },
            clearTags: () => { }
        };
    }
    return context;
}
