// Default Purpose Room ID - must match the UUID in purpose_room_v2_migration.sql
export const DEFAULT_ROOM_ID = '00000000-0000-0000-0000-000000000001';

export const colorOptions = [
    { id: 'purple', gradient: 'linear-gradient(to bottom right, #c084fc, #9333ea)', tailwind: 'from-purple-400 to-purple-600' },
    { id: 'blue', gradient: 'linear-gradient(to bottom right, #60a5fa, #2563eb)', tailwind: 'from-blue-400 to-blue-600' },
    { id: 'green', gradient: 'linear-gradient(to bottom right, #4ade80, #16a34a)', tailwind: 'from-green-400 to-green-600' },
    { id: 'orange', gradient: 'linear-gradient(to bottom right, #fb923c, #ea580c)', tailwind: 'from-orange-400 to-orange-600' },
    { id: 'pink', gradient: 'linear-gradient(to bottom right, #f472b6, #db2777)', tailwind: 'from-pink-400 to-pink-600' },
    { id: 'cyan', gradient: 'linear-gradient(to bottom right, #22d3ee, #0891b2)', tailwind: 'from-cyan-400 to-cyan-600' },
    { id: 'red', gradient: 'linear-gradient(to bottom right, #f87171, #dc2626)', tailwind: 'from-red-400 to-red-600' },
    { id: 'indigo', gradient: 'linear-gradient(to bottom right, #818cf8, #4f46e5)', tailwind: 'from-indigo-400 to-indigo-600' },
];

// Predefined adjectives for profile tags (users can select up to 3)
export const PROFILE_ADJECTIVES = [
    'Creative',
    'Innovative',
    'Leader',
    'Analytical',
    'Strategic',
    'Collaborative',
    'Visionary',
    'Ambitious',
    'Passionate',
    'Empathetic',
    'Adaptable',
    'Driven',
    'Dedicated',
    'Resourceful',
    'Inspiring',
    'Dynamic',
    'Thoughtful',
    'Resilient',
    'Curious',
    'Authentic'
];
