/**
 * parseMultiVoiceContent Utility
 * 
 * Parses multi-voice formatted content into structured parts.
 * Handles multiple formats for primary responses, interjections, and Kai guidance.
 */

export interface ParsedMultiVoice {
    primary: { name: string; message: string } | null;
    interjections: Array<{ name: string; message: string; relevanceReason?: string }>;
    kaiGuidance: string | null;
}

/**
 * Parse multi-voice formatted content into structured parts
 * Handles multiple formats:
 * - Primary: **Name:** message
 * - Interjection: **Name** · _reason_\nmessage
 * - Kai guidance: _guidance text_ or *Kai's thought: ...*
 */
export function parseMultiVoiceContent(content: string): ParsedMultiVoice {
    const lines = content.split('\n');
    let primary: { name: string; message: string } | null = null;
    const interjections: Array<{ name: string; message: string; relevanceReason?: string }> = [];
    let kaiGuidance: string | null = null;

    let currentSection: 'primary' | 'interjection' | null = null;
    let currentName = '';
    let currentContent: string[] = [];
    let currentRelevanceReason: string | undefined = undefined;

    for (const line of lines) {
        // Check for primary persona header pattern: **Name:** message
        const primaryMatch = line.match(/^\*\*([^*]+)\*\*:\s*(.*)$/);

        // Check for interjection pattern: **Name** · _reason_ (note: · not :)
        const interjectionMatch = line.match(/^\*\*([^*]+)\*\*\s*·\s*_([^_]+)_\s*$/);

        if (primaryMatch) {
            // Save previous section
            if (currentSection === 'primary' && currentName) {
                primary = { name: currentName, message: currentContent.join('\n').trim() };
            } else if (currentSection === 'interjection' && currentName) {
                interjections.push({
                    name: currentName,
                    message: currentContent.join('\n').trim(),
                    relevanceReason: currentRelevanceReason
                });
            }

            currentName = primaryMatch[1];
            currentContent = primaryMatch[2] ? [primaryMatch[2]] : [];
            currentRelevanceReason = undefined;
            currentSection = primary ? 'interjection' : 'primary';
        }
        else if (interjectionMatch) {
            // Save previous section
            if (currentSection === 'primary' && currentName) {
                primary = { name: currentName, message: currentContent.join('\n').trim() };
            } else if (currentSection === 'interjection' && currentName) {
                interjections.push({
                    name: currentName,
                    message: currentContent.join('\n').trim(),
                    relevanceReason: currentRelevanceReason
                });
            }

            currentName = interjectionMatch[1];
            currentRelevanceReason = interjectionMatch[2];
            currentContent = [];
            currentSection = 'interjection';
        }
        // Check for Kai guidance pattern: *Kai's thought:*
        else if (line.match(/^\*Kai's thought:\s*(.+)\*$/)) {
            const match = line.match(/^\*Kai's thought:\s*(.+)\*$/);
            if (match) kaiGuidance = match[1];
        }
        // Check for standalone italics as guidance: _text_
        else if (line.match(/^_[^_]+_$/) && !currentSection) {
            const match = line.match(/^_([^_]+)_$/);
            if (match) kaiGuidance = match[1];
        }
        else if (currentSection) {
            currentContent.push(line);
        }
    }

    // Save last section
    if (currentSection === 'primary' && currentName) {
        primary = { name: currentName, message: currentContent.join('\n').trim() };
    } else if (currentSection === 'interjection' && currentName) {
        interjections.push({
            name: currentName,
            message: currentContent.join('\n').trim(),
            relevanceReason: currentRelevanceReason
        });
    }

    return { primary, interjections, kaiGuidance };
}

/**
 * Get persona ID from display name
 */
export function getPersonaIdFromName(name: string): string {
    const nameToId: Record<string, string> = {
        'Kai': 'kai',
        'Priya': 'priya',
        'Marcus': 'marcus',
        'Aisha': 'aisha',
        'Javi': 'javi',
        'Nadia': 'nadia',
        'Sage': 'sage',
        'Zain': 'zain',
        'Luna': 'luna',
        'Dev': 'dev'
    };
    return nameToId[name] || 'kai';
}
