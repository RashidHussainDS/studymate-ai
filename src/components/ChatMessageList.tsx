import { useEffect, useRef } from 'react';
import { AlertCircle, Bot, Loader2, RefreshCw, User } from 'lucide-react';
import type { ChatMessage, LanguageMode } from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ChatMessageListProps {
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  language: LanguageMode;
  emptyTitle: string;
  emptyDescription: string;
  onRetry?: () => void;
}

export function ChatMessageList({
  messages,
  loading,
  error,
  language,
  emptyTitle,
  emptyDescription,
  onRetry,
}: ChatMessageListProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, loading, error]);

  if (messages.length === 0 && !loading && !error) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-600 shadow-sm border border-slate-200">
          <Bot className="h-5 w-5" />
        </div>
        <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
          {emptyTitle}
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-slate-600">
          {emptyDescription}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {messages.map((msg) => {
        const isUser = msg.role === 'user';
        return (
          <div
            key={msg.id}
            className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
          >
            {!isUser && (
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B162C] text-white">
                <Bot className="h-4 w-4" />
              </div>
            )}

            <div
              className={`max-w-[88%] rounded-xl px-4 py-3 sm:px-5 sm:py-4 ${
                isUser
                  ? 'bg-[#0B162C] text-white'
                  : 'w-full border border-slate-200 bg-white text-slate-800 shadow-xs'
              }`}
            >
              {isUser ? (
                <div className="whitespace-pre-wrap text-sm leading-relaxed">
                  {msg.content}
                </div>
              ) : (
                <MarkdownRenderer content={msg.content} />
              )}
              <div
                className={`mt-2 text-[11px] tabular-nums ${
                  isUser ? 'text-slate-300' : 'text-slate-400'
                }`}
              >
                {msg.timestamp}
              </div>
            </div>

            {isUser && (
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700">
                <User className="h-4 w-4" />
              </div>
            )}
          </div>
        );
      })}

      {loading && (
        <div className="flex gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B162C] text-white">
            <Bot className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-600 shadow-xs">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            <span>
              {language === 'roman-urdu'
                ? 'StudyMate AI jawab tayyar kar raha hai...'
                : 'StudyMate AI is thinking...'}
            </span>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 self-start rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
