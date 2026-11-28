import type { LanguageMode } from '../types';

export interface AiChatContext {
  documentName?: string;
  documentPages?: number;
  documentText?: string;
  mathTopic?: string;
  mathMode?: string;
  mathDifficulty?: string;
  codingTopic?: string;
  codingLevel?: string;
  codingMode?: string;
  careerTool?: string;
  careerTargetRole?: string;
}

export interface SendAiMessageParams {
  module: 'pdf' | 'math' | 'coding' | 'career';
  language: LanguageMode;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  context?: AiChatContext;
}

export async function sendAiChatMessage(params: SendAiMessageParams): Promise<string> {
  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });

  let data: { reply?: string; error?: string } = {};
  try {
    data = (await response.json()) as { reply?: string; error?: string };
  } catch {
    throw new Error('Received an invalid response from the StudyMate AI server.');
  }

  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}.`);
  }

  if (!data.reply) {
    throw new Error('No response text was returned by StudyMate AI.');
  }

  return data.reply;
}
