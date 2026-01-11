/**
 * Event AI Service
 * 
 * Handles AI conversations with event personas.
 * - Generates persona responses using prompts from DB
 * - Extracts params from user messages
 * - Manages handoffs between personas
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { EventPersona, EventParamSchema, EventSessionMessage } from './eventService';
import { generateEmbedding } from './embeddingService';

// Initialize Gemini
const genAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY || '');

// ============================================================================
// TYPES
// ============================================================================

export interface EventAIResponse {
    response: string;
    extractedParams: Record<string, any>;
    shouldHandoff: boolean;
    handoffMessage?: string;
}

// ============================================================================
// SYSTEM PROMPT BUILDER
// ============================================================================

/**
 * Build the system prompt for an event persona
 * Uses persona's system_prompt from DB as the base
 */
function buildEventSystemPrompt(
    persona: EventPersona,
    allPersonas: EventPersona[],
    conversationHistory: string,
    extractedSoFar: Record<string, any>
): string {
    const otherPersonas = allPersonas.filter(p => p.display_order !== persona.display_order);

    return `${persona.system_prompt}

## YOUR OBJECTIVES FOR THIS CONVERSATION
You need to naturally elicit answers for these parameters:
${persona.objectives.map(obj => `- ${obj}`).join('\n')}

## WHAT'S ALREADY KNOWN
${Object.keys(extractedSoFar).length > 0
            ? Object.entries(extractedSoFar).map(([k, v]) => `- ${k}: ${v}`).join('\n')
            : 'Nothing extracted yet.'}

## OTHER PERSONAS
${otherPersonas.map(p => `- ${p.name}: handles ${p.objectives.join(', ')}`).join('\n')}

## CONVERSATION SO FAR
${conversationHistory}

## RESPONSE FORMAT (JSON)
{
  "response": "Your conversational response to the user",
  "extractedParams": { "param_key": "extracted_value" },
  "shouldHandoff": true/false,
  "handoffMessage": "Optional transition message to next persona"
}

## RULES
1. Be conversational, natural, human
2. Extract params ONLY when user clearly expresses them
3. Trigger handoff when your objectives are met OR after 3 exchanges
4. Use handoffMessage to make transition feel like personas are talking to each other
`;
}

/**
 * Format conversation history for context
 */
function formatConversationHistory(messages: EventSessionMessage[]): string {
    if (messages.length === 0) return 'This is the start of the conversation.';

    return messages.map(m => {
        const label = m.role === 'user' ? 'User' : `Persona ${m.persona_order}`;
        return `${label}: ${m.content}`;
    }).join('\n');
}

// ============================================================================
// AI GENERATION
// ============================================================================

/**
 * Generate a response from an event persona
 */
export async function generateEventPersonaResponse(
    persona: EventPersona,
    allPersonas: EventPersona[],
    messages: EventSessionMessage[],
    extractedSoFar: Record<string, any>
): Promise<EventAIResponse> {
    try {
        // Use basic model without JSON schema (additionalProperties not supported)
        const model = genAI.getGenerativeModel({
            model: 'gemini-2.0-flash-exp'
        });

        const conversationHistory = formatConversationHistory(messages);
        const systemPrompt = buildEventSystemPrompt(
            persona,
            allPersonas,
            conversationHistory,
            extractedSoFar
        );

        const result = await model.generateContent({
            contents: [
                { role: 'user', parts: [{ text: systemPrompt }] }
            ]
        });

        const responseText = result.response.text();

        // Parse JSON from response (may be wrapped in code blocks)
        let jsonString = responseText;
        const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (jsonMatch) {
            jsonString = jsonMatch[1].trim();
        }

        try {
            const parsed = JSON.parse(jsonString);
            return {
                response: parsed.response || '',
                extractedParams: parsed.extractedParams || {},
                shouldHandoff: parsed.shouldHandoff || false,
                handoffMessage: parsed.handoffMessage
            };
        } catch (parseError) {
            // If JSON parsing fails, treat the entire response as the conversational response
            return {
                response: responseText,
                extractedParams: {},
                shouldHandoff: false
            };
        }

    } catch (error) {
        console.error('Error generating event persona response:', error);
        return {
            response: "I'm having trouble responding right now. Could you try again?",
            extractedParams: {},
            shouldHandoff: false
        };
    }
}

// ============================================================================
// PARAM EXTRACTION
// ============================================================================

/**
 * Extract params from a user message (standalone extraction)
 */
export async function extractParamsFromMessage(
    message: string,
    targetParams: EventParamSchema[]
): Promise<Record<string, any>> {
    try {
        const model = genAI.getGenerativeModel({
            model: 'gemini-2.0-flash-exp',
            generationConfig: {
                responseMimeType: 'application/json'
            }
        });

        const paramDescriptions = targetParams.map(p => {
            let desc = `- ${p.param_key} (${p.param_type})`;
            if (p.param_type === 'categorical' && p.possible_values) {
                desc += `: one of [${p.possible_values.join(', ')}]`;
            } else if (p.param_type === 'scale') {
                desc += `: number 1-${p.scale_max}`;
            }
            return desc;
        }).join('\n');

        const prompt = `Extract the following parameters from the user's message.
Only extract if the user CLEARLY expressed it. Return empty object if nothing clear.

Target parameters:
${paramDescriptions}

User message: "${message}"

Return JSON: { "param_key": "extracted_value" }`;

        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        return JSON.parse(responseText);

    } catch (error) {
        console.error('Error extracting params:', error);
        return {};
    }
}

// ============================================================================
// HANDOFF MESSAGES
// ============================================================================

/**
 * Generate a handoff message between personas
 */
export function generateHandoffMessage(
    currentPersona: EventPersona,
    nextPersona: EventPersona,
    extractedParams: Record<string, any>
): string {
    // Use template if available
    if (currentPersona.handoff_template) {
        return currentPersona.handoff_template
            .replace('{next_persona}', nextPersona.name)
            .replace('{current_persona}', currentPersona.name);
    }

    // Default handoff
    const summary = Object.keys(extractedParams).length > 0
        ? `I've learned some things about you.`
        : `I think ${nextPersona.name} can help you better here.`;

    return `${summary} Let me bring in ${nextPersona.name}...`;
}

/**
 * Generate opening message from new persona
 */
export function generatePersonaOpening(
    persona: EventPersona,
    previousPersona: EventPersona | null,
    extractedParams: Record<string, any>
): string {
    if (!previousPersona) {
        // First persona
        return `Hey! I'm ${persona.name}. ${persona.style_description ?
            `I'm here to ${persona.style_description.toLowerCase()}.` :
            "I'm here to explore something with you."}`;
    }

    // Subsequent persona
    const summary = Object.entries(extractedParams)
        .slice(0, 2)
        .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
        .join(', ');

    return `Thanks, ${previousPersona.name}. So from what I understand, ${summary || 'you\'re thinking through something important'}. Let me dig a bit deeper...`;
}

// ============================================================================
// EMBEDDING GENERATION
// ============================================================================

/**
 * Generate embedding from extracted params
 * Used for similarity grouping
 */
export async function generateParamsEmbedding(
    params: Record<string, any>
): Promise<number[]> {
    // Convert params to text representation
    const paramsText = Object.entries(params)
        .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
        .join('. ');

    if (!paramsText) {
        return [];
    }

    return generateEmbedding(paramsText);
}
