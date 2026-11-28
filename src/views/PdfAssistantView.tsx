import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, FormEvent } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ChatMessage, ExtractedPdfDocument, LanguageMode } from '../types';
import { extractDocumentText } from '../utils/pdfExtractor';
import { sendAiChatMessage } from '../services/aiClient';
import { ChatMessageList } from '../components/ChatMessageList';

interface PdfAssistantViewProps {
  language: LanguageMode;
  documentData: ExtractedPdfDocument | null;
  onDocumentLoaded: (doc: ExtractedPdfDocument | null) => void;
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  onLogActivity: (action: string, detail: string) => void;
}

const QUICK_PROMPTS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Summarize Notes',
    prompt: 'Provide a clear, structured summary of the key topics covered in these lecture notes.',
  },
  {
    label: 'Explain Simply',
    prompt: 'Explain the most difficult or technical concepts in this document in simple, beginner-friendly language with everyday examples.',
  },
  {
    label: 'Generate 5 Quiz Questions',
    prompt: 'Create 5 university-level practice quiz questions based strictly on this document, followed by an answer key.',
  },
  {
    label: 'Key Terms & Formulas',
    prompt: 'List the most important definitions, terms, and formulas mentioned in these notes.',
  },
];

export function PdfAssistantView({
  language,
  documentData,
  onDocumentLoaded,
  messages,
  onMessagesChange,
  onLogActivity,
}: PdfAssistantViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [showExtractedText, setShowExtractedText] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [question, setQuestion] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleFileProcess = async (file: File) => {
    setExtracting(true);
    setExtractError(null);
    setAiError(null);
    try {
      const extracted = await extractDocumentText(file);
      onDocumentLoaded(extracted);
      onMessagesChange([]);
      onLogActivity('Uploaded lecture notes', `${extracted.fileName} (${extracted.pageCount} pages)`);
    } catch (err) {
      setExtractError(
        err instanceof Error ? err.message : 'Unable to read the uploaded PDF file.'
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileProcess(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileProcess(file);
    }
  };

  const submitQuestion = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || !documentData || loadingAi) return;

    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMessage: ChatMessage = {
      id: `pdf-u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: nowLabel,
    };

    const baseMessages =
      aiError && messages.length > 0 && messages[messages.length - 1].role === 'user'
        ? messages.slice(0, -1)
        : messages;
    const nextMessages = [...baseMessages, userMessage];
    onMessagesChange(nextMessages);
    setQuestion('');
    setAiError(null);
    setLoadingAi(true);

    try {
      const reply = await sendAiChatMessage({
        module: 'pdf',
        language,
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        context: {
          documentName: documentData.fileName,
          documentPages: documentData.pageCount,
          documentText: documentData.text,
        },
      });

      const assistantMessage: ChatMessage = {
        id: `pdf-a-${Date.now()}`,
        role: 'assistant',
        content: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      onMessagesChange([...nextMessages, assistantMessage]);
      onLogActivity('PDF Study Q&A', `${documentData.fileName}: "${trimmed.slice(0, 48)}"`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate answer.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSubmitForm = (e: FormEvent) => {
    e.preventDefault();
    void submitQuestion(question);
  };

  const handleRetry = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser || !documentData || loadingAi) return;
    setAiError(null);
    setLoadingAi(true);
    void sendAiChatMessage({
      module: 'pdf',
      language,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      context: {
        documentName: documentData.fileName,
        documentPages: documentData.pageCount,
        documentText: documentData.text,
      },
    })
      .then((reply) => {
        onMessagesChange([
          ...messages,
          {
            id: `pdf-a-${Date.now()}`,
            role: 'assistant',
            content: reply,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        onLogActivity('PDF Study Q&A', `${documentData.fileName}: "${lastUser.content.slice(0, 48)}"`);
      })
      .catch((err) => {
        setAiError(err instanceof Error ? err.message : 'Failed to generate answer.');
      })
      .finally(() => setLoadingAi(false));
  };

  return (
    <div className="space-y-6">
      {/* Header & Upload Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              PDF Lecture Notes Assistant
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Upload your course slides or reading PDFs. StudyMate AI extracts the text and answers questions grounded in your notes.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,application/pdf,text/plain"
            onChange={handleFileChange}
            className="hidden"
          />

          {documentData && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowExtractedText((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {showExtractedText ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{showExtractedText ? 'Hide Extracted Text' : 'View Extracted Text'}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B162C] px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Replace PDF</span>
              </button>
            </div>
          )}
        </div>

        {!documentData ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => !extracting && fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !extracting) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              dragActive
                ? 'border-blue-500 bg-blue-50/50'
                : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 hover:bg-slate-50'
            }`}
          >
            {extracting ? (
              <>
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <p className="mt-3 text-sm font-medium text-slate-900">
                  Extracting text from document...
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Reading pages locally in your browser
                </p>
              </>
            ) : (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  Click to upload or drag and drop a PDF file
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Supports lecture PDFs (.pdf) and plain text notes (.txt, .md)
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="mt-5 flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-900">
                  {documentData.fileName}
                </div>
                <div className="text-xs text-slate-500 tabular-nums">
                  {documentData.pageCount} {documentData.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                  {documentData.wordCount.toLocaleString()} words extracted
                  {documentData.truncated ? ' · Truncated at 80,000 characters' : ''}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onDocumentLoaded(null);
                onMessagesChange([]);
                setShowExtractedText(false);
              }}
              className="inline-flex items-center gap-1 self-start text-xs font-medium text-slate-500 hover:text-red-600 sm:self-center"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove</span>
            </button>
          </div>
        )}

        {extractError && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{extractError}</span>
          </div>
        )}

        {showExtractedText && documentData && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-600">
              <span>Extracted Document Text</span>
              <span className="tabular-nums">{documentData.charCount.toLocaleString()} characters</span>
            </div>
            <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700">
              {documentData.text}
            </pre>
          </div>
        )}
      </section>

      {/* Document Q&A Workspace */}
      {documentData && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Ask Questions About Your Notes
              </h3>
              <p className="text-xs text-slate-500">
                Responses follow your selected language ({language === 'roman-urdu' ? 'Roman Urdu' : 'English'})
              </p>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => onMessagesChange([])}
                className="text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                Clear Conversation
              </button>
            )}
          </div>

          <div className="mb-5 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={loadingAi}
                onClick={() => void submitQuestion(item.prompt)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-50"
              >
                {item.label}
              </button>
            ))}
          </div>

          <ChatMessageList
            messages={messages}
            loading={loadingAi}
            error={aiError}
            language={language}
            emptyTitle={`Ready to analyze "${documentData.fileName}"`}
            emptyDescription="Use a quick study prompt above or ask any question about definitions, theorems, or sections in your uploaded notes."
            onRetry={handleRetry}
          />

          <form onSubmit={handleSubmitForm} className="mt-5 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={loadingAi}
              placeholder={
                language === 'roman-urdu'
                  ? 'Apne lecture notes ke mutaliq koi sawal poochein...'
                  : 'Ask a question about your uploaded lecture notes...'
              }
              className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <button
              type="submit"
              disabled={loadingAi || !question.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              <span>Ask AI</span>
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
