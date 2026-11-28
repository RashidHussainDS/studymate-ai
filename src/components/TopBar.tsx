import { Globe, Menu, Plus } from 'lucide-react';
import type { ActiveModule, LanguageMode } from '../types';

interface TopBarProps {
  activeModule: ActiveModule;
  language: LanguageMode;
  onChangeLanguage: (lang: LanguageMode) => void;
  onOpenMobileMenu: () => void;
  onQuickAddTask: () => void;
}

const MODULE_TITLES: Record<ActiveModule, string> = {
  dashboard: 'Dashboard',
  pdf: 'PDF Study Assistant',
  math: 'Mathematics Tutor',
  coding: 'Python & Data Science Tutor',
  career: 'Career Assistant',
  planner: 'Personal Study Planner',
};

export function TopBar({
  activeModule,
  language,
  onChangeLanguage,
  onOpenMobileMenu,
  onQuickAddTask,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:gap-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden font-medium text-slate-500 sm:inline whitespace-nowrap">
            StudyMate AI
          </span>
          <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="truncate font-display text-sm font-semibold text-slate-900 sm:text-lg">
            {MODULE_TITLES[activeModule]}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <div
          className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 sm:p-1"
          role="group"
          aria-label="Response Language"
        >
          <Globe className="ml-2 mr-1.5 hidden h-3.5 w-3.5 text-slate-500 sm:block" />
          <button
            type="button"
            onClick={() => onChangeLanguage('english')}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 sm:px-2.5 sm:text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              language === 'english'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onChangeLanguage('roman-urdu')}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 sm:px-2.5 sm:text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              language === 'roman-urdu'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Roman Urdu
          </button>
        </div>

        <button
          type="button"
          onClick={onQuickAddTask}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B162C] px-2.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 sm:px-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Add Study Task</span>
          <span className="sm:hidden">Task</span>
        </button>
      </div>
    </header>
  );
}
