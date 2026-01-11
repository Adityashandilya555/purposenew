import { genAI, MODELS } from './ai/client';

if (!genAI) {
  console.warn('Gemini AI features will not work: AI client not configured.');
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  personaId?: string;
}

/**
 * Thread Summary Response structure
 */
export interface ThreadSummaryResponse {
  keyInsights: string[];
  discussionPrompts: string[];
  overallTheme: string;
  engagementLevel: 'hot' | 'thinking' | 'insightful';
  disagreements: string[];
  unresolvedTensions: string[];
}

/**
 * Generate a structured AI summary from thread source strings
 * Creates bullet-pointed insights, disagreements, and discussion prompts
 */
export async function generateThreadSummary(
  threadTitle: string,
  strings: { title: string; content: string }[]
): Promise<ThreadSummaryResponse> {
  if (!genAI) throw new Error('AI not configured: missing VITE_GEMINI_API_KEY');
  const model = genAI.getGenerativeModel({ model: MODELS.FLASH });

  const stringsText = strings.map((s, i) =>
    `[${i + 1}] "${s.title}": ${s.content}`
  ).join('\n\n');

  const prompt = `You are analyzing a discussion thread to generate an AI summary that captures the essence of human perspectives — especially where they conflict.

**Thread Title:** ${threadTitle}

**Source Perspectives (${strings.length} contributions):**
${stringsText}

Your job is NOT to resolve the discussion. It's to map the territory honestly — including the places where people disagree, where tension remains unresolved, and where human experience would add the most value.

Generate a structured analysis in JSON format:

{
  "overallTheme": "A compelling 1-2 sentence summary of what this thread is really wrestling with",
  "keyInsights": [
    "A specific pattern or observation that emerged across perspectives",
    "Something most contributors seemed to agree on (if anything)",
    "A surprising or counterintuitive point that was raised"
  ],
  "disagreements": [
    "A clear point of tension between perspectives (name the disagreement, not a resolution)",
    "Another area where contributors see things differently"
  ],
  "unresolvedTensions": [
    "A question that remains open — where human input would genuinely help",
    "An area where more lived experience is needed"
  ],
  "discussionPrompts": [
    "A thought-provoking question that invites personal stories",
    "A question that challenges the dominant perspective"
  ],
  "engagementLevel": "hot|thinking|insightful"
}

Guidelines:
- DO NOT smooth over disagreements. Name them clearly.
- unresolvedTensions should feel like genuine invitations for human wisdom, not AI placeholders
- keyInsights should be specific to this thread, not generic advice
- Use "hot" if there's active debate, "thinking" if it's reflective, "insightful" if comments are high-quality
- Keep each array to 2-3 items max
- Make prompts feel conversational, like a friend asking

Return ONLY valid JSON, no markdown code blocks.`;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response.text().trim();

    // Parse JSON response
    const cleanJson = response.replace(/```json\n?|\n?```/g, '').trim();
    const parsed = JSON.parse(cleanJson) as ThreadSummaryResponse;

    return parsed;
  } catch (error) {
    console.error('Error generating thread summary:', error);
    // Return fallback
    return {
      overallTheme: `This thread explores different perspectives on "${threadTitle}"`,
      keyInsights: [
        'Multiple viewpoints have been shared on this topic',
        'The discussion reveals diverse experiences and approaches'
      ],
      disagreements: [],
      unresolvedTensions: [
        'More perspectives are needed to fully understand this topic'
      ],
      discussionPrompts: [
        'What has been your personal experience with this?',
        'Do you see it differently?'
      ],
      engagementLevel: 'thinking'
    };
  }
}

/**
 * Generate a polarized AI summary for an event thread.
 * Unlike generateThreadSummary, this creates the initial "AI Take" from event data.
 */
export async function generateEventThreadSummary(
  eventName: string,
  eventTheme: string,
  questionnaires: string[]
): Promise<ThreadSummaryResponse> {
  if (!genAI) throw new Error('AI not configured: missing VITE_GEMINI_API_KEY');
  const model = genAI.getGenerativeModel({ model: MODELS.FLASH });

  const questionnaireText = questionnaires.map((q, i) => `${i + 1}. ${q}`).join('\n');

  const prompt = `You are an AI provocateur creating the opening statement for a discussion event.

**Event:** ${eventName}
**Theme:** ${eventTheme}
**Key Questions Being Explored:**
${questionnaireText}

Your job is to create a POLARIZING take that will spark discussion. Take a strong stance on the topic, then identify where human perspectives will differ.

Generate a structured analysis in JSON format:

{
  "overallTheme": "A bold, slightly controversial 1-2 sentence take on this topic. Take a stance that some will agree with and others will push back on.",
  "keyInsights": [
    "A provocative observation about this topic",
    "A counterintuitive point that challenges conventional wisdom"
  ],
  "disagreements": [
    "Where people typically split on this issue",
    "A fundamental tension in how people experience this"
  ],
  "unresolvedTensions": [
    "A question where lived experience matters more than theory",
    "Something that only real human stories can illuminate"
  ],
  "discussionPrompts": [
    "A question that invites personal, vulnerable sharing",
    "A question that challenges people to reconsider their assumptions"
  ],
  "engagementLevel": "hot"
}

Guidelines:
- Be BOLD. This is meant to provoke thought, not be neutral.
- Make people want to share their own experience
- Keep each array to 2-3 items max
- Make prompts feel like invitations to share, not interrogations

Return ONLY valid JSON, no markdown code blocks.`;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response.text().trim();

    const cleanJson = response.replace(/```json\n?|\n?```/g, '').trim();
    const parsed = JSON.parse(cleanJson) as ThreadSummaryResponse;

    return parsed;
  } catch (error) {
    console.error('Error generating event thread summary:', error);
    // Return fallback
    return {
      overallTheme: `Let's explore "${eventName}" together. ${eventTheme}`,
      keyInsights: [
        'This is a topic where personal experience matters deeply',
        'Each person brings a unique perspective worth hearing'
      ],
      disagreements: [
        'People often have fundamentally different experiences with this'
      ],
      unresolvedTensions: [
        'What does this really mean for you personally?'
      ],
      discussionPrompts: [
        'What has been your journey with this topic?',
        'What would you want others to understand about your experience?'
      ],
      engagementLevel: 'thinking'
    };
  }
}
