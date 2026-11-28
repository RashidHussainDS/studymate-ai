import type { ActivityEntry, LanguageMode } from '../types';

const LEGACY_TASKS_STORAGE_KEY = 'studymate_tasks_v1';
const ACTIVITY_STORAGE_KEY = 'studymate_activity_v1';
const LANGUAGE_STORAGE_KEY = 'studymate_language_v1';

export function clearLegacyPlannerStorage(): void {
  try {
    localStorage.removeItem(LEGACY_TASKS_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function getLocalDateString(daysOffset = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function loadActivityLog(): ActivityEntry[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Ensure no legacy planner task entries remain in public browser activity log
    return (parsed as ActivityEntry[]).filter((entry) => entry.module !== 'planner');
  } catch {
    return [];
  }
}

export function saveActivityLog(entries: ActivityEntry[]): void {
  try {
    localStorage.setItem(
      ACTIVITY_STORAGE_KEY,
      JSON.stringify(entries.filter((e) => e.module !== 'planner').slice(0, 20))
    );
  } catch {
    // Ignore quota errors cleanly
  }
}

export function loadLanguagePreference(): LanguageMode {
  try {
    const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return raw === 'roman-urdu' ? 'roman-urdu' : 'english';
  } catch {
    return 'english';
  }
}

export function saveLanguagePreference(language: LanguageMode): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Ignore storage errors
  }
}

export function formatDeadlineStatus(deadline: string, completed: boolean): {
  label: string;
  tone: 'done' | 'overdue' | 'soon' | 'normal';
} {
  if (completed) {
    return { label: 'Completed', tone: 'done' };
  }
  if (!deadline) {
    return { label: 'No deadline', tone: 'normal' };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${deadline}T00:00:00`);
  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { label: `Overdue (${Math.abs(diffDays)}d)`, tone: 'overdue' };
  }
  if (diffDays === 0) {
    return { label: 'Due today', tone: 'soon' };
  }
  if (diffDays <= 2) {
    return { label: `Due in ${diffDays}d`, tone: 'soon' };
  }
  return { label: deadline, tone: 'normal' };
}
