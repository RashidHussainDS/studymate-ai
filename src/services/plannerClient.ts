import type { StudyTask, TaskPriority } from '../types';

export interface PlannerAuthStatus {
  needsSetup: boolean;
  authenticated: boolean;
  authMode: 'env' | 'claimed' | 'unconfigured';
}

export class UnauthorizedError extends Error {
  constructor(message = 'Owner authentication required.') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export class SetupAlreadyConfiguredError extends Error {
  authMode: 'env' | 'claimed';
  constructor(message: string, authMode: 'env' | 'claimed' = 'env') {
    super(message);
    this.name = 'SetupAlreadyConfiguredError';
    this.authMode = authMode;
  }
}

async function parseJsonSafe<T>(response: Response): Promise<T & { error?: string }> {
  try {
    return (await response.json()) as T & { error?: string };
  } catch {
    return {} as T & { error?: string };
  }
}

export async function fetchPlannerAuthStatus(token: string | null): Promise<PlannerAuthStatus> {
  const headers: HeadersInit = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch('/api/planner/auth/status', {
    headers,
    cache: 'no-store',
  });
  const data = await parseJsonSafe<PlannerAuthStatus>(response);
  if (!response.ok) {
    throw new Error(data.error || 'Failed to check Study Planner authentication status.');
  }
  return data;
}

export async function setupOwnerPassword(password: string): Promise<{ token: string; expiresAt: number }> {
  const response = await fetch('/api/planner/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJsonSafe<{
    token?: string;
    expiresAt?: number;
    authMode?: 'env' | 'claimed';
  }>(response);
  if (response.status === 409) {
    throw new SetupAlreadyConfiguredError(
      data.error || 'Owner passcode is already configured. Please log in.',
      data.authMode === 'claimed' ? 'claimed' : 'env'
    );
  }
  if (!response.ok || !data.token || typeof data.expiresAt !== 'number') {
    throw new Error(data.error || 'Failed to set up owner password.');
  }
  return { token: data.token, expiresAt: data.expiresAt };
}

export async function loginOwner(password: string): Promise<{ token: string; expiresAt: number }> {
  const response = await fetch('/api/planner/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJsonSafe<{ token: string; expiresAt: number }>(response);
  if (!response.ok || !data.token) {
    throw new Error(data.error || 'Sign-in failed.');
  }
  return data;
}

export async function logoutOwner(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await fetch('/api/planner/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Clearing local in-memory token still locks client state
  }
}

export async function fetchPlannerTasks(token: string): Promise<StudyTask[]> {
  const response = await fetch('/api/planner/tasks', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonSafe<{ tasks: StudyTask[] }>(response);
  if (response.status === 401) {
    throw new UnauthorizedError(data.error);
  }
  if (!response.ok) {
    throw new Error(data.error || 'Failed to load study tasks.');
  }
  return Array.isArray(data.tasks) ? data.tasks : [];
}

export async function createPlannerTask(
  token: string,
  input: { subject: string; title: string; deadline: string; priority: TaskPriority }
): Promise<StudyTask> {
  const response = await fetch('/api/planner/tasks', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{ task: StudyTask }>(response);
  if (response.status === 401) {
    throw new UnauthorizedError(data.error);
  }
  if (!response.ok || !data.task) {
    throw new Error(data.error || 'Failed to create study task.');
  }
  return data.task;
}

export async function updatePlannerTask(
  token: string,
  id: string,
  updates: Partial<{
    subject: string;
    title: string;
    deadline: string;
    priority: TaskPriority;
    completed: boolean;
  }>
): Promise<StudyTask> {
  const response = await fetch(`/api/planner/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(updates),
  });
  const data = await parseJsonSafe<{ task: StudyTask }>(response);
  if (response.status === 401) {
    throw new UnauthorizedError(data.error);
  }
  if (!response.ok || !data.task) {
    throw new Error(data.error || 'Failed to update study task.');
  }
  return data.task;
}

export async function deletePlannerTask(token: string, id: string): Promise<void> {
  const response = await fetch(`/api/planner/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonSafe<{ ok: boolean }>(response);
  if (response.status === 401) {
    throw new UnauthorizedError(data.error);
  }
  if (!response.ok) {
    throw new Error(data.error || 'Failed to delete study task.');
  }
}
