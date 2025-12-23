/**
 * MentionInput Component
 * 
 * A textarea with @ mention autocomplete functionality.
 * Shows a dropdown of room members when @ is typed.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { User, Loader2 } from 'lucide-react';
import { ThreadMember, getThreadMembers } from '../../lib/mentionsService';
import { getUserColor } from '../../lib/stringsService';

interface MentionInputProps {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    threadRoomId: string;
    disabled?: boolean;
    className?: string;
    rows?: number;
}

export function MentionInput({
    id,
    value,
    onChange,
    placeholder = "Share your thoughts...",
    threadRoomId,
    disabled = false,
    className = "",
    rows = 2
}: MentionInputProps) {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const [showMentions, setShowMentions] = useState(false);
    const [mentionSearch, setMentionSearch] = useState('');
    const [mentionStartPos, setMentionStartPos] = useState(0);
    const [members, setMembers] = useState<ThreadMember[]>([]);
    const [filteredMembers, setFilteredMembers] = useState<ThreadMember[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);

    // Fetch thread members on mount
    useEffect(() => {
        const fetchMembers = async () => {
            setLoading(true);
            const data = await getThreadMembers(threadRoomId);
            setMembers(data);
            setLoading(false);
        };
        fetchMembers();
    }, [threadRoomId]);

    // Filter members based on search
    useEffect(() => {
        if (mentionSearch) {
            const filtered = members.filter(m =>
                m.full_name.toLowerCase().includes(mentionSearch.toLowerCase())
            );
            setFilteredMembers(filtered);
        } else {
            setFilteredMembers(members);
        }
        setSelectedIndex(0);
    }, [mentionSearch, members]);

    // Handle input change and detect @ mentions
    const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const newValue = e.target.value;
        const cursorPos = e.target.selectionStart || 0;

        onChange(newValue);

        // Check if we're typing a mention
        const textBeforeCursor = newValue.slice(0, cursorPos);
        const lastAtIndex = textBeforeCursor.lastIndexOf('@');

        if (lastAtIndex !== -1) {
            const textAfterAt = textBeforeCursor.slice(lastAtIndex + 1);
            // Check if there's no space between @ and cursor (still typing the mention)
            if (!textAfterAt.includes(' ') && !textAfterAt.includes('\n')) {
                setShowMentions(true);
                setMentionSearch(textAfterAt);
                setMentionStartPos(lastAtIndex);
                return;
            }
        }

        setShowMentions(false);
        setMentionSearch('');
    }, [onChange]);

    // Handle keyboard navigation in dropdown
    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (!showMentions || filteredMembers.length === 0) return;

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setSelectedIndex(prev =>
                    prev < filteredMembers.length - 1 ? prev + 1 : 0
                );
                break;
            case 'ArrowUp':
                e.preventDefault();
                setSelectedIndex(prev =>
                    prev > 0 ? prev - 1 : filteredMembers.length - 1
                );
                break;
            case 'Enter':
            case 'Tab':
                if (showMentions && filteredMembers[selectedIndex]) {
                    e.preventDefault();
                    insertMention(filteredMembers[selectedIndex]);
                }
                break;
            case 'Escape':
                setShowMentions(false);
                break;
        }
    }, [showMentions, filteredMembers, selectedIndex]);

    // Insert selected mention
    const insertMention = useCallback((member: ThreadMember) => {
        const beforeMention = value.slice(0, mentionStartPos);
        const afterMention = value.slice(
            mentionStartPos + 1 + mentionSearch.length
        );

        // Insert the name with a space after
        const newValue = `${beforeMention}@${member.full_name} ${afterMention}`;
        onChange(newValue);

        setShowMentions(false);
        setMentionSearch('');

        // Focus back on textarea
        setTimeout(() => {
            if (textareaRef.current) {
                const newPos = beforeMention.length + member.full_name.length + 2; // @ + name + space
                textareaRef.current.focus();
                textareaRef.current.setSelectionRange(newPos, newPos);
            }
        }, 0);
    }, [value, mentionStartPos, mentionSearch, onChange]);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(e.target as Node) &&
                textareaRef.current &&
                !textareaRef.current.contains(e.target as Node)
            ) {
                setShowMentions(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative">
            <textarea
                ref={textareaRef}
                id={id}
                value={value}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className={className}
                rows={rows}
                disabled={disabled}
            />

            {/* Mention Autocomplete Dropdown */}
            {showMentions && (
                <div
                    ref={dropdownRef}
                    className="absolute z-50 bottom-full mb-2 left-0 right-0 max-h-[200px] overflow-y-auto bg-zinc-800 border border-zinc-700 rounded-lg shadow-xl"
                >
                    {loading ? (
                        <div className="flex items-center justify-center p-4">
                            <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
                        </div>
                    ) : filteredMembers.length === 0 ? (
                        <div className="p-3 text-gray-400 text-sm text-center">
                            No members found
                        </div>
                    ) : (
                        <div className="py-1">
                            {filteredMembers.map((member, index) => (
                                <button
                                    key={member.user_id}
                                    onClick={() => insertMention(member)}
                                    className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${index === selectedIndex
                                            ? 'bg-cyan-500/20 text-white'
                                            : 'text-gray-300 hover:bg-zinc-700'
                                        }`}
                                >
                                    <div
                                        className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                                        style={{ backgroundColor: getUserColor(member.user_id) }}
                                    >
                                        {member.avatar_url ? (
                                            <img
                                                src={member.avatar_url}
                                                alt={member.full_name}
                                                className="w-8 h-8 rounded-full object-cover"
                                            />
                                        ) : (
                                            <User className="w-4 h-4 text-white" />
                                        )}
                                    </div>
                                    <span className="font-medium">{member.full_name}</span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
