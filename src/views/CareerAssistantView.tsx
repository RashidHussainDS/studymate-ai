import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  AlertCircle,
  Briefcase,
  FileCheck2,
  FolderGit2,
  Linkedin,
  Loader2,
  Map,
  MessageSquareQuote,
  Send,
  Upload,
} from 'lucide-react';
import type { ChatMessage, LanguageMode } from '../types';
import { sendAiChatMessage } from '../services/aiClient';
import { extractDocumentText } from '../utils/pdfExtractor';
import { ChatMessageList } from '../components/ChatMessageList';

interface CareerAssistantViewProps {
  language: LanguageMode;
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  onLogActivity: (action: string, detail: string) => void;
}

type CareerToolId = 'cv' | 'interview' | 'roadmap' | 'linkedin' | 'portfolio';

const CAREER_TOOLS: Array<{
  id: CareerToolId;
  label: string;
  icon: typeof FileCheck2;
}> = [
  { id: 'cv', label: 'CV Reviewer', icon: FileCheck2 },
  { id: 'interview', label: 'Interview Prep', icon: MessageSquareQuote },
  { id: 'roadmap', label: 'DS Roadmap', icon: Map },
  { id: 'linkedin', label: 'LinkedIn Post', icon: Linkedin },
  { id: 'portfolio', label: 'Portfolio Projects', icon: FolderGit2 },
];

export function CareerAssistantView({
  language,
  messages,
  onMessagesChange,
  onLogActivity,
}: CareerAssistantViewProps) {
  const cvFileRef = useRef<HTMLInputElement | null>(null);
  const [activeTool, setActiveTool] = useState<CareerToolId>('cv');
  const [targetRole, setTargetRole] = useState('Data Science Intern');

  // Tool-specific form fields
  const [cvText, setCvText] = useState('');
  const [interviewFocus, setInterviewFocus] = useState<'Technical' | 'Behavioral' | 'Mixed'>('Mixed');
  const [roadmapLevel, setRoadmapLevel] = useState<'Beginner' | 'Python Basics' | 'ML Ready'>('Python Basics');
  const [roadmapDuration, setRoadmapDuration] = useState<'3 Months' | '6 Months' | '12 Months'>('6 Months');
  const [linkedinTopic, setLinkedinTopic] = useState('');
  const [linkedinTone, setLinkedinTone] = useState<'Professional' | 'Storytelling' | 'Concise'>('Professional');
  const [portfolioSkills, setPortfolioSkills] = useState('Python, Pandas, SQL, Scikit-Learn');
  const [portfolioDomain, setPortfolioDomain] = useState('FinTech / E-Commerce');

  const [followUp, setFollowUp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importingCv, setImportingCv] = useState(false);
  const [cvImportError, setCvImportError] = useState<string | null>(null);

  const runCareerPrompt = async (promptText: string, toolLabel: string, activityDetail: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `career-u-${Date.now()}`,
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
    setError(null);
    setLoading(true);

    try {
      const reply = await sendAiChatMessage({
        module: 'career',
        language,
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        context: {
          careerTool: toolLabel,
          careerTargetRole: targetRole,
        },
      });

      const assistantMsg: ChatMessage = {
        id: `career-a-${Date.now()}`,
        role: 'assistant',
        content: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      onMessagesChange([...nextMessages, assistantMsg]);
      onLogActivity(`Career: ${toolLabel}`, activityDetail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate career guidance.');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadCvPdf = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportingCv(true);
    setCvImportError(null);
    try {
      const doc = await extractDocumentText(file);
      setCvText(doc.text.slice(0, 12000));
    } catch (err) {
      setCvImportError(err instanceof Error ? err.message : 'Could not extract text from CV PDF.');
    } finally {
      setImportingCv(false);
    }
  };

  const handleToolSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (activeTool === 'cv') {
      if (!cvText.trim()) return;
      void runCareerPrompt(
        `Please review my CV for a "${targetRole}" position. Identify strengths, highlight gaps, and rewrite weak bullet points with measurable impact.\n\nCV Content:\n${cvText}`,
        'CV Reviewer',
        `Reviewed CV for ${targetRole}`
      );
    } else if (activeTool === 'interview') {
      void runCareerPrompt(
        `Generate 6 realistic ${interviewFocus.toLowerCase()} internship/job interview questions for a "${targetRole}" candidate, along with brief structured answer frameworks for each.`,
        'Interview Questions',
        `${interviewFocus} prep for ${targetRole}`
      );
    } else if (activeTool === 'roadmap') {
      void runCareerPrompt(
        `Create a structured ${roadmapDuration} Data Science career roadmap for a student currently at the "${roadmapLevel}" stage aiming for a "${targetRole}" role. Include milestones, key libraries, and portfolio deliverables.`,
        'Data Science Roadmap',
        `${roadmapDuration} roadmap (${roadmapLevel})`
      );
    } else if (activeTool === 'linkedin') {
      if (!linkedinTopic.trim()) return;
      void runCareerPrompt(
        `Write an authentic, ${linkedinTone.toLowerCase()} LinkedIn post for a university student sharing: "${linkedinTopic}". Keep it engaging without buzzword fluff, and include 3-5 relevant hashtags.`,
        'LinkedIn Post Writer',
        linkedinTopic.slice(0, 50)
      );
    } else if (activeTool === 'portfolio') {
      void runCareerPrompt(
        `Recommend 3 standout Data Science / Tech portfolio projects for a student targeting "${targetRole}". Current skills: ${portfolioSkills}. Preferred domain: ${portfolioDomain}. Include dataset sources, architecture steps, and 2 resume bullet examples per project.`,
        'Portfolio Project Advisor',
        `Projects for ${targetRole}`
      );
    }
  };

  const handleFollowUpSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!followUp.trim()) return;
    const text = followUp;
    setFollowUp('');
    const currentToolLabel = CAREER_TOOLS.find((t) => t.id === activeTool)?.label ?? 'Career Guidance';
    void runCareerPrompt(text, currentToolLabel, text.slice(0, 50));
  };

  const handleRetry = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser || loading) return;
    setError(null);
    setLoading(true);
    const currentToolLabel = CAREER_TOOLS.find((t) => t.id === activeTool)?.label ?? 'Career Guidance';
    void sendAiChatMessage({
      module: 'career',
      language,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      context: {
        careerTool: currentToolLabel,
        careerTargetRole: targetRole,
      },
    })
      .then((reply) => {
        onMessagesChange([
          ...messages,
          {
            id: `career-a-${Date.now()}`,
            role: 'assistant',
            content: reply,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        onLogActivity(`Career: ${currentToolLabel}`, lastUser.content.slice(0, 50));
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to generate career guidance.');
      })
      .finally(() => setLoading(false));
  };

  return (
    <div className="space-y-6">
      {/* Tool Selector & Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Career &amp; Internship Assistant
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Polish your CV, prepare for interviews, plan your Data Science roadmap, and build standout projects.
            </p>
          </div>

          <div className="w-full sm:w-64">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Target Role
            </label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g., Data Science Intern"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </div>

        {/* Tool Tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {CAREER_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0B162C] text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tool.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Tool Form */}
        <form onSubmit={handleToolSubmit} className="mt-5 space-y-4 border-t border-slate-100 pt-5">
          {activeTool === 'cv' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-700">
                  Paste Your CV / Resume Text or Upload PDF
                </label>
                <input
                  ref={cvFileRef}
                  type="file"
                  accept=".pdf,.txt"
                  onChange={handleUploadCvPdf}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={importingCv}
                  onClick={() => cvFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {importingCv ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  <span>{importingCv ? 'Extracting...' : 'Import CV PDF'}</span>
                </button>
              </div>
              {cvImportError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{cvImportError}</span>
                </div>
              )}
              <textarea
                rows={5}
                value={cvText}
                onChange={(e) => setCvText(e.target.value)}
                placeholder="Paste your education, skills, projects, and experience bullets here..."
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              <button
                type="submit"
                disabled={loading || importingCv || !cvText.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <FileCheck2 className="h-4 w-4" />
                <span>Review My CV</span>
              </button>
            </div>
          )}

          {activeTool === 'interview' && (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-700">
                  Question Focus
                </label>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
                  {(['Technical', 'Behavioral', 'Mixed'] as const).map((focus) => (
                    <button
                      key={focus}
                      type="button"
                      onClick={() => setInterviewFocus(focus)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        interviewFocus === focus
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {focus}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <MessageSquareQuote className="h-4 w-4" />
                <span>Generate Interview Questions</span>
              </button>
            </div>
          )}

          {activeTool === 'roadmap' && (
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-wrap gap-6">
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-700">
                    Current Stage
                  </label>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
                    {(['Beginner', 'Python Basics', 'ML Ready'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setRoadmapLevel(lvl)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                          roadmapLevel === lvl
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-700">
                    Timeline
                  </label>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
                    {(['3 Months', '6 Months', '12 Months'] as const).map((dur) => (
                      <button
                        key={dur}
                        type="button"
                        onClick={() => setRoadmapDuration(dur)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                          roadmapDuration === dur
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {dur}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 self-start rounded-lg bg-[#0B162C] px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 lg:self-auto"
              >
                <Map className="h-4 w-4" />
                <span>Generate DS Roadmap</span>
              </button>
            </div>
          )}

          {activeTool === 'linkedin' && (
            <div className="space-y-3">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    What would you like to share?
                  </label>
                  <input
                    type="text"
                    value={linkedinTopic}
                    onChange={(e) => setLinkedinTopic(e.target.value)}
                    placeholder="e.g., Built a customer churn prediction model using Pandas and scikit-learn"
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Tone
                  </label>
                  <select
                    value={linkedinTone}
                    onChange={(e) =>
                      setLinkedinTone(e.target.value as 'Professional' | 'Storytelling' | 'Concise')
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="Professional">Professional</option>
                    <option value="Storytelling">Storytelling</option>
                    <option value="Concise">Concise</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={loading || !linkedinTopic.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Linkedin className="h-4 w-4" />
                <span>Write LinkedIn Post</span>
              </button>
            </div>
          )}

          {activeTool === 'portfolio' && (
            <div className="space-y-3">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Your Current Skills
                  </label>
                  <input
                    type="text"
                    value={portfolioSkills}
                    onChange={(e) => setPortfolioSkills(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Preferred Industry / Domain
                  </label>
                  <input
                    type="text"
                    value={portfolioDomain}
                    onChange={(e) => setPortfolioDomain(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <FolderGit2 className="h-4 w-4" />
                <span>Recommend Portfolio Projects</span>
              </button>
            </div>
          )}
        </form>
      </section>

      {/* Career Guidance Output & Follow-Up */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-slate-500" />
            <h3 className="font-display text-base font-semibold text-slate-900">
              Career Mentorship Feed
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
          emptyTitle="Career Assistant Ready"
          emptyDescription="Select one of the five career tools above to review your CV, generate interview prep, build a roadmap, draft a LinkedIn post, or plan portfolio projects."
          onRetry={handleRetry}
        />

        {messages.length > 0 && (
          <form onSubmit={handleFollowUpSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              disabled={loading}
              placeholder={
                language === 'roman-urdu'
                  ? 'Mazeed tabdeeli ya sawal poochein (masalan: bullet points mazeed concise karein)...'
                  : 'Ask a follow-up question or request revisions...'
              }
              className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <button
              type="submit"
              disabled={loading || !followUp.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B162C] px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              <span>Refine</span>
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
