import { useState } from 'react';
import type { FormEvent } from 'react';
import { Code2, Play, Send, Terminal } from 'lucide-react';
import type { ChatMessage, LanguageMode } from '../types';
import { sendAiChatMessage } from '../services/aiClient';
import { ChatMessageList } from '../components/ChatMessageList';

interface CodingTutorViewProps {
  language: LanguageMode;
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  onLogActivity: (action: string, detail: string) => void;
}

const CODING_TOPICS = [
  'Python',
  'SQL',
  'NumPy',
  'Pandas',
  'Statistics',
  'Machine Learning',
] as const;

const CODING_MODES = [
  { id: 'Teach Concept & Example', label: 'Teach & Example' },
  { id: 'Explain Code Line-by-Line', label: 'Line-by-Line Breakdown' },
  { id: 'Debug Programming Error', label: 'Debug Error' },
  { id: 'Practice Exercise', label: 'Practice Exercise' },
] as const;

const SAMPLE_SNIPPETS: Record<
  (typeof CODING_TOPICS)[number],
  { mode: (typeof CODING_MODES)[number]['id']; code: string; prompt: string }
> = {
  Python: {
    mode: 'Explain Code Line-by-Line',
    code: `scores = [78, 85, 92, 67, 88]\npassed = [s for s in scores if s >= 75]\naverage = sum(passed) / len(passed)\nprint(f"Passed: {len(passed)}, Avg: {average:.2f}")`,
    prompt: 'Explain this list comprehension and string formatting line by line.',
  },
  SQL: {
    mode: 'Teach Concept & Example',
    code: `SELECT d.department_name, COUNT(s.student_id) AS total_students, AVG(s.gpa) AS avg_gpa\nFROM students s\nINNER JOIN departments d ON s.dept_id = d.id\nGROUP BY d.department_name\nHAVING AVG(s.gpa) >= 3.2\nORDER BY avg_gpa DESC;`,
    prompt: 'Explain how INNER JOIN, GROUP BY, and HAVING work together in this query.',
  },
  NumPy: {
    mode: 'Teach Concept & Example',
    code: `import numpy as np\n\nmatrix = np.array([[10, 20, 30], [40, 50, 60]])\nnormalized = (matrix - matrix.mean(axis=0)) / matrix.std(axis=0)\nprint(normalized)`,
    prompt: 'Explain NumPy broadcasting and axis=0 column normalization.',
  },
  Pandas: {
    mode: 'Debug Programming Error',
    code: `import pandas as pd\ndf = pd.DataFrame({'name': ['Ali', 'Sara'], 'score': [85, 91]})\nprint(df['scores'].mean())`,
    prompt: 'Why does this throw KeyError: "scores" and how should I fix it safely?',
  },
  Statistics: {
    mode: 'Teach Concept & Example',
    code: '',
    prompt: 'Show a practical Python example calculating correlation (Pearson r) and linear regression p-value between study hours and exam scores.',
  },
  'Machine Learning': {
    mode: 'Teach Concept & Example',
    code: '',
    prompt: 'Provide a practical scikit-learn train/test split and RandomForestClassifier example with accuracy and confusion matrix.',
  },
};

export function CodingTutorView({
  language,
  messages,
  onMessagesChange,
  onLogActivity,
}: CodingTutorViewProps) {
  const [topic, setTopic] = useState<(typeof CODING_TOPICS)[number]>('Python');
  const [level, setLevel] = useState<'Beginner' | 'Intermediate'>('Beginner');
  const [mode, setMode] = useState<(typeof CODING_MODES)[number]['id']>('Teach Concept & Example');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [questionInput, setQuestionInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSample = () => {
    const sample = SAMPLE_SNIPPETS[topic];
    setMode(sample.mode);
    setCodeSnippet(sample.code);
    setQuestionInput(sample.prompt);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = questionInput.trim();
    const code = codeSnippet.trim();
    if ((!q && !code) || loading) return;

    const combinedUserPrompt = code
      ? `${q ? `${q}\n\n` : ''}\`\`\`\n${code}\n\`\`\``
      : q;

    const userMsg: ChatMessage = {
      id: `code-u-${Date.now()}`,
      role: 'user',
      content: combinedUserPrompt,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const baseMessages =
      error && messages.length > 0 && messages[messages.length - 1].role === 'user'
        ? messages.slice(0, -1)
        : messages;
    const nextMessages = [...baseMessages, userMsg];
    onMessagesChange(nextMessages);
    setError(null);
    setLoading(true);

    try {
      const reply = await sendAiChatMessage({
        module: 'coding',
        language,
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        context: {
          codingTopic: topic,
          codingLevel: level,
          codingMode: mode,
        },
      });

      const assistantMsg: ChatMessage = {
        id: `code-a-${Date.now()}`,
        role: 'assistant',
        content: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      onMessagesChange([...nextMessages, assistantMsg]);
      setQuestionInput('');
      setCodeSnippet('');
      onLogActivity(`${topic} Tutor (${level})`, (q || 'Analyzed code snippet').slice(0, 56));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate coding explanation.');
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser || loading) return;
    setError(null);
    setLoading(true);
    void sendAiChatMessage({
      module: 'coding',
      language,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      context: {
        codingTopic: topic,
        codingLevel: level,
        codingMode: mode,
      },
    })
      .then((reply) => {
        onMessagesChange([
          ...messages,
          {
            id: `code-a-${Date.now()}`,
            role: 'assistant',
            content: reply,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        setQuestionInput('');
        setCodeSnippet('');
        onLogActivity(`${topic} Tutor (${level})`, lastUser.content.slice(0, 56));
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to generate coding explanation.');
      })
      .finally(() => setLoading(false));
  };

  return (
    <div className="space-y-6">
      {/* Configuration Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Python &amp; Data Science Tutor
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Learn Python, SQL, NumPy, Pandas, Statistics, and ML with line-by-line explanations and error debugging.
            </p>
          </div>

          <button
            type="button"
            onClick={loadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5 text-blue-600" />
            <span>Load {topic} Example</span>
          </button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <label className="mb-2 block text-xs font-medium text-slate-600">
              Subject Area
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CODING_TOPICS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTopic(item)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    topic === item
                      ? 'bg-[#0B162C] text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4">
            <label className="mb-2 block text-xs font-medium text-slate-600">
              Tutoring Mode
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CODING_MODES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    mode === item.id
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3">
            <label className="mb-2 block text-xs font-medium text-slate-600">
              Skill Level
            </label>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
              {(['Beginner', 'Intermediate'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevel(lvl)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    level === lvl
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Code & Explanation Area */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-slate-500" />
            <h3 className="font-display text-base font-semibold text-slate-900">
              Code Walkthrough &amp; Interactive Console
            </h3>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => onMessagesChange([])}
              className="text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              Clear Session
            </button>
          )}
        </div>

        <ChatMessageList
          messages={messages}
          loading={loading}
          error={error}
          language={language}
          emptyTitle={`${topic} Tutor (${level})`}
          emptyDescription="Paste code for a line-by-line explanation, share an error traceback to debug it, or ask for a practical coding example."
          onRetry={handleRetry}
        />

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Terminal className="h-3.5 w-3.5" />
              <span>Code Snippet or Error Traceback (Optional)</span>
            </label>
            <textarea
              rows={4}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              disabled={loading}
              spellCheck={false}
              placeholder={`# Paste Python, SQL, Pandas code, or an error message here...`}
              className="w-full rounded-lg border border-slate-300 bg-slate-950 px-4 py-3 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              disabled={loading}
              placeholder={
                language === 'roman-urdu'
                  ? `${topic} ke baray mein apna sawal likhein ya code explain karwayein...`
                  : `Ask about ${topic}, request an example, or describe what you want to learn...`
              }
              className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <button
              type="submit"
              disabled={loading || (!questionInput.trim() && !codeSnippet.trim())}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              <span>Run Tutor</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
