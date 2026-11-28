import {
  BookOpen,
  Briefcase,
  Calculator,
  CalendarCheck2,
  Code2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  X,
} from 'lucide-react';
import type { ActiveModule, LanguageMode } from '../types';

interface SidebarProps {
  activeModule: ActiveModule;
  onSelectModule: (module: ActiveModule) => void;
  isPlannerAuthenticated: boolean;
  pendingCount: number;
  completedCount: number;
  language: LanguageMode;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveModule;
  label: string;
  romanUrduLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    romanUrduLabel: 'Dashboard',
    icon: LayoutDashboard,
  },
  {
    id: 'pdf',
    label: 'PDF Study Assistant',
    romanUrduLabel: 'PDF Study Assistant',
    icon: FileText,
  },
  {
    id: 'math',
    label: 'Mathematics Tutor',
    romanUrduLabel: 'Mathematics Tutor',
    icon: Calculator,
  },
  {
    id: 'coding',
    label: 'Python & Data Science',
    romanUrduLabel: 'Python & Data Science',
    icon: Code2,
  },
  {
    id: 'career',
    label: 'Career Assistant',
    romanUrduLabel: 'Career Assistant',
    icon: Briefcase,
  },
  {
    id: 'planner',
    label: 'Study Planner',
    romanUrduLabel: 'Study Planner',
    icon: CalendarCheck2,
  },
];

export function Sidebar({
  activeModule,
  onSelectModule,
  isPlannerAuthenticated,
  pendingCount,
  completedCount,
  language,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleNavClick = (id: ActiveModule) => {
    onSelectModule(id);
    onCloseMobile();
  };

  const total = pendingCount + completedCount;
  const progressPercent = total > 0 ? Math.round((completedCount / total) * 100) : 0;

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[264px] shrink-0 flex-col bg-[#0B162C] text-slate-200 transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Primary Navigation"
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-5">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-lg"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
                StudyMate AI
              </div>
              <div className="text-xs text-slate-400 truncate">
                Academic &amp; Career Suite
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          <div className="px-3 pb-2 text-xs font-medium text-slate-400">
            {language === 'roman-urdu' ? 'Study Modules' : 'Workspace'}
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400'
                  }`}
                />
                <span className="truncate whitespace-nowrap">
                  {language === 'roman-urdu' ? item.romanUrduLabel : item.label}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 p-4">
          <button
            type="button"
            onClick={() => handleNavClick('planner')}
            className="w-full rounded-lg border border-slate-800 bg-slate-900/70 p-3.5 text-left transition-colors hover:border-slate-700 hover:bg-slate-800/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {isPlannerAuthenticated ? (
              <>
                <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-blue-400" />
                    <span>Study Progress</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {progressPercent}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-blue-500 transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
                  <span>{pendingCount} pending</span>
                  <span aria-hidden="true">·</span>
                  <span>{completedCount} completed</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-blue-400" />
                    <span>Study Planner</span>
                  </span>
                  <span className="text-[11px] text-slate-400">Locked</span>
                </div>
                <div className="mt-1.5 text-xs text-slate-400">
                  Owner sign-in required to view private tasks
                </div>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
