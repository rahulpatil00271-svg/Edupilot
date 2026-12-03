import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { verifyFirebaseToken, type FirebaseAuthRequest } from '../firebaseAuth.ts';
import {
  GeminiServiceError,
  analyzeOnboardingProfile,
  assistEduPilotCode,
  detectKnowledgeGaps,
  discoverEduPilotResources,
  extractPdfTextWithGemini,
  generateEduPilotQuiz,
  generateNotesAndFlashcards,
  generateStudyPlan,
  runPersonalTutor,
  semanticSearchAndAnswer,
  solveDoubtWithAI,
} from '../services/edupilotGemini.ts';

export const edupilotRoutes = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = new Set([
      'image/png',
      'image/jpeg',
      'image/webp',
      'application/pdf',
      'text/plain',
      'text/markdown',
    ]);
    if (!allowed.has(file.mimetype)) {
      cb(new Error('Upload PNG, JPG, WEBP, PDF, TXT, or MD files (max 8 MB).'));
      return;
    }
    cb(null, true);
  },
});

function sendAiError(res: { status: (code: number) => { json: (body: unknown) => void } }, err: unknown) {
  if (err instanceof GeminiServiceError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  res.status(500).json({ error: 'Unexpected AI service error.' });
}

edupilotRoutes.use(verifyFirebaseToken);

edupilotRoutes.post('/onboarding/analyze', async (req: FirebaseAuthRequest, res) => {
  const schema = z.object({
    displayName: z.string().trim().min(1).max(120),
    college: z.string().trim().min(1).max(140),
    branch: z.string().trim().min(1).max(120),
    semester: z.string().trim().min(1).max(40),
    subjects: z.array(z.string().trim().max(80)).min(1).max(12),
    academicGoals: z.string().trim().min(2).max(500),
    learningStyle: z.enum(['Visual', 'Conceptual', 'Step-by-Step', 'Hands-On']),
    dailyStudyMinutes: z.number().int().min(15).max(720),
    selfProficiency: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid onboarding inputs.' });
    return;
  }
  try {
    const result = await analyzeOnboardingProfile(parsed.data);
    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

edupilotRoutes.post('/tutor', async (req, res) => {
  const schema = z.object({
    prompt: z.string().trim().min(2).max(4000),
    subject: z.string().trim().min(1).max(100),
    topic: z.string().trim().max(160).default('General'),
    explanationMode: z.enum(['simple', 'technical', 'step_by_step', 'hint_first', 'practice']).default('simple'),
    complexityLevel: z.string().trim().max(40).default('Standard'),
    learningStyle: z.string().trim().max(40).default('Conceptual'),
    history: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string() })).optional().default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid tutor input.' });
    return;
  }
  try {
    const reply = await runPersonalTutor(parsed.data);
    res.json({ reply });
  } catch (err) {
    sendAiError(res, err);
  }
});

edupilotRoutes.post('/knowledge-gaps', async (req, res) => {
  const schema = z.object({
    branch: z.string().trim().max(120).default('Engineering'),
    quizAttempts: z.array(z.any()).default([]),
    progressRows: z.array(z.any()).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid analytics payload.' });
    return;
  }
  try {
    const analysis = await detectKnowledgeGaps(parsed.data);
    res.json({ analysis });
  } catch (err) {
    sendAiError(res, err);
  }
});

edupilotRoutes.post('/study-plan', async (req, res) => {
  const schema = z.object({
    subject: z.string().trim().min(1).max(100),
    examDate: z.string().trim().min(4).max(30),
    dailyHours: z.number().min(0.5).max(16),
    prepLevel: z.string().trim().min(1).max(40),
    topics: z.array(z.string().trim().max(120)).min(1).max(25),
    feedbackNote: z.string().trim().max(400).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid study plan inputs.' });
    return;
  }
  try {
    const plan = await generateStudyPlan(parsed.data);
    res.json({ plan });
  } catch (err) {
    sendAiError(res, err);
  }
});

edupilotRoutes.post('/notes', (req, res) => {
  upload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message });
      return;
    }

    const body = req.body as { subject?: string; titleHint?: string; sourceText?: string };
    const subject = (body.subject || '').trim();
    const titleHint = (body.titleHint || '').trim();
    const sourceText = (body.sourceText || '').trim();
    const file = req.file;

    if (!subject || (!sourceText && !file)) {
      res.status(400).json({ error: 'Provide a subject and either study text or a PDF/text file.' });
      return;
    }

    let finalSourceText = sourceText;
    let attachment: { mimeType: string; base64Data: string; fileName: string } | undefined;

    if (file) {
      if (file.mimetype === 'text/plain' || file.mimetype === 'text/markdown') {
        finalSourceText = `${sourceText}\n\n${file.buffer.toString('utf8')}`.trim();
      } else {
        attachment = {
          mimeType: file.mimetype,
          base64Data: file.buffer.toString('base64'),
          fileName: file.originalname,
        };
      }
    }

    try {
      const notes = await generateNotesAndFlashcards({
        subject,
        titleHint,
        sourceText: finalSourceText,
        attachment,
      });
      res.json({ notes });
    } catch (err) {
      sendAiError(res, err);
    }
  });
});

edupilotRoutes.post('/quiz', async (req, res) => {
  const schema = z.object({
    subject: z.string().trim().min(1).max(100),
    topic: z.string().trim().min(1).max(160),
    difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Intermediate'),
    questionCount: z.number().int().min(3).max(15).default(5),
    weakConcepts: z.array(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid quiz parameters.' });
    return;
  }
  try {
    const quiz = await generateEduPilotQuiz(parsed.data);
    res.json(quiz);
  } catch (err) {
    sendAiError(res, err);
  }
});

edupilotRoutes.post('/doubt', (req, res) => {
  upload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message });
      return;
    }

    const body = req.body as { subject?: string; questionText?: string; studentAttempt?: string };
    const subject = (body.subject || 'General').trim();
    const questionText = (body.questionText || '').trim();
    const studentAttempt = (body.studentAttempt || '').trim();
    const file = req.file;

    if (!questionText && !file) {
      res.status(400).json({ error: 'Type a question or upload an image/PDF of the problem.' });
      return;
    }

    let attachment: { mimeType: string; base64Data: string; fileName: string } | undefined;
    if (file) {
      attachment = {
        mimeType: file.mimetype,
        base64Data: file.buffer.toString('base64'),
        fileName: file.originalname,
      };
    }

    try {
      const solution = await solveDoubtWithAI({
        subject,
        questionText,
        studentAttempt,
        attachment,
      });
      res.json({ solution });
    } catch (err) {
      sendAiError(res, err);
    }
  });
});

edupilotRoutes.post('/resources/discover', async (req, res) => {
  const schema = z.object({
    topic: z.string().trim().min(2).max(160),
    subject: z.string().trim().min(2).max(100),
    difficulty: z.string().trim().max(40).default('Intermediate'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid topic and subject.' });
    return;
  }
  try {
    const result = await discoverEduPilotResources(parsed.data);
    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

edupilotRoutes.post('/library/extract', (req, res) => {
  upload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message });
      return;
    }
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Attach a PDF, TXT, or MD file.' });
      return;
    }
    try {
      if (file.mimetype === 'text/plain' || file.mimetype === 'text/markdown') {
        res.json({
          fileName: file.originalname,
          contentText: file.buffer.toString('utf8').slice(0, 44000),
        });
        return;
      }
      const extracted = await extractPdfTextWithGemini({
        mimeType: file.mimetype,
        base64Data: file.buffer.toString('base64'),
        fileName: file.originalname,
      });
      res.json({
        fileName: file.originalname,
        contentText: extracted.slice(0, 44000),
      });
    } catch (err) {
      sendAiError(res, err);
    }
  });
});

edupilotRoutes.post('/library/semantic-search', async (req, res) => {
  const schema = z.object({
    query: z.string().trim().min(2).max(500),
    documents: z
      .array(
        z.object({
          id: z.string(),
          title: z.string(),
          subject: z.string(),
          contentText: z.string(),
        })
      )
      .max(25),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid search query.' });
    return;
  }
  try {
    const result = await semanticSearchAndAnswer(parsed.data);
    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

edupilotRoutes.post('/code/assist', async (req, res) => {
  const schema = z.object({
    action: z.enum(['explain', 'debug', 'quality', 'evaluate']),
    language: z.enum(['python', 'cpp', 'java']),
    code: z.string().min(1).max(12000),
    problemPrompt: z.string().max(1500).optional(),
    errorOrNotes: z.string().max(1000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide valid code and language.' });
    return;
  }
  try {
    const feedback = await assistEduPilotCode(parsed.data);
    res.json({ feedback });
  } catch (err) {
    sendAiError(res, err);
  }
});

const JUDGE0_LANG_MAP: Record<'python' | 'cpp' | 'java', number> = {
  python: 71,
  cpp: 54,
  java: 62,
};

edupilotRoutes.post('/code/execute', async (req, res) => {
  const judge0Url = process.env.JUDGE0_API_URL?.trim() || '';
  const judge0Key = process.env.JUDGE0_API_KEY?.trim() || '';
  if (!judge0Url) {
    res.status(503).json({
      available: false,
      error:
        'Sandbox execution (Judge0) is not configured on this server. Set JUDGE0_API_URL to run code remotely, or use AI Evaluate & Debug.',
    });
    return;
  }

  const schema = z.object({
    language: z.enum(['python', 'cpp', 'java']),
    code: z.string().min(1).max(12000),
    stdin: z.string().max(2000).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid code submission.' });
    return;
  }

  try {
    const baseUrl = new URL(judge0Url);
    if (baseUrl.protocol !== 'http:' && baseUrl.protocol !== 'https:') {
      res.status(500).json({ error: 'Invalid Judge0 configuration.' });
      return;
    }

    const endpoint = new URL('/submissions?base64_encoded=false&wait=true', baseUrl).toString();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (judge0Key) {
      headers['X-RapidAPI-Key'] = judge0Key;
    }

    const judgeRes = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        source_code: parsed.data.code,
        language_id: JUDGE0_LANG_MAP[parsed.data.language],
        stdin: parsed.data.stdin,
      }),
    });

    if (!judgeRes.ok) {
      res.status(502).json({ error: `Sandbox returned status ${judgeRes.status}.` });
      return;
    }

    const result = await judgeRes.json();
    res.json({ available: true, result });
  } catch {
    res.status(502).json({ error: 'Could not reach Judge0 execution sandbox.' });
  }
});
