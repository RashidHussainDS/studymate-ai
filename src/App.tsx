import { useEffect, useState } from 'react';
import type {
  ActiveModule,
  ActivityEntry,
  ChatMessage,
  ExtractedPdfDocument,
  LanguageMode,
  StudyTask,
} from './types';
import {
  clearLegacyPlannerStorage,
  loadActivityLog,
  loadLanguagePreference,
  saveActivityLog,
  saveLanguagePreference,
} from './utils/storage';
import {
  createPlannerTask,
  deletePlannerTask,
  fetchPlannerAuthStatus,
  fetchPlannerTasks,
  loginOwner,
  logoutOwner,
  SetupAlreadyConfiguredError,
  setupOwnerPassword,
  UnauthorizedError,
  updatePlannerTask,
} from './services/plannerClient';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardView } from './views/DashboardView';
import { PdfAssistantView } from './views/PdfAssistantView';
import { MathTutorView } from './views/MathTutorView';
import { CodingTutorView } from './views/CodingTutorView';
import { CareerAssistantView } from './views/CareerAssistantView';
import { StudyPlannerView } from './views/StudyPlannerView';

export default function App() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [language, setLanguage] = useState<LanguageMode>(() => loadLanguagePreference());
  const [activities, setActivities] = useState<ActivityEntry[]>(() => loadActivityLog());
  const [autoOpenTaskForm, setAutoOpenTaskForm] = useState(false);

  // Owner-only Study Planner auth & state (Bearer token held strictly in memory)
  const [plannerToken, setPlannerToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [authMode, setAuthMode] = useState<'env' | 'claimed' | 'unconfigured'>('unconfigured');
  const [authError, setAuthError] = useState<string | null>(null);
  const [plannerError, setPlannerError] = useState<string | null>(null);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasks, setTasks] = useState<StudyTask[]>([]);

  // Session state preserved when switching modules
  const [pdfDocument, setPdfDocument] = useState<ExtractedPdfDocument | null>(null);
  const [pdfMessages, setPdfMessages] = useState<ChatMessage[]>([]);
  const [mathMessages, setMathMessages] = useState<ChatMessage[]>([]);
  const [codingMessages, setCodingMessages] = useState<ChatMessage[]>([]);
  const [careerMessages, setCareerMessages] = useState<ChatMessage[]>([]);

  const syncAuthStatus = async (tokenToVerify: string | null, showLoader = false) => {
    if (showLoader) {
      setAuthLoading(true);
    }
    try {
      const status = await fetchPlannerAuthStatus(tokenToVerify);
      setNeedsSetup(status.needsSetup);
      setAuthMode(status.authMode);
      if (tokenToVerify && !status.authenticated) {
        setPlannerToken(null);
        setTasks([]);
        setAuthError('Your Study Planner session expired. Please log in again.');
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to verify Study Planner authentication status.'
      );
    } finally {
      if (showLoader) {
        setAuthLoading(false);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    clearLegacyPlannerStorage();
    fetchPlannerAuthStatus(null)
      .then((status) => {
        if (cancelled) return;
        setNeedsSetup(status.needsSetup);
        setAuthMode(status.authMode);
      })
      .catch((err) => {
        if (cancelled) return;
        setAuthError(
          err instanceof Error ? err.message : 'Unable to verify Study Planner authentication status.'
        );
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (activeModule === 'planner' && !authLoading) {
      setAuthError(null);
      void syncAuthStatus(plannerToken, false);
    }
  }, [activeModule]);

  const handleLanguageChange = (nextLang: LanguageMode) => {
    setLanguage(nextLang);
    saveLanguagePreference(nextLang);
  };

  const logActivity = (module: ActiveModule, action: string, detail: string) => {
    if (module === 'planner') return;
    const entry: ActivityEntry = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      module,
      action,
      detail,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setActivities((prev) => {
      const updated = [entry, ...prev].slice(0, 20);
      saveActivityLog(updated);
      return updated;
    });
  };

  const handleSessionExpired = (message?: string) => {
    setPlannerToken(null);
    setTasks([]);
    setAuthError(message || 'Your Study Planner session expired. Please sign in again.');
  };

  const loadAuthenticatedTasks = async (token: string) => {
    setTasksLoading(true);
    setPlannerError(null);
    try {
      const loaded = await fetchPlannerTasks(token);
      setTasks(loaded);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
      } else {
        setPlannerError(err instanceof Error ? err.message : 'Failed to load study tasks.');
      }
    } finally {
      setTasksLoading(false);
    }
  };

  const handleSetupOwner = async (password: string) => {
    setAuthError(null);
    try {
      const { token } = await setupOwnerPassword(password);
      setPlannerToken(token);
      setNeedsSetup(false);
      setAuthMode('claimed');
      await loadAuthenticatedTasks(token);
    } catch (err) {
      if (err instanceof SetupAlreadyConfiguredError) {
        setNeedsSetup(false);
        setAuthMode(err.authMode);
        setAuthError(err.message);
        return;
      }
      setAuthError(err instanceof Error ? err.message : 'Failed to configure owner password.');
    }
  };

  const handleLoginOwner = async (password: string) => {
    setAuthError(null);
    try {
      const { token } = await loginOwner(password);
      setNeedsSetup(false);
      setPlannerToken(token);
      await loadAuthenticatedTasks(token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Incorrect owner passcode.');
    }
  };

  const handleLogoutOwner = async () => {
    const activeToken = plannerToken;
    setPlannerToken(null);
    setTasks([]);
    setPlannerError(null);
    setAuthError(null);
    await logoutOwner(activeToken);
    await syncAuthStatus(null, false);
  };

  const handleAddTask = async (taskInput: Omit<StudyTask, 'id' | 'completed' | 'createdAt'>) => {
    if (!plannerToken) return;
    setPlannerError(null);
    try {
      const created = await createPlannerTask(plannerToken, taskInput);
      setTasks((prev) => [created, ...prev]);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
      } else {
        setPlannerError(err instanceof Error ? err.message : 'Failed to add study task.');
      }
    }
  };

  const handleUpdateTask = async (
    id: string,
    updates: Partial<Omit<StudyTask, 'id' | 'createdAt'>>
  ) => {
    if (!plannerToken) return;
    setPlannerError(null);
    try {
      const updated = await updatePlannerTask(plannerToken, id, updates);
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
      } else {
        setPlannerError(err instanceof Error ? err.message : 'Failed to update study task.');
      }
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (!plannerToken) return;
    setPlannerError(null);
    try {
      await deletePlannerTask(plannerToken, id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleSessionExpired(err.message);
      } else {
        setPlannerError(err instanceof Error ? err.message : 'Failed to delete study task.');
      }
    }
  };

  const handleToggleTask = async (id: string) => {
    if (!plannerToken) return;
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    await handleUpdateTask(id, { completed: !target.completed });
  };

  const handleQuickAddTask = () => {
    setAutoOpenTaskForm(Boolean(plannerToken));
    setActiveModule('planner');
  };

  const isPlannerAuthenticated = Boolean(plannerToken);
  const pendingCount = tasks.filter((t) => !t.completed).length;
  const completedCount = tasks.length - pendingCount;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        isPlannerAuthenticated={isPlannerAuthenticated}
        pendingCount={pendingCount}
        completedCount={completedCount}
        language={language}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeModule={activeModule}
          language={language}
          onChangeLanguage={handleLanguageChange}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickAddTask={handleQuickAddTask}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {activeModule === 'dashboard' && (
            <DashboardView
              language={language}
              isPlannerAuthenticated={isPlannerAuthenticated}
              tasks={tasks}
              activities={activities}
              onNavigate={setActiveModule}
              onToggleTask={(id) => void handleToggleTask(id)}
            />
          )}

          {activeModule === 'pdf' && (
            <PdfAssistantView
              language={language}
              documentData={pdfDocument}
              onDocumentLoaded={setPdfDocument}
              messages={pdfMessages}
              onMessagesChange={setPdfMessages}
              onLogActivity={(action, detail) => logActivity('pdf', action, detail)}
            />
          )}

          {activeModule === 'math' && (
            <MathTutorView
              language={language}
              messages={mathMessages}
              onMessagesChange={setMathMessages}
              onLogActivity={(action, detail) => logActivity('math', action, detail)}
            />
          )}

          {activeModule === 'coding' && (
            <CodingTutorView
              language={language}
              messages={codingMessages}
              onMessagesChange={setCodingMessages}
              onLogActivity={(action, detail) => logActivity('coding', action, detail)}
            />
          )}

          {activeModule === 'career' && (
            <CareerAssistantView
              language={language}
              messages={careerMessages}
              onMessagesChange={setCareerMessages}
              onLogActivity={(action, detail) => logActivity('career', action, detail)}
            />
          )}

          {activeModule === 'planner' && (
            <StudyPlannerView
              authLoading={authLoading}
              needsSetup={needsSetup}
              authMode={authMode}
              isAuthenticated={isPlannerAuthenticated}
              authError={authError}
              plannerError={plannerError}
              tasksLoading={tasksLoading}
              tasks={tasks}
              onSetupOwner={handleSetupOwner}
              onLoginOwner={handleLoginOwner}
              onLogoutOwner={handleLogoutOwner}
              onAddTask={handleAddTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onToggleTask={handleToggleTask}
              autoOpenForm={autoOpenTaskForm}
              onAutoOpenHandled={() => setAutoOpenTaskForm(false)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
