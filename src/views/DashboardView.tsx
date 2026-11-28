import {
  ArrowRight,
  Briefcase,
  Calculator,
  CalendarCheck2,
  CheckCircle2,
  Circle,
  Clock,
  Code2,
  FileText,
  Lock,
} from 'lucide-react';
import type { ActiveModule, ActivityEntry, LanguageMode, StudyTask } from '../types';
import { formatDeadlineStatus } from '../utils/storage';

interface DashboardViewProps {
  language: LanguageMode;
  isPlannerAuthenticated: boolean;
  tasks: StudyTask[];
  activities: ActivityEntry[];
  onNavigate: (module: ActiveModule) => void;
  onToggleTask: (id: string) => void;
}

const FEATURE_CARDS: Array<{
  id: Exclude<ActiveModule, 'dashboard'>;
  title: string;
  description: string;
  actionLabel: string;
  icon: typeof FileText;
  accentClass: string;
}> = [
  {
    id: 'pdf',
    title: 'PDF Study Assistant',
    description:
      'Upload lecture slides or notes, extract readable text, and ask focused questions with clear, simple explanations.',
    actionLabel: 'Open PDF Assistant',
    icon: FileText,
    accentClass: 'bg-blue-50 text-blue-700 border-blue-100',
  },
  {
    id: 'math',
    title: 'Mathematics Tutor',
    description:
      'Solve algebra, calculus, statistics, probability, and linear algebra problems step by step with formatted formulas.',
    actionLabel: 'Open Math Tutor',
    icon: Calculator,
    accentClass: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  },
  {
    id: 'coding',
    title: 'Python & Data Science Tutor',
    description:
      'Learn Python, SQL, NumPy, Pandas, and ML with line-by-line code walkthroughs, examples, and error debugging.',
    actionLabel: 'Open Code Tutor',
    icon: Code2,
    accentClass: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  },
  {
    id: 'career',
    title: 'Career Assistant',
    description:
      'Improve your CV, practice internship interviews, build Data Science roadmaps, draft LinkedIn posts, and plan projects.',
    actionLabel: 'Open Career Suite',
    icon: Briefcase,
    accentClass: 'bg-amber-50 text-amber-700 border-amber-100',
  },
  {
    id: 'planner',
    title: 'Personal Study Planner',
    description:
      'Organize coursework by subject, priority, and deadline. Track pending and completed study goals locally.',
    actionLabel: 'Manage Schedule',
    icon: CalendarCheck2,
    accentClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
];

function getModuleIcon(module: ActiveModule) {
  switch (module) {
    case 'pdf':
      return FileText;
    case 'math':
      return Calculator;
    case 'coding':
      return Code2;
    case 'career':
      return Briefcase;
    case 'planner':
      return CalendarCheck2;
    default:
      return Clock;
  }
}

export function DashboardView({
  language,
  isPlannerAuthenticated,
  tasks,
  activities,
  onNavigate,
  onToggleTask,
}: DashboardViewProps) {
  const pendingTasks = tasks
    .filter((t) => !t.completed)
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  const completedCount = tasks.filter((t) => t.completed).length;
  const totalCount = tasks.length;
  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-slate-500">
              {language === 'roman-urdu'
                ? 'Active Language: Roman Urdu · Personal Academic & Career Workspace'
                : 'Active Language: English · Personal Academic & Career Workspace'}
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
              {language === 'roman-urdu'
                ? 'StudyMate AI mein Khush Amdeed'
                : 'Welcome back to StudyMate AI'}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              {language === 'roman-urdu'
                ? 'Apne lecture notes samjhein, math aur Python practice karein, career tayyari karein aur study tasks manage karein.'
                : 'Your personal academic and career assistant for mastering lecture notes, solving mathematics step by step, learning Python & Data Science, and preparing for internships.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('pdf')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <FileText className="h-4 w-4" />
              <span>Upload Lecture PDF</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <CalendarCheck2 className="h-4 w-4" />
              <span>View Study Planner</span>
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-4">
          <div>
            <div className="text-xs text-slate-500">Pending Tasks</div>
            <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {isPlannerAuthenticated ? pendingTasks.length : 'Locked'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Completed Tasks</div>
            <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {isPlannerAuthenticated ? completedCount : 'Locked'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Completion Rate</div>
            <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {isPlannerAuthenticated ? `${completionRate}%` : 'Private'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Recent AI Sessions</div>
            <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {activities.length}
            </div>
          </div>
        </div>
      </section>

      {/* Five Feature Cards */}
      <section aria-labelledby="modules-heading">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3
              id="modules-heading"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Academic &amp; Career Modules
            </h3>
            <p className="text-sm text-slate-500">
              Choose a module to begin studying, coding, or planning.
            </p>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {FEATURE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition-colors hover:border-slate-300"
              >
                <div>
                  <div
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border ${card.accentClass}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h4 className="mt-4 font-display text-base font-semibold text-slate-900">
                    {card.title}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {card.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onNavigate(card.id)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 transition-colors hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                  >
                    <span>{card.actionLabel}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Study Planner Overview & Recent Activity */}
      <section className="grid gap-6 lg:grid-cols-12 items-stretch">
        {/* Study Planner Overview */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Study Planner Overview
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                {isPlannerAuthenticated
                  ? `${pendingTasks.length} pending · ${completedCount} completed`
                  : 'Owner-only private schedule'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {isPlannerAuthenticated ? 'Open Planner' : 'Unlock Planner'}
            </button>
          </div>

          <div className="mt-4 flex-1">
            {!isPlannerAuthenticated ? (
              <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
                <Lock className="h-7 w-7 text-slate-500" />
                <p className="mt-2 text-sm font-medium text-slate-900">
                  Study Planner is private to the owner
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Sign in with your owner password to view, add, or edit personal study tasks. All four AI modules remain open for everyone.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('planner')}
                  className="mt-3 rounded-lg bg-[#0B162C] px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Unlock Study Planner
                </button>
              </div>
            ) : pendingTasks.length === 0 ? (
              <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
                <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                <p className="mt-2 text-sm font-medium text-slate-900">
                  All scheduled study tasks are complete
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Add upcoming assignments, exams, or reading milestones in your planner.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('planner')}
                  className="mt-3 rounded-lg bg-[#0B162C] px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Add Study Task
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingTasks.slice(0, 5).map((task) => {
                  const due = formatDeadlineStatus(task.deadline, task.completed);
                  return (
                    <div
                      key={task.id}
                      className="flex items-start justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <button
                          type="button"
                          onClick={() => onToggleTask(task.id)}
                          className="mt-0.5 shrink-0 text-slate-400 transition-colors hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-full"
                          aria-label={`Mark "${task.title}" as complete`}
                        >
                          <Circle className="h-4.5 w-4.5" />
                        </button>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-slate-900">
                            {task.title}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span>{task.subject}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{task.priority} priority</span>
                          </div>
                        </div>
                      </div>

                      <div
                        className={`shrink-0 text-xs font-medium tabular-nums ${
                          due.tone === 'overdue'
                            ? 'text-red-600'
                            : due.tone === 'soon'
                            ? 'text-amber-600'
                            : 'text-slate-500'
                        }`}
                      >
                        {due.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Recent Activity
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Latest interactions across your study modules
            </p>
          </div>

          <div className="mt-4 flex-1">
            {activities.length === 0 ? (
              <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
                <Clock className="h-7 w-7 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-900">
                  No recent activity yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Upload a PDF, solve a math problem, or run a code session to see your recent study log here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {activities.slice(0, 5).map((item) => {
                  const Icon = getModuleIcon(item.module);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.module)}
                      className="flex w-full items-start gap-3 py-3 text-left transition-colors hover:bg-slate-50/80 rounded-lg px-2 -mx-2 first:pt-1.5"
                    >
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-slate-900">
                          {item.action}
                        </div>
                        <div className="truncate text-xs text-slate-500">
                          {item.detail}
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                        {item.timestamp}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
