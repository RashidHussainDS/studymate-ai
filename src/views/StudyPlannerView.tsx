import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { StudyTask, TaskPriority } from '../types';
import { formatDeadlineStatus, getLocalDateString } from '../utils/storage';

interface StudyPlannerViewProps {
  authLoading: boolean;
  needsSetup: boolean;
  authMode: 'env' | 'claimed' | 'unconfigured';
  isAuthenticated: boolean;
  authError: string | null;
  plannerError: string | null;
  tasksLoading: boolean;
  tasks: StudyTask[];
  onSetupOwner: (password: string) => Promise<void>;
  onLoginOwner: (password: string) => Promise<void>;
  onLogoutOwner: () => Promise<void>;
  onAddTask: (task: Omit<StudyTask, 'id' | 'completed' | 'createdAt'>) => Promise<void>;
  onUpdateTask: (id: string, updates: Partial<Omit<StudyTask, 'id' | 'createdAt'>>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onToggleTask: (id: string) => Promise<void>;
  autoOpenForm?: boolean;
  onAutoOpenHandled?: () => void;
}

export function StudyPlannerView({
  authLoading,
  needsSetup,
  authMode,
  isAuthenticated,
  authError,
  plannerError,
  tasksLoading,
  tasks,
  onSetupOwner,
  onLoginOwner,
  onLogoutOwner,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onToggleTask,
  autoOpenForm,
  onAutoOpenHandled,
}: StudyPlannerViewProps) {
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [localAuthError, setLocalAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [savingTask, setSavingTask] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [deadline, setDeadline] = useState(() => getLocalDateString());
  const [priority, setPriority] = useState<TaskPriority>('medium');

  const openAddForm = () => {
    setEditingTaskId(null);
    setSubject('');
    setTitle('');
    setDeadline(getLocalDateString());
    setPriority('medium');
    setFormOpen(true);
  };

  useEffect(() => {
    if (autoOpenForm && isAuthenticated) {
      openAddForm();
      onAutoOpenHandled?.();
    } else if (autoOpenForm && !authLoading) {
      onAutoOpenHandled?.();
    }
  }, [autoOpenForm, isAuthenticated, authLoading, onAutoOpenHandled]);

  const showSetupForm = needsSetup && authMode === 'unconfigured';

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalAuthError(null);

    if (showSetupForm) {
      if (passwordInput.length < 8) {
        setLocalAuthError('Owner password must be at least 8 characters long.');
        return;
      }
      if (passwordInput !== confirmPasswordInput) {
        setLocalAuthError('Passwords do not match.');
        return;
      }
      setAuthSubmitting(true);
      try {
        await onSetupOwner(passwordInput);
        setPasswordInput('');
        setConfirmPasswordInput('');
      } finally {
        setAuthSubmitting(false);
      }
      return;
    }

    if (!passwordInput) {
      setLocalAuthError('Please enter your owner passcode.');
      return;
    }

    setAuthSubmitting(true);
    try {
      await onLoginOwner(passwordInput);
      setPasswordInput('');
    } finally {
      setAuthSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <section className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-blue-600" />
        <p className="mt-3 text-sm font-medium text-slate-700">
          Checking Study Planner access...
        </p>
      </section>
    );
  }

  if (!isAuthenticated) {
    const displayedError = localAuthError || authError;
    return (
      <section className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-start gap-3.5 border-b border-slate-100 pb-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B162C] text-white">
            {showSetupForm ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {showSetupForm ? 'Set Up Owner-Only Study Planner' : 'Owner Login'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {showSetupForm
                ? 'Create a private owner password to protect your personal study tasks. All four AI modules remain publicly accessible.'
                : 'Enter your owner passcode to unlock and manage your private Study Planner tasks.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {showSetupForm ? 'New Owner Password (min 8 characters)' : 'Owner Passcode'}
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                required
                autoComplete={showSetupForm ? 'new-password' : 'current-password'}
                value={passwordInput}
                onChange={(e) => {
                  setLocalAuthError(null);
                  setPasswordInput(e.target.value);
                }}
                placeholder={showSetupForm ? 'Choose a strong password' : 'Enter owner passcode'}
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          {showSetupForm && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Confirm Owner Password
              </label>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={confirmPasswordInput}
                onChange={(e) => setConfirmPasswordInput(e.target.value)}
                placeholder="Re-enter your owner password"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          )}

          {displayedError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{displayedError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={authSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B162C] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            {authSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{showSetupForm ? 'Set Owner Password & Unlock' : 'Login'}</span>
          </button>

          <p className="text-xs text-slate-500">
            {authMode === 'env'
              ? 'Protected by the server OWNER_PASSCODE secret.'
              : 'You can also override this anytime by setting OWNER_PASSCODE in Settings > Secrets.'}
          </p>
        </form>
      </section>
    );
  }

  const openEditForm = (task: StudyTask) => {
    setEditingTaskId(task.id);
    setSubject(task.subject);
    setTitle(task.title);
    setDeadline(task.deadline);
    setPriority(task.priority);
    setFormOpen(true);
  };

  const handleSaveTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !title.trim() || savingTask) return;

    setSavingTask(true);
    try {
      if (editingTaskId) {
        await onUpdateTask(editingTaskId, {
          subject: subject.trim(),
          title: title.trim(),
          deadline,
          priority,
        });
      } else {
        await onAddTask({
          subject: subject.trim(),
          title: title.trim(),
          deadline,
          priority,
        });
      }
      setFormOpen(false);
      setEditingTaskId(null);
    } finally {
      setSavingTask(false);
    }
  };

  const totalCount = tasks.length;
  const completedCount = tasks.filter((t) => t.completed).length;
  const pendingCount = totalCount - completedCount;
  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const filteredTasks = tasks
    .filter((t) => {
      if (statusFilter === 'pending' && t.completed) return false;
      if (statusFilter === 'completed' && !t.completed) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.title.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return (a.deadline || '9999').localeCompare(b.deadline || '9999');
    });

  return (
    <div className="space-y-6">
      {/* Metrics Strip */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Total Tasks</div>
          <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {totalCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Pending</div>
          <div className="mt-1 font-display text-2xl font-bold text-amber-600 tabular-nums">
            {pendingCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Completed</div>
          <div className="mt-1 font-display text-2xl font-bold text-emerald-600 tabular-nums">
            {completedCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Completion Rate</div>
          <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {completionRate}%
          </div>
        </div>
      </section>

      {plannerError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{plannerError}</span>
        </div>
      )}

      {/* Add / Edit Task Form */}
      {formOpen && (
        <section className="rounded-xl border border-blue-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {editingTaskId ? 'Edit Study Task' : 'Create Study Task'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close task form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSaveTask} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Subject
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Linear Algebra"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="lg:col-span-5">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Task Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Complete Chapter 4 eigenvalue worksheet"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Deadline
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 sm:col-span-2 lg:col-span-12 pt-1">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingTask}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B162C] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {savingTask && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{editingTaskId ? 'Save Changes' : 'Save Task'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Task List & Filters */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Study Schedule &amp; Tasks
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Owner-authenticated private tasks persisted on the server.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-52">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search subject or task..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
              {(['all', 'pending', 'completed'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                    statusFilter === status
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">All Priorities</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>

            <button
              type="button"
              onClick={openAddForm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B162C] px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Task</span>
            </button>

            <button
              type="button"
              onClick={() => void onLogoutOwner()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Lock</span>
            </button>
          </div>
        </div>

        <div className="mt-4">
          {tasksLoading ? (
            <div className="flex items-center justify-center py-12 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-600" />
              <span>Loading your private study tasks...</span>
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
              <Calendar className="h-7 w-7 text-slate-400" />
              <h3 className="mt-3 font-display text-sm font-semibold text-slate-900">
                {tasks.length === 0 ? 'No study tasks yet' : 'No matching tasks found'}
              </h3>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                {tasks.length === 0
                  ? 'Add your first assignment, exam revision, or coding milestone to keep track of deadlines.'
                  : 'Try clearing your search or switching the status/priority filter.'}
              </p>
              {tasks.length === 0 && (
                <button
                  type="button"
                  onClick={openAddForm}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B162C] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add First Study Task</span>
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredTasks.map((task) => {
                const due = formatDeadlineStatus(task.deadline, task.completed);
                return (
                  <div
                    key={task.id}
                    className="flex flex-col justify-between gap-3 py-3.5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center px-2 -mx-2 rounded-lg"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <button
                        type="button"
                        onClick={() => void onToggleTask(task.id)}
                        className="mt-0.5 shrink-0 text-slate-400 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-full"
                        aria-label={
                          task.completed
                            ? `Mark "${task.title}" as pending`
                            : `Mark "${task.title}" as completed`
                        }
                      >
                        {task.completed ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium ${
                            task.completed ? 'text-slate-400 line-through' : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-medium text-slate-700">{task.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`capitalize ${
                              task.priority === 'high'
                                ? 'text-red-600 font-medium'
                                : task.priority === 'medium'
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-500'
                            }`}
                          >
                            {task.priority} priority
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`tabular-nums ${
                              due.tone === 'overdue'
                                ? 'font-medium text-red-600'
                                : due.tone === 'soon'
                                ? 'font-medium text-amber-600'
                                : due.tone === 'done'
                                ? 'text-emerald-600'
                                : 'text-slate-500'
                            }`}
                          >
                            {due.label}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => openEditForm(task)}
                        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        aria-label={`Edit "${task.title}"`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteTask(task.id)}
                        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                        aria-label={`Delete "${task.title}"`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
