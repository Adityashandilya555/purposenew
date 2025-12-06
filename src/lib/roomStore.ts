/**
 * Room Store - Middleware for managing purpose rooms and inference rules
 * 
 * This store caches inference rules in memory and provides a centralized
 * way to manage room data across the application.
 */

interface RoomData {
    id: string;
    name: string;
    description: string;
    inferenceRules: string;
    color: string;
    createdBy: string;
    createdAt: string;
}

// In-memory store for room data and inference rules
class RoomStore {
    private rooms: Map<string, RoomData> = new Map();
    private listeners: Set<() => void> = new Set();

    /**
     * Add or update a room in the store
     */
    setRoom(room: RoomData): void {
        this.rooms.set(room.id, room);
        this.notifyListeners();
    }

    /**
     * Add multiple rooms to the store (for initial load)
     */
    setRooms(rooms: RoomData[]): void {
        rooms.forEach(room => {
            this.rooms.set(room.id, room);
        });
        this.notifyListeners();
    }

    /**
     * Get a room by ID
     */
    getRoom(roomId: string): RoomData | undefined {
        return this.rooms.get(roomId);
    }

    /**
     * Get inference rules for a specific room
     */
    getInferenceRules(roomId: string): string | undefined {
        return this.rooms.get(roomId)?.inferenceRules;
    }

    /**
     * Remove a room from the store (called when room is deleted)
     */
    removeRoom(roomId: string): void {
        this.rooms.delete(roomId);
        this.notifyListeners();
    }

    /**
     * Clear all rooms from the store
     */
    clear(): void {
        this.rooms.clear();
        this.notifyListeners();
    }

    /**
     * Get all rooms as an array
     */
    getAllRooms(): RoomData[] {
        return Array.from(this.rooms.values());
    }

    /**
     * Subscribe to store changes
     */
    subscribe(listener: () => void): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    private notifyListeners(): void {
        this.listeners.forEach(listener => listener());
    }
}

// Singleton instance
export const roomStore = new RoomStore();

// Helper function to convert Supabase room data to store format
export function toRoomData(supabaseRoom: {
    id: string;
    name: string;
    description: string;
    inference_rules: string;
    color: string;
    created_by: string;
    created_at: string;
}): RoomData {
    return {
        id: supabaseRoom.id,
        name: supabaseRoom.name,
        description: supabaseRoom.description,
        inferenceRules: supabaseRoom.inference_rules,
        color: supabaseRoom.color,
        createdBy: supabaseRoom.created_by,
        createdAt: supabaseRoom.created_at,
    };
}

export type { RoomData };
