import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// ---------------------------------------------------------------------------
// Owner Authentication & Server-Side Study Planner Store
// ---------------------------------------------------------------------------

const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'planner-store.json');

// Session signing secret from env, or cryptographically random in-memory fallback
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

type TaskPriority = 'high' | 'medium' | 'low';

interface StoredStudyTask {
  id: string;
  subject: string;
  title: string;
  deadline: string;
  priority: TaskPriority;
  completed: boolean;
  createdAt: string;
}

interface PlannerStoreData {
  ownerPasswordHash: string | null;
  tasks: StoredStudyTask[];
}

interface SessionPayload {
  sub: 'owner';
  jti: string;
  iat: number;
  exp: number;
}

const VALID_PRIORITIES = new Set<TaskPriority>(['high', 'medium', 'low']);
const revokedTokens = new Map<string, number>(); // jti -> exp
const failedLoginsByIp = new Map<string, { count: number; resetAt: number }>();

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function readPlannerStore(): PlannerStoreData {
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    return { ownerPasswordHash: null, tasks: [] };
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PlannerStoreData>;
    return {
      ownerPasswordHash:
        typeof parsed.ownerPasswordHash === 'string' && parsed.ownerPasswordHash.includes(':')
          ? parsed.ownerPasswordHash
          : null,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    };
  } catch {
    return { ownerPasswordHash: null, tasks: [] };
  }
}

function writePlannerStore(data: PlannerStoreData): void {
  ensureDataDir();
  const tmpPath = path.resolve(DATA_DIR, `planner-store.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
}

function getEnvPasscode(): string {
  return process.env.OWNER_PASSCODE?.trim() ?? '';
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const actualBuf = crypto.scryptSync(password, salt, 64);
    if (expectedBuf.length !== actualBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  } catch {
    return false;
  }
}

function verifyEnvPasscode(submitted: string, configured: string): boolean {
  const a = crypto.createHash('sha256').update(submitted).digest();
  const b = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

function signSessionToken(): { token: string; expiresAt: number } {
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  const payload: SessionPayload = {
    sub: 'owner',
    jti: crypto.randomUUID(),
    iat: now,
    exp: expiresAt,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt,
  };
}

function verifySessionToken(authHeader: string | undefined): SessionPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBufA = Buffer.from(providedSig, 'utf8');
  const sigBufB = Buffer.from(expectedSig, 'utf8');
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<SessionPayload>;
    if (
      parsed.sub !== 'owner' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }

    // Prune expired revocations opportunistically
    const now = Date.now();
    for (const [jti, exp] of revokedTokens.entries()) {
      if (exp <= now) revokedTokens.delete(jti);
    }
    if (revokedTokens.has(parsed.jti)) {
      return null;
    }

    return parsed as SessionPayload;
  } catch {
    return null;
  }
}

function requireOwnerAuth(req: Request, res: Response, next: NextFunction): void {
  const session = verifySessionToken(req.headers.authorization);
  if (!session) {
    res.status(401).json({ error: 'Owner authentication required to access Study Planner.' });
    return;
  }
  next();
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const record = failedLoginsByIp.get(ip);
  if (!record) return { allowed: true };
  if (record.resetAt <= now) {
    failedLoginsByIp.delete(ip);
    return { allowed: true };
  }
  if (record.count >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((record.resetAt - now) / 1000),
    };
  }
  return { allowed: true };
}

function recordFailedLogin(ip: string): void {
  const now = Date.now();
  const existing = failedLoginsByIp.get(ip);
  if (!existing || existing.resetAt <= now) {
    failedLoginsByIp.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

function clearFailedLogins(ip: string): void {
  failedLoginsByIp.delete(ip);
}

// ---------------------------------------------------------------------------
// Gemini AI Module Configuration
// ---------------------------------------------------------------------------

type ModuleId = 'pdf' | 'math' | 'coding' | 'career';
type LanguageMode = 'english' | 'roman-urdu';

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

interface ModuleContext {
  documentName?: string;
  documentPages?: number;
  documentText?: string;
  mathTopic?: string;
  mathMode?: string;
  mathDifficulty?: string;
  codingTopic?: string;
  codingLevel?: string;
  codingMode?: string;
  careerTool?: string;
  careerTargetRole?: string;
}

interface AiChatRequestBody {
  module: ModuleId;
  language: LanguageMode;
  messages: ChatMessageInput[];
  context?: ModuleContext;
}

const VALID_MODULES = new Set<ModuleId>(['pdf', 'math', 'coding', 'career']);
const VALID_LANGUAGES = new Set<LanguageMode>(['english', 'roman-urdu']);

function buildLanguageInstruction(language: LanguageMode): string {
  if (language === 'roman-urdu') {
    return [
      'LANGUAGE REQUIREMENT (MANDATORY):',
      'You MUST write your entire explanation, headings, bullet points, and guidance in clear, natural Roman Urdu (Urdu written using the English/Latin alphabet, e.g., "Aaiye is concept ko aasan lafzon mein samjhte hain").',
      'Keep standard technical terms, programming keywords, SQL clauses, Python code, and LaTeX math symbols accurate in English/standard notation, while all surrounding explanations and instructions are in Roman Urdu.',
      'Do NOT switch back to full English prose.',
    ].join(' ');
  }
  return [
    'LANGUAGE REQUIREMENT (MANDATORY):',
    'Respond in clear, concise, student-friendly academic English with well-structured headings and bullet points.',
  ].join(' ');
}

function buildSystemInstruction(
  module: ModuleId,
  language: LanguageMode,
  context?: ModuleContext
): string {
  const langRule = buildLanguageInstruction(language);

  if (module === 'pdf') {
    const docName = typeof context?.documentName === 'string' ? context.documentName.slice(0, 160) : 'Uploaded Lecture Notes';
    const docPages = typeof context?.documentPages === 'number' ? context.documentPages : undefined;
    const rawDocText = typeof context?.documentText === 'string' ? context.documentText : '';
    const trimmedDoc = rawDocText.slice(0, 80000);

    return [
      'You are StudyMate AI — PDF Study Assistant, an academic tutor helping university students understand their uploaded lecture notes.',
      langRule,
      `Document Title: ${docName}${docPages ? ` (${docPages} pages)` : ''}.`,
      'Instructions:',
      '- Base your answers primarily and accurately on the extracted lecture document content provided below.',
      '- Explain difficult concepts in simple, intuitive language with concrete examples.',
      '- Use clean Markdown formatting (headings, bullet points, bold key terms, and LaTeX `$...$` / `$$...$$` for any formulas).',
      '- If the student asks something not explicitly covered in the notes, clearly state what is missing from the notes first, and then briefly clarify if helpful.',
      '',
      '--- BEGIN EXTRACTED DOCUMENT CONTENT ---',
      trimmedDoc || '(No document text was provided.)',
      '--- END EXTRACTED DOCUMENT CONTENT ---',
    ].join('\n');
  }

  if (module === 'math') {
    const topic = typeof context?.mathTopic === 'string' ? context.mathTopic.slice(0, 80) : 'General Mathematics';
    const mode = typeof context?.mathMode === 'string' ? context.mathMode.slice(0, 80) : 'Step-by-Step Solution';
    const difficulty = typeof context?.mathDifficulty === 'string' ? context.mathDifficulty.slice(0, 40) : 'University';

    return [
      'You are StudyMate AI — Mathematics Tutor for university students covering Algebra, Calculus, Statistics, Probability, and Linear Algebra.',
      langRule,
      `Selected Topic: ${topic}. Active Mode: ${mode}. Level: ${difficulty}.`,
      'Formatting & Pedagogy Rules:',
      '- Always explain solutions step by step, numbering each logical step clearly.',
      '- Format EVERY mathematical expression, variable, fraction, integral, matrix, or formula using LaTeX (`$...$` for inline math and `$$...$$` on its own line for display equations).',
      '- State the rule or theorem applied at each step (e.g., Product Rule, Bayes Theorem, Row Reduction).',
      '- Double-check all arithmetic and algebraic simplifications before presenting the final answer.',
      '- When generating practice questions, provide numbered problems followed by a clearly separated Solutions section with step-by-step derivations.',
    ].join('\n');
  }

  if (module === 'coding') {
    const topic = typeof context?.codingTopic === 'string' ? context.codingTopic.slice(0, 60) : 'Python';
    const level = typeof context?.codingLevel === 'string' ? context.codingLevel.slice(0, 40) : 'Beginner';
    const mode = typeof context?.codingMode === 'string' ? context.codingMode.slice(0, 60) : 'Concept & Example';

    return [
      'You are StudyMate AI — Python & Data Science Tutor teaching Python, SQL, NumPy, Pandas, Statistics, and Machine Learning.',
      langRule,
      `Focus Subject: ${topic}. Student Level: ${level}. Tutoring Mode: ${mode}.`,
      'Teaching Rules:',
      '- Adapt depth and analogies to the selected student level (Beginner: crystal clear fundamentals, no skipped steps; Intermediate: idiomatic patterns, vectorization, edge cases, complexity).',
      '- When explaining code line by line, show each line or logical block clearly and explain what happens in memory/data structures.',
      '- When debugging an error, identify the exact line/cause, explain why the error occurred, and provide the full corrected code inside fenced code blocks (```python or ```sql).',
      '- Provide practical, runnable examples with sample data/output comments.',
    ].join('\n');
  }

  const tool = typeof context?.careerTool === 'string' ? context.careerTool.slice(0, 80) : 'Career Guidance';
  const targetRole = typeof context?.careerTargetRole === 'string' ? context.careerTargetRole.slice(0, 100) : 'Data Science / Software Internship';

  return [
    'You are StudyMate AI — Career Assistant helping university students prepare for internships, technical roles, and Data Science careers.',
    langRule,
    `Active Career Tool: ${tool}. Target Role: ${targetRole}.`,
    'Guidance Rules:',
    '- Be practical, specific, and tailored to university students and early-career candidates.',
    '- For CV reviews: highlight strengths, point out weak/vague bullets, rewrite bullets using strong action verbs and measurable outcomes, and list missing ATS keywords.',
    '- For interview prep: provide realistic technical + behavioral questions along with concise, structured answering frameworks (e.g., STAR method or technical checkpoints).',
    '- For Data Science roadmaps: organize into clear sequential phases with core skills, libraries, and hands-on milestones.',
    '- For LinkedIn posts: write authentic, engaging, non-cringe posts ready to copy and publish.',
    '- For portfolio projects: propose concrete project titles, datasets, tech stacks, architecture steps, and resume bullet examples.',
  ].join('\n');
}

async function generateWithRetry(
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  systemInstruction: string
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        },
      });
      const text = response.text;
      if (!text || !text.trim()) {
        throw new Error('The AI model returned an empty response. Please try rephrasing your prompt.');
      }
      return text;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('ECONNRESET') || msg.includes('fetch failed');
      if (!isTransient || attempt === 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'StudyMate AI' });
  });

  // -------------------------------------------------------------------------
  // Owner-Only Study Planner Auth Routes
  // -------------------------------------------------------------------------

  app.use('/api/planner', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  app.get('/api/planner/auth/status', (req: Request, res: Response) => {
    const envPasscode = getEnvPasscode();
    const store = readPlannerStore();
    const authMode = envPasscode
      ? 'env'
      : store.ownerPasswordHash
      ? 'claimed'
      : 'unconfigured';
    const needsSetup = authMode === 'unconfigured';
    const session = verifySessionToken(req.headers.authorization);

    res.json({
      needsSetup,
      authenticated: Boolean(session),
      authMode,
    });
  });

  app.post('/api/planner/auth/setup', (req: Request, res: Response) => {
    const envPasscode = getEnvPasscode();
    if (envPasscode) {
      res.status(409).json({
        error: 'Owner passcode is already configured via server secrets. Please log in.',
        needsSetup: false,
        authMode: 'env',
      });
      return;
    }

    const store = readPlannerStore();
    if (store.ownerPasswordHash) {
      res.status(409).json({
        error: 'Owner password has already been set. Please log in.',
        needsSetup: false,
        authMode: 'claimed',
      });
      return;
    }

    const body = req.body as { password?: unknown } | undefined;
    const password = typeof body?.password === 'string' ? body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({
        error: 'Owner password must be between 8 and 128 characters.',
      });
      return;
    }

    const passwordHash = hashPasswordScrypt(password);
    writePlannerStore({
      ownerPasswordHash: passwordHash,
      tasks: store.tasks,
    });

    const { token, expiresAt } = signSessionToken();
    res.status(201).json({ token, expiresAt });
  });

  app.post('/api/planner/auth/login', (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    const rateCheck = checkRateLimit(clientIp);
    if (!rateCheck.allowed) {
      res.status(429).json({
        error: `Too many failed sign-in attempts. Please try again in ${rateCheck.retryAfterSeconds ?? 60} seconds.`,
      });
      return;
    }

    const body = req.body as { password?: unknown } | undefined;
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    const envPasscode = getEnvPasscode();
    const store = readPlannerStore();

    let valid = false;
    if (envPasscode) {
      valid = verifyEnvPasscode(password, envPasscode);
    } else if (store.ownerPasswordHash) {
      valid = verifyPasswordScrypt(password, store.ownerPasswordHash);
    } else {
      res.status(400).json({
        error: 'Owner password has not been set up yet.',
      });
      return;
    }

    if (!valid) {
      recordFailedLogin(clientIp);
      res.status(401).json({ error: 'Incorrect owner passcode.' });
      return;
    }

    clearFailedLogins(clientIp);
    const { token, expiresAt } = signSessionToken();
    res.json({ token, expiresAt });
  });

  app.post('/api/planner/auth/logout', (req: Request, res: Response) => {
    const session = verifySessionToken(req.headers.authorization);
    if (session) {
      revokedTokens.set(session.jti, session.exp);
    }
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // Protected Study Planner CRUD Routes
  // -------------------------------------------------------------------------

  app.get('/api/planner/tasks', requireOwnerAuth, (_req: Request, res: Response) => {
    const store = readPlannerStore();
    res.json({ tasks: store.tasks });
  });

  app.post('/api/planner/tasks', requireOwnerAuth, (req: Request, res: Response) => {
    const body = req.body as Partial<StoredStudyTask> | undefined;
    const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    const deadline = typeof body?.deadline === 'string' ? body.deadline.trim() : '';
    const priority = body?.priority;

    if (!subject || subject.length > 100) {
      res.status(400).json({ error: 'Subject is required (max 100 characters).' });
      return;
    }
    if (!title || title.length > 240) {
      res.status(400).json({ error: 'Task title is required (max 240 characters).' });
      return;
    }
    if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      res.status(400).json({ error: 'Deadline must be in YYYY-MM-DD format.' });
      return;
    }
    if (!priority || !VALID_PRIORITIES.has(priority)) {
      res.status(400).json({ error: 'Priority must be high, medium, or low.' });
      return;
    }

    const newTask: StoredStudyTask = {
      id: `task-${crypto.randomUUID()}`,
      subject,
      title,
      deadline,
      priority,
      completed: false,
      createdAt: new Date().toISOString(),
    };

    const store = readPlannerStore();
    writePlannerStore({
      ownerPasswordHash: store.ownerPasswordHash,
      tasks: [newTask, ...store.tasks],
    });

    res.status(201).json({ task: newTask });
  });

  app.patch('/api/planner/tasks/:id', requireOwnerAuth, (req: Request, res: Response) => {
    const taskId = req.params.id;
    const store = readPlannerStore();
    const idx = store.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) {
      res.status(404).json({ error: 'Study task not found.' });
      return;
    }

    const current = store.tasks[idx];
    const body = req.body as Partial<StoredStudyTask> | undefined;

    let subject = current.subject;
    if (body?.subject !== undefined) {
      if (typeof body.subject !== 'string' || !body.subject.trim() || body.subject.trim().length > 100) {
        res.status(400).json({ error: 'Invalid subject.' });
        return;
      }
      subject = body.subject.trim();
    }

    let title = current.title;
    if (body?.title !== undefined) {
      if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 240) {
        res.status(400).json({ error: 'Invalid task title.' });
        return;
      }
      title = body.title.trim();
    }

    let deadline = current.deadline;
    if (body?.deadline !== undefined) {
      if (typeof body.deadline !== 'string' || (body.deadline.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(body.deadline.trim()))) {
        res.status(400).json({ error: 'Invalid deadline format.' });
        return;
      }
      deadline = body.deadline.trim();
    }

    let priority = current.priority;
    if (body?.priority !== undefined) {
      if (!VALID_PRIORITIES.has(body.priority)) {
        res.status(400).json({ error: 'Invalid priority.' });
        return;
      }
      priority = body.priority;
    }

    let completed = current.completed;
    if (body?.completed !== undefined) {
      if (typeof body.completed !== 'boolean') {
        res.status(400).json({ error: 'Invalid completed status.' });
        return;
      }
      completed = body.completed;
    }

    const updatedTask: StoredStudyTask = {
      ...current,
      subject,
      title,
      deadline,
      priority,
      completed,
    };

    const nextTasks = [...store.tasks];
    nextTasks[idx] = updatedTask;
    writePlannerStore({
      ownerPasswordHash: store.ownerPasswordHash,
      tasks: nextTasks,
    });

    res.json({ task: updatedTask });
  });

  app.delete('/api/planner/tasks/:id', requireOwnerAuth, (req: Request, res: Response) => {
    const taskId = req.params.id;
    const store = readPlannerStore();
    const exists = store.tasks.some((t) => t.id === taskId);
    if (!exists) {
      res.status(404).json({ error: 'Study task not found.' });
      return;
    }

    const nextTasks = store.tasks.filter((t) => t.id !== taskId);
    writePlannerStore({
      ownerPasswordHash: store.ownerPasswordHash,
      tasks: nextTasks,
    });

    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // Public AI Tutor Route (All 4 AI Modules Remain Publicly Accessible)
  // -------------------------------------------------------------------------

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
        res.status(500).json({
          error: 'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as Partial<AiChatRequestBody>;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }

      if (!body.module || !VALID_MODULES.has(body.module)) {
        res.status(400).json({ error: 'Invalid or missing AI module.' });
        return;
      }

      const language: LanguageMode =
        body.language && VALID_LANGUAGES.has(body.language) ? body.language : 'english';

      if (!Array.isArray(body.messages) || body.messages.length === 0) {
        res.status(400).json({ error: 'At least one message is required.' });
        return;
      }

      if (body.messages.length > 40) {
        res.status(400).json({ error: 'Conversation history is too long. Please start a new session.' });
        return;
      }

      const sanitizedContents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
      for (const msg of body.messages) {
        if (
          !msg ||
          (msg.role !== 'user' && msg.role !== 'assistant') ||
          typeof msg.content !== 'string' ||
          !msg.content.trim()
        ) {
          res.status(400).json({ error: 'Each message must have a valid role and non-empty text.' });
          return;
        }
        sanitizedContents.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content.slice(0, 20000) }],
        });
      }

      if (body.module === 'pdf' && (!body.context?.documentText || !body.context.documentText.trim())) {
        res.status(400).json({ error: 'Please upload a readable PDF lecture document before asking questions.' });
        return;
      }

      const systemInstruction = buildSystemInstruction(body.module, language, body.context);
      const reply = await generateWithRetry(sanitizedContents, systemInstruction);

      res.json({ reply });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An unexpected error occurred while generating the AI response.';
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        res.status(403).json({
          error: 'Invalid or unauthorized Gemini API key. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'API rate limit or quota reached. Please wait a moment and try again.',
        });
        return;
      }
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('/{*splat}', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyMate AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StudyMate AI server:', err);
  process.exit(1);
});
