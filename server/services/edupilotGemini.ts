import { GoogleGenAI, Type } from '@google/genai';
import { config } from '../config.ts';

export class GeminiServiceError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

function getAiClient(): GoogleGenAI {
  if (!config.geminiApiKey || config.geminiApiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiServiceError(
      503,
      'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey: config.geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeAiError(err: unknown): never {
  if (err instanceof GeminiServiceError) throw err;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403') || lower.includes('401')) {
    throw new GeminiServiceError(502, 'Gemini API key is invalid or lacks permission. Check Settings > Secrets.');
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    throw new GeminiServiceError(429, 'AI rate limit reached. Please wait briefly and try again.');
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    throw new GeminiServiceError(502, `Model "${config.geminiModel}" is unavailable.`);
  }
  throw new GeminiServiceError(502, 'AI service temporarily unavailable. Please retry.');
}

async function withRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (retries > 0 && (msg.includes('503') || msg.includes('timeout') || msg.includes('network'))) {
      await new Promise((r) => setTimeout(r, 800));
      return withRetry(fn, retries - 1);
    }
    throw err;
  }
}

export async function analyzeOnboardingProfile(input: {
  displayName: string;
  college: string;
  branch: string;
  semester: string;
  subjects: string[];
  academicGoals: string;
  learningStyle: string;
  dailyStudyMinutes: number;
  selfProficiency: string;
}) {
  const ai = getAiClient();
  const prompt = `Analyze this college student's onboarding questionnaire and produce a tailored learning profile.
Student: ${input.displayName}
College: ${input.college}
Branch: ${input.branch}, Semester: ${input.semester}
Subjects: ${input.subjects.join(', ')}
Academic Goals: ${input.academicGoals}
Learning Style: ${input.learningStyle}
Daily Availability: ${input.dailyStudyMinutes} minutes
Self-assessed Proficiency: ${input.selfProficiency}

Return JSON with:
- aiProfileSummary: 2-3 sentence honest, encouraging academic diagnosis and strategy tailored to their branch and goals.
- aiComplexityLevel: one of "Foundational", "Standard", or "Rigorous".
- aiConfidence: initial confidence score between 0.35 and 0.65 (since we only have self-assessment evidence so far—never pretend 100% certainty before quiz evidence!).
- dailyObjectives: 3 concise actionable study objectives for today.`;

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: config.geminiModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              aiProfileSummary: { type: Type.STRING },
              aiComplexityLevel: { type: Type.STRING },
              aiConfidence: { type: Type.NUMBER },
              dailyObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['aiProfileSummary', 'aiComplexityLevel', 'aiConfidence', 'dailyObjectives'],
          },
        },
      })
    );
    const parsed = JSON.parse(response.text?.trim() || '{}') as {
      aiProfileSummary?: string;
      aiComplexityLevel?: 'Foundational' | 'Standard' | 'Rigorous';
      aiConfidence?: number;
      dailyObjectives?: string[];
    };
    const complexity =
      parsed.aiComplexityLevel === 'Foundational' ||
      parsed.aiComplexityLevel === 'Rigorous' ||
      parsed.aiComplexityLevel === 'Standard'
        ? parsed.aiComplexityLevel
        : 'Standard';
    return {
      aiProfileSummary: parsed.aiProfileSummary || 'Personalized baseline created from your onboarding inputs.',
      aiComplexityLevel: complexity,
      aiConfidence: typeof parsed.aiConfidence === 'number' ? Math.min(0.7, Math.max(0.3, parsed.aiConfidence)) : 0.45,
      dailyObjectives: parsed.dailyObjectives?.slice(0, 4) || [],
    };
  } catch (err) {
    normalizeAiError(err);
  }
}

export async function runPersonalTutor(input: {
  prompt: string;
  subject: string;
  topic: string;
  explanationMode: 'simple' | 'technical' | 'step_by_step' | 'hint_first' | 'practice';
  complexityLevel: string;
  learningStyle: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
}) {
  const ai = getAiClient();

  const modeDirectives: Record<typeof input.explanationMode, string> = {
    simple: 'Explain intuitively from first principles with a concrete real-world analogy suitable for rapid understanding.',
    technical: 'Provide rigorous university-level formal definitions, mathematical notation, edge cases, and precision.',
    step_by_step: 'Break the concept or problem into sequential logical steps and verify each transition.',
    hint_first: 'Do NOT give away the full final answer immediately. Provide 2 structured hints and a guiding question so the student reasons through it first.',
    practice: 'Present 2 calibrated practice problems with progressive difficulty and invite the student to attempt them; check for misconceptions.',
  };

  const systemInstruction = [
    'You are EDUPILOT AI, a personal academic mentor for college students.',
    `Subject: ${input.subject} | Topic: ${input.topic || 'General'}.`,
    `Student Adaptation: Complexity = ${input.complexityLevel}, Preferred Style = ${input.learningStyle}.`,
    `Active Pedagogy Mode: ${modeDirectives[input.explanationMode]}`,
    'Always detect potential student misconceptions in their question, address them kindly, and end with one concise check-for-understanding prompt.',
  ].join('\n');

  const contents = [
    ...input.history.slice(-10).map((m) => ({
      role: m.role === 'user' ? ('user' as const) : ('model' as const),
      parts: [{ text: m.text }],
    })),
    { role: 'user' as const, parts: [{ text: input.prompt }] },
  ];

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: config.geminiModel,
        contents,
        config: { systemInstruction },
      })
    );
    return response.text?.trim() || 'Unable to generate tutor response.';
  } catch (err) {
    normalizeAiError(err);
  }
}

export async function detectKnowledgeGaps(input: {
  branch: string;
  quizAttempts: Array<{ subject: string; topic: string; accuracy: number; weakConcepts: string[] }>;
  progressRows: Array<{ topicTitle: string; masteryScore: number; mistakesCount?: number; minutesSpent: number }>;
}) {
  const ai = getAiClient();
  const prompt = `Analyze this college student's real performance evidence and detect concrete knowledge gaps.
Branch: ${input.branch}
Recent Quiz Attempts: ${JSON.stringify(input.quizAttempts.slice(0, 12))}
Topic Progress: ${JSON.stringify(input.progressRows.slice(0, 15))}

Return JSON with:
- summary: honest 2-sentence diagnosis (if data is sparse, explicitly mention low evidence confidence rather than pretending certainty).
- weakConcepts: array of up to 4 items { concept, severity ("High"|"Medium"), rootCause, actionStep }.
- nextRecommendedTopic: string naming the highest-impact next topic to focus on.`;

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: config.geminiModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              weakConcepts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    concept: { type: Type.STRING },
                    severity: { type: Type.STRING },
                    rootCause: { type: Type.STRING },
                    actionStep: { type: Type.STRING },
                  },
                  required: ['concept', 'severity', 'rootCause', 'actionStep'],
                },
              },
              nextRecommendedTopic: { type: Type.STRING },
            },
            required: ['summary', 'weakConcepts', 'nextRecommendedTopic'],
          },
        },
      })
    );
    return JSON.parse(response.text?.trim() || '{}');
  } catch (err) {
    normalizeAiError(err);
  }
}

export async function generateStudyPlan(input: {
  subject: string;
  examDate: string;
  dailyHours: number;
  prepLevel: string;
  topics: string[];
  feedbackNote?: string;
}) {
  const ai = getAiClient();
  const prompt = `Build a realistic daily and weekly college exam study plan.
Subject: ${input.subject}
Target Exam Date: ${input.examDate}
Available Daily Study Hours: ${input.dailyHours}
Current Preparation Level: ${input.prepLevel}
Topics to Cover: ${input.topics.join(', ')}
${input.feedbackNote ? `Student Adjustment Request: ${input.feedbackNote}` : ''}

Return JSON with:
- scheduleMarkdown: clean markdown weekly & daily breakdown respecting the dailyHours budget and leaving buffer days for mock revision.
- tasks: array of 5 to 10 concrete tasks { dayLabel, title, durationMinutes, priority ("High"|"Medium") }.`;

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: config.geminiModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              scheduleMarkdown: { type: Type.STRING },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayLabel: { type: Type.STRING },
                    title: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                    priority: { type: Type.STRING },
                  },
                  required: ['dayLabel', 'title', 'durationMinutes', 'priority'],
                },
              },
            },
            required: ['scheduleMarkdown', 'tasks'],
          },
        },
      })
    );
    return JSON.parse(response.text?.trim() || '{}');
  } catch (err) {
    normalizeAiError(err);
  }
}

export async function generateNotesAndFlashcards(input: {
  subject: string;
  titleHint: string;
  sourceText?: string;
  attachment?: { mimeType: string; base64Data: string; fileName: string };
}) {
  const ai = getAiClient();
  const parts: Array<Record<string, unknown>> = [];
  if (input.attachment) {
    parts.push({
      inlineData: {
        mimeType: input.attachment.mimeType,
        data: input.attachment.base64Data,
      },
    });
  }
  parts.push({
    text: `Generate comprehensive college study materials for subject "${input.subject}" (${input.titleHint || 'Study Material'}).
${input.sourceText ? `\nSource Material:\n${input.sourceText.slice(0, 25000)}` : ''}

If an uploaded PDF is blank or unreadable, state that clearly in summary rather than inventing content.
Return JSON with:
- title: concise descriptive title
- summary: crisp executive summary
- structuredNotes: detailed markdown notes with sections and key takeaways
- definitions: array of { term, definition }
- formulas: array of key formulas or core rules as strings
- flashcards: array of 4 to 8 { front, back }
- practiceQuestions: array of 3 { question, answerHint }`,
  });

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: config.geminiModel,
        contents: [{ role: 'user', parts }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              structuredNotes: { type: Type.STRING },
              definitions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    definition: { type: Type.STRING },
                  },
                  required: ['term', 'definition'],
                },
              },
              formulas: { type: Type.ARRAY, items: { type: Type.STRING } },
              flashcards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                  },
                  required: ['front', 'back'],
                },
              },
              practiceQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    answerHint: { type: Type.STRING },
                  },
                  required: ['question', 'answerHint'],
                },
              },
            },
            required: ['title', 'summary', 'structuredNotes', 'definitions', 'formulas', 'flashcards', 'practiceQuestions'],
          },
        },
      })
    );
    return JSON.parse(response.text?.trim() || '{}');
  } catch (err) {
    normalizeAiError(err);
  }
}

export async function generateEduPilotQuiz(input: {
  subject: string;
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  questionCount: number;
  weakConcepts?: string[];
}) {
  const ai = getAiClient();
  const count = Math.min(Math.max(input.questionCount, 3), 15);
  const prompt = `Create ${count} original college-level MCQ questions.
Subject: ${input.subject}
Topic: ${input.topic}
Difficulty: ${input.difficulty}
${input.weakConcepts?.length ? `Prioritize reinforcing these weak concepts: ${input.weakConcepts.join(', ')}` : ''}

Return JSON with questions: [{ questionText, options (4 strings), correctIndex (0-3), explanation, conceptTag }].`;

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: config.geminiModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    questionText: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                    conceptTag: { type: Type.STRING },
                  },
                  required: ['questionText', 'options', 'correctIndex', 'explanation', 'conceptTag'],
                },
              },
            },
            required: ['questions'],
          },
        },
      })
    );
    return JSON.parse(response.text?.trim() || '{"questions":[]}');
  } catch (err) {
    normalizeAiError(err);
  }
}

export async function solveDoubtWithAI(input: {
  subject: string;
  questionText: string;
  studentAttempt?: string;
  attachment?: { mimeType: string; base64Data: string; fileName: string };
}) {
  const ai = getAiClient();
  const parts: Array<Record<string, unknown>> = [];
  if (input.attachment) {
    parts.push({
      inlineData: {
        mimeType: input.attachment.mimeType,
        data: input.attachment.base64Data,
      },
    });
  }
  parts.push({
    text: `You are EDUPILOT AI Doubt Solver for subject "${input.subject}".
Student Question: ${input.questionText || 'See attached image/document.'}
${input.studentAttempt ? `Student's Attempt / Understanding: ${input.studentAttempt}` : ''}

If the uploaded image/file is unreadable or cropped, honestly ask the student to upload a clearer image instead of guessing.
Otherwise structure your response strictly in JSON:
- understoodQuestion: clear restatement of the problem
- underlyingConcept: the core theoretical principle tested
- stepByStepSolution: clear markdown walkthrough
- similarPracticeProblem: one fresh practice problem for the student to solve next
- understandingEvaluation: constructive evaluation of the student's attempt (or guidance on what to check first if no attempt provided).`,
  });

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: config.geminiModel,
        contents: [{ role: 'user', parts }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              understoodQuestion: { type: Type.STRING },
              underlyingConcept: { type: Type.STRING },
              stepByStepSolution: { type: Type.STRING },
              similarPracticeProblem: { type: Type.STRING },
              understandingEvaluation: { type: Type.STRING },
            },
            required: [
              'understoodQuestion',
              'underlyingConcept',
              'stepByStepSolution',
              'similarPracticeProblem',
              'understandingEvaluation',
            ],
          },
        },
      })
    );
    return JSON.parse(response.text?.trim() || '{}');
  } catch (err) {
    normalizeAiError(err);
  }
}

export async function discoverEduPilotResources(input: {
  topic: string;
  subject: string;
  difficulty: string;
}) {
  const ai = getAiClient();
  const prompt = `Recommend authoritative college-level educational resources for "${input.topic}" in "${input.subject}" at "${input.difficulty}" level.
Prioritize official documentation, MIT OpenCourseWare, NPTEL, Khan Academy, GeeksforGeeks, and reputable educational YouTube channels. Provide a concise 2-sentence study tip. Only cite real links discovered via Google Search.`;

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: config.geminiModel,
        contents: prompt,
        config: { tools: [{ googleSearch: {} }] },
      })
    );
    const summary = response.text?.trim() || '';
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const seen = new Set<string>();
    const resources: Array<{
      title: string;
      source: string;
      resourceType: string;
      url: string;
      description: string;
      duration: string;
      difficulty: string;
    }> = [];

    for (const chunk of chunks) {
      const web = (chunk as { web?: { uri?: string; title?: string } }).web;
      if (!web?.uri || !web.uri.startsWith('http') || seen.has(web.uri)) continue;
      seen.add(web.uri);

      const lower = web.uri.toLowerCase();
      let resourceType = 'Article';
      let duration = '15–25 min';
      if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
        resourceType = 'YouTube';
        duration = '20–45 min';
      } else if (lower.includes('docs.') || lower.includes('developer.mozilla') || lower.includes('cppreference')) {
        resourceType = 'Documentation';
        duration = 'Reference';
      } else if (lower.includes('.edu') || lower.includes('nptel') || lower.includes('ocw.mit')) {
        resourceType = 'Open-Source Course';
        duration = '45–60 min';
      } else if (lower.includes('leetcode') || lower.includes('hackerrank') || lower.includes('geeksforgeeks')) {
        resourceType = 'Practice';
        duration = '30 min';
      }

      let host = 'Web Resource';
      try {
        host = new URL(web.uri).hostname.replace(/^www\./, '');
      } catch {
        // ignore
      }

      resources.push({
        title: web.title?.trim() || `${input.topic} — ${host}`,
        source: host,
        resourceType,
        url: web.uri,
        description: `Verified search-grounded reference for ${input.topic} (${input.subject}).`,
        duration,
        difficulty: input.difficulty,
      });
    }

    return { summary, resources };
  } catch (err) {
    normalizeAiError(err);
  }
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function semanticSearchAndAnswer(input: {
  query: string;
  documents: Array<{ id: string; title: string; subject: string; contentText: string }>;
}) {
  const ai = getAiClient();
  if (input.documents.length === 0) {
    return {
      answer: 'Your personal library has no uploaded documents yet. Upload a PDF or text file first to search across your study materials.',
      matchedDocs: [],
    };
  }

  try {
    const queryEmbed = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: [input.query],
    });
    const qVec = queryEmbed.embeddings?.[0]?.values || [];

    const docTexts = input.documents.slice(0, 20).map((d) => `${d.title} (${d.subject})\n${d.contentText.slice(0, 3500)}`);
    const docEmbeds = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: docTexts,
    });

    const scored = input.documents.slice(0, 20).map((doc, idx) => {
      const vec = docEmbeds.embeddings?.[idx]?.values || [];
      const score = qVec.length && vec.length ? cosineSimilarity(qVec, vec) : 0;
      return { doc, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const topMatches = scored.slice(0, 3);

    const contextBlock = topMatches
      .map((m, idx) => `[Source ${idx + 1}: "${m.doc.title}" (${m.doc.subject})]\n${m.doc.contentText.slice(0, 4500)}`)
      .join('\n\n---\n\n');

    const groundedRes = await withRetry(() =>
      ai.models.generateContent({
        model: config.geminiModel,
        contents: `Answer the student's question using ONLY the retrieved document excerpts below. Cite source titles explicitly. If the excerpts do not contain the answer, state that clearly instead of guessing.\n\nQuestion: ${input.query}\n\nRetrieved Documents:\n${contextBlock}`,
      })
    );

    return {
      answer: groundedRes.text?.trim() || 'No grounded answer found.',
      matchedDocs: topMatches.map((m) => ({
        id: m.doc.id,
        title: m.doc.title,
        subject: m.doc.subject,
        relevance: Math.round(m.score * 100),
      })),
    };
  } catch (err) {
    normalizeAiError(err);
  }
}

export async function extractPdfTextWithGemini(attachment: { mimeType: string; base64Data: string; fileName: string }) {
  const ai = getAiClient();
  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: config.geminiModel,
        contents: [
          {
            role: 'user',
            parts: [
              { inlineData: { mimeType: attachment.mimeType, data: attachment.base64Data } },
              {
                text: `Extract the full readable text and key section headings from "${attachment.fileName}" faithfully. Do not invent text that is not present.`,
              },
            ],
          },
        ],
      })
    );
    return response.text?.trim() || '';
  } catch (err) {
    normalizeAiError(err);
  }
}

export async function assistEduPilotCode(input: {
  action: 'explain' | 'debug' | 'quality' | 'evaluate';
  language: string;
  code: string;
  problemPrompt?: string;
  errorOrNotes?: string;
}) {
  const ai = getAiClient();
  const promptMap: Record<typeof input.action, string> = {
    explain: `Explain this ${input.language} code step-by-step, covering logic, time/space complexity, and data flow.\n\nCode:\n\`\`\`${input.language}\n${input.code}\n\`\`\``,
    debug: `Find bugs, edge cases, or logical errors in this ${input.language} code. Explain the root cause and provide corrected code.\nError/Issue: ${input.errorOrNotes || 'Review for bugs'}\n\nCode:\n\`\`\`${input.language}\n${input.code}\n\`\`\``,
    quality: `Review this ${input.language} code for readability, modularity, algorithmic efficiency, and college coding interview best practices.\n\nCode:\n\`\`\`${input.language}\n${input.code}\n\`\`\``,
    evaluate: `Evaluate this ${input.language} solution against the problem prompt and test cases conceptually (do NOT claim you executed it if sandbox isn't running). Identify whether the logic satisfies edge cases.\nProblem: ${input.problemPrompt || ''}\n\nCode:\n\`\`\`${input.language}\n${input.code}\n\`\`\``,
  };

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: config.geminiModel,
        contents: promptMap[input.action],
      })
    );
    return response.text?.trim() || 'No feedback generated.';
  } catch (err) {
    normalizeAiError(err);
  }
}
