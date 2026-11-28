export type ActiveModule =
  | 'dashboard'
  | 'pdf'
  | 'math'
  | 'coding'
  | 'career'
  | 'planner';

export type LanguageMode = 'english' | 'roman-urdu';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export type TaskPriority = 'high' | 'medium' | 'low';

export interface StudyTask {
  id: string;
  subject: string;
  title: string;
  deadline: string; // YYYY-MM-DD
  priority: TaskPriority;
  completed: boolean;
  createdAt: string;
}

export interface ActivityEntry {
  id: string;
  module: ActiveModule;
  action: string;
  detail: string;
  timestamp: string;
}

export interface ExtractedPdfDocument {
  fileName: string;
  pageCount: number;
  wordCount: number;
  charCount: number;
  text: string;
  truncated: boolean;
}
