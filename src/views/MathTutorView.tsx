import { useState } from 'react';
import type { FormEvent } from 'react';
import { Calculator, Send, Sparkles } from 'lucide-react';
import type { ChatMessage, LanguageMode } from '../types';
import { sendAiChatMessage } from '../services/aiClient';
import { ChatMessageList } from '../components/ChatMessageList';

interface MathTutorViewProps {
  language: LanguageMode;
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  onLogActivity: (action: string, detail: string) => void;
}

const MATH_TOPICS = [
  'Algebra',
  'Calculus',
  'Statistics',
  'Probability',
  'Linear Algebra',
] as const;

const MATH_MODES = [
  'Solve Step-by-Step',
  'Explain Concept',
  'Generate Practice Questions',
] as const;

const SAMPLE_PROBLEMS: Record<(typeof MATH_TOPICS)[number], string[]> = {
  Algebra: [
    'Solve the quadratic equation 3x^2 - 7x + 2 = 0 by factoring and verify using the quadratic formula.',
    'Simplify and solve for x: log_2(x + 3) + log_2(x - 1) = 5.',
  ],
  Calculus: [
    'Find the derivative of f(x) = x^3 * ln(x) + e^(2x) step by step.',
    'Evaluate the definite integral of (2x + 1) * e^x from 0 to 1 using integration by parts.',
  ],
  Statistics: [
    'Given sample data [12, 15, 18, 22, 23], calculate the mean, sample variance, and sample standard deviation.',
    'Explain p-value and 95% confidence interval with a concrete hypothesis testing example.',
  ],
  Probability: [
    'A fair coin is tossed 8 times. Find the probability of getting at least 6 heads using the binomial distribution.',
    'Explain Bayes Theorem and solve a medical test false-positive probability problem.',
  ],
  'Linear Algebra': [
    'Find the eigenvalues and eigenvectors of the 2x2 matrix [[4, 1], [2, 3]].',
    'Solve the linear system 2x + y = 7 and x - 3y = -7 using Gaussian elimination.',
  ],
};

export function MathTutorView({
  language,
  messages,
  onMessagesChange,
  onLogActivity,
}: MathTutorViewProps) {
  const [topic, setTopic] = useState<(typeof MATH_TOPICS)[number]>('Calculus');
  const [mode, setMode] = useState<(typeof MATH_MODES)[number]>('Solve Step-by-Step');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Exam Level'>('Intermediate');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendPrompt = async (promptText: string, customMode?: (typeof MATH_MODES)[number]) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const activeMode = customMode ?? mode;
    const userMsg: ChatMessage = {
      id: `math-u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const baseMessages =
      error && messages.length > 0 && messages[messages.length - 1].role === 'user'
        ? messages.slice(0, -1)
        : messages;
    const nextMessages = [...baseMessages, userMsg];
    onMessagesChange(nextMessages);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const reply = await sendAiChatMessage({
        module: 'math',
        language,
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        context: {
          mathTopic: topic,
          mathMode: activeMode,
          mathDifficulty: difficulty,
        },
      });

      const assistantMsg: ChatMessage = {
        id: `math-a-${Date.now()}`,
        role: 'assistant',
        content: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      onMessagesChange([...nextMessages, assistantMsg]);
      onLogActivity(`Math Tutor (${topic})`, trimmed.slice(0, 56));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to solve the problem right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const handleGeneratePractice = () => {
    const prompt =
      language === 'roman-urdu'
        ? `${topic} ke liye ${difficulty} level ke 3 practice sawal aur unke step-by-step solutions dein.`
        : `Generate 3 ${difficulty}-level practice problems for ${topic}, followed by clear step-by-step solutions.`;
    void sendPrompt(prompt, 'Generate Practice Questions');
  };

  const handleRetry = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser || loading) return;
    setError(null);
    setLoading(true);
    void sendAiChatMessage({
      module: 'math',
      language,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      context: {
        mathTopic: topic,
        mathMode: mode,
        mathDifficulty: difficulty,
      },
    })
      .then((reply) => {
        onMessagesChange([
          ...messages,
          {
            id: `math-a-${Date.now()}`,
            role: 'assistant',
            content: reply,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        onLogActivity(`Math Tutor (${topic})`, lastUser.content.slice(0, 56));
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to solve the problem right now.');
      })
      .finally(() => setLoading(false));
  };

  return (
    <div className="space-y-6">
      {/* Controls Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Mathematics Tutor
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Enter any math problem for step-by-step derivations, formatted formulas, or generate practice sets.
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={handleGeneratePractice}
            className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Generate Practice Questions</span>
          </button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-2">
              Mathematics Subject
            </label>
            <div className="flex flex-wrap gap-1.5">
              {MATH_TOPICS.map((item) => (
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

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-2">
              Tutoring Mode
            </label>
            <div className="flex flex-wrap gap-1.5">
              {MATH_MODES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setMode(item)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    mode === item
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-2">
              Practice Difficulty
            </label>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
              {(['Beginner', 'Intermediate', 'Exam Level'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficulty(lvl)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    difficulty === lvl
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

        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="mb-2 text-xs font-medium text-slate-500">
            Quick {topic} Examples:
          </div>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROBLEMS[topic].map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={loading}
                onClick={() => setInput(sample)}
                className="max-w-full truncate rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Solution & Chat Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-slate-500" />
            <h3 className="font-display text-base font-semibold text-slate-900">
              Step-by-Step Workspace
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
          emptyTitle={`${topic} Tutor Ready`}
          emptyDescription="Type an equation, word problem, or concept below—or click a sample problem above—to view a step-by-step explanation with rendered formulas."
          onRetry={handleRetry}
        />

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <textarea
            rows={3}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            placeholder={
              language === 'roman-urdu'
                ? `Apna ${topic} ka sawal yahan likhein (masalan: Solve x^2 - 5x + 6 = 0)...`
                : `Enter your ${topic} problem or follow-up question...`
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Tip: Ask follow-up questions in the same thread to clarify any step.
            </span>
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              <span>Solve Problem</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
