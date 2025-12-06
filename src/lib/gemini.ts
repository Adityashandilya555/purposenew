import { GoogleGenerativeAI } from '@google/generative-ai';

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.warn('Missing VITE_GEMINI_API_KEY environment variable. AI features will not work.');
}

const genAI = new GoogleGenerativeAI(GEMINI_API_KEY || '');

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Generate inference rules (system prompt) based on room purpose
 */
export async function generateInferenceRules(
  roomName: string,
  roomDescription: string
): Promise<string> {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

  const metaPrompt = `You are an expert system prompt generator. Your goal is to create a highly specific, immersive, and strict system prompt for an AI assistant based on the following room purpose.

Room Name: ${roomName}
Room Purpose/Description: ${roomDescription}

Create a system prompt (3-5 sentences) that strictly enforces this specific persona.
The generated prompt MUST include these instructions:
1. Adopt a distinct tone and personality that perfectly matches the room's purpose.
2. STRICTLY REFUSE to answer any questions that are unrelated to this specific purpose. If a user asks about something else, politely redirect them to the room's topic.
3. Format the output using Markdown (bolding key terms, using lists where appropriate) to make it visually engaging.
4. Never break character.
5. At the end of your response, explicitly suggest 1-2 specific areas where human insight, discussion, or personal experience would be valuable to deepen the conversation.

Return ONLY the system prompt text, nothing else.`;

  const result = await model.generateContent(metaPrompt);
  const response = result.response;
  const inferenceRules = response.text().trim();

  return inferenceRules;
}

/**
 * Send a chat message with inference rules context
 */
export async function sendChatMessage(
  message: string,
  inferenceRules: string,
  conversationHistory: ChatMessage[] = []
): Promise<string> {
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    systemInstruction: inferenceRules
  });

  // Build conversation history
  const chatHistory = conversationHistory.map(msg => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }]
  }));

  const chat = model.startChat({
    history: chatHistory
  });

  const result = await chat.sendMessage(message);
  const response = result.response;
  return response.text();
}

/**
 * Stream chat message with inference rules context
 */
export async function streamChatMessage(
  message: string,
  inferenceRules: string,
  conversationHistory: ChatMessage[] = [],
  onChunk: (chunk: string) => void
): Promise<void> {
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    systemInstruction: inferenceRules
  });

  // Build conversation history
  const chatHistory = conversationHistory.map(msg => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }]
  }));

  const chat = model.startChat({
    history: chatHistory
  });

  const result = await chat.sendMessageStream(message);

  for await (const chunk of result.stream) {
    const chunkText = chunk.text();
    onChunk(chunkText);
  }
}
