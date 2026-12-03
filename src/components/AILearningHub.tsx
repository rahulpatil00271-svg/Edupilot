import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  BrainCircuit,
  CalendarPlus,
  CheckCircle2,
  CheckSquare,
  FileText,
  HelpCircle,
  Loader2,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { postEduPilotForm, postEduPilotJson } from '../api.ts';
import { CURRICULUM_SUBJECTS } from '../data/curriculumSeed.ts';
import {
  awardXpAndStudyTime,
  createStudyPlanDoc,
  deleteUserSubdoc,
  logAISession,
  recordQuizAttemptAndAdapt,
  saveStudyNoteDoc,
  unlockBadgeIfNew,
  updateStudyPlanDoc,
} from '../services/firestoreService.ts';
import type {
  Achievement,
  LearningProgress,
  QuizAttempt,
  SelfProficiency,
  StudyNote,
  StudyPlan,
  UserProfile,
} from '../types.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';

export type AIHubSubTab = 'tutor' | 'gaps' | 'study-plan' | 'notes' | 'quiz' | 'doubt';

interface AILearningHubProps {
  profile: UserProfile;
  initialSubTab?: string;
  progressRows: LearningProgress[];
  quizAttempts: QuizAttempt[];
  studyPlans: StudyPlan[];
  savedNotes: StudyNote[];
  achievements: Achievement[];
}

export function AILearningHub({
  profile,
  initialSubTab,
  progressRows,
  quizAttempts,
  studyPlans,
  savedNotes,
  achievements,
}: AILearningHubProps) {
  const [subTab, setSubTab] = useState<AIHubSubTab>(
    (['tutor', 'gaps', 'study-plan', 'notes', 'quiz', 'doubt'].includes(initialSubTab || '')
      ? initialSubTab
      : 'tutor') as AIHubSubTab
  );

  useEffect(() => {
    if (
      initialSubTab &&
      ['tutor', 'gaps', 'study-plan', 'notes', 'quiz', 'doubt'].includes(initialSubTab)
    ) {
      setSubTab(initialSubTab as AIHubSubTab);
    }
  }, [initialSubTab]);

  const subjectChoices = profile.subjects?.length
    ? profile.subjects
    : CURRICULUM_SUBJECTS.map((s) => s.name);

  // 1. Personal AI Tutor state
  const [tutorSubject, setTutorSubject] = useState(subjectChoices[0]);
  const [tutorTopic, setTutorTopic] = useState('Dynamic Programming & Memoization');
  const [tutorMode, setTutorMode] = useState<'simple' | 'technical' | 'step_by_step' | 'hint_first' | 'practice'>('simple');
  const [tutorPrompt, setTutorPrompt] = useState('');
  const [tutorHistory, setTutorHistory] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorError, setTutorError] = useState('');

  // 2. Knowledge Gap Detector state
  const [gapLoading, setGapLoading] = useState(false);
  const [gapError, setGapError] = useState('');
  const [gapReport, setGapReport] = useState<{
    summary: string;
    weakConcepts: Array<{ concept: string; severity: string; rootCause: string; actionStep: string }>;
    nextRecommendedTopic: string;
  } | null>(null);

  // 3. AI Study Plan Generator state
  const [planSubject, setPlanSubject] = useState(subjectChoices[0]);
  const [planExamDate, setPlanExamDate] = useState(new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10));
  const [planDailyHours, setPlanDailyHours] = useState(2);
  const [planPrepLevel, setPlanPrepLevel] = useState(profile.selfProficiency || 'Intermediate');
  const [planTopicsText, setPlanTopicsText] = useState('Core Fundamentals, Problem Solving, Mock Past Papers');
  const [planFeedbackNote, setPlanFeedbackNote] = useState('');
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState('');

  // 4. AI Notes & Flashcards state
  const [notesSubject, setNotesSubject] = useState(subjectChoices[0]);
  const [notesTitleHint, setNotesTitleHint] = useState('');
  const [notesSourceText, setNotesSourceText] = useState('');
  const [notesFile, setNotesFile] = useState<File | null>(null);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState('');
  const [generatedNotes, setGeneratedNotes] = useState<{
    title: string;
    summary: string;
    structuredNotes: string;
    definitions: Array<{ term: string; definition: string }>;
    formulas: string[];
    flashcards: Array<{ front: string; back: string }>;
    practiceQuestions: Array<{ question: string; answerHint: string }>;
  } | null>(null);
  const [flippedCardIndex, setFlippedCardIndex] = useState<number | null>(null);
  const [notesSavedNotice, setNotesSavedNotice] = useState('');

  // 5. AI Quiz Generator state
  const [quizSubject, setQuizSubject] = useState(subjectChoices[0]);
  const [quizTopic, setQuizTopic] = useState('CPU Scheduling & Deadlocks');
  const [quizDifficulty, setQuizDifficulty] = useState<SelfProficiency>(profile.selfProficiency || 'Intermediate');
  const [quizCount, setQuizCount] = useState(5);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState('');
  const [quizQuestions, setQuizQuestions] = useState<
    Array<{
      questionText: string;
      options: string[];
      correctIndex: number;
      explanation: string;
      conceptTag: string;
    }>
  >([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizStartedAt, setQuizStartedAt] = useState<number>(0);
  const [quizResult, setQuizResult] = useState<{
    score: number;
    total: number;
    accuracy: number;
    newComplexity: string;
    newConfidence: number;
  } | null>(null);

  // 6. AI Doubt Solver state
  const [doubtSubject, setDoubtSubject] = useState(subjectChoices[0]);
  const [doubtQuestion, setDoubtQuestion] = useState('');
  const [doubtAttempt, setDoubtAttempt] = useState('');
  const [doubtFile, setDoubtFile] = useState<File | null>(null);
  const [doubtLoading, setDoubtLoading] = useState(false);
  const [doubtError, setDoubtError] = useState('');
  const [doubtSolution, setDoubtSolution] = useState<{
    understoodQuestion: string;
    underlyingConcept: string;
    stepByStepSolution: string;
    similarPracticeProblem: string;
    understandingEvaluation: string;
  } | null>(null);

  // Handlers
  async function handleTutorSend(e: React.FormEvent) {
    e.preventDefault();
    if (!tutorPrompt.trim()) return;
    const promptText = tutorPrompt.trim();
    setTutorError('');
    setTutorLoading(true);
    setTutorPrompt('');
    const nextHistory = [...tutorHistory, { role: 'user' as const, text: promptText }];
    setTutorHistory(nextHistory);

    try {
      const res = await postEduPilotJson<{ reply: string }>('/tutor', {
        prompt: promptText,
        subject: tutorSubject,
        topic: tutorTopic,
        explanationMode: tutorMode,
        complexityLevel: profile.aiComplexityLevel || 'Standard',
        learningStyle: profile.learningStyle || 'Conceptual',
        history: tutorHistory,
      });
      setTutorHistory([...nextHistory, { role: 'assistant', text: res.reply }]);
      await logAISession(profile.uid, {
        sessionType: 'tutor',
        subject: tutorSubject,
        topic: tutorTopic,
        prompt: promptText,
        response: res.reply,
      });
      await awardXpAndStudyTime(profile.uid, profile, 15, 5);
    } catch (err) {
      setTutorError(err instanceof Error ? err.message : 'Tutor request failed.');
    } finally {
      setTutorLoading(false);
    }
  }

  async function handleRunKnowledgeGapScan() {
    setGapError('');
    setGapLoading(true);
    try {
      const res = await postEduPilotJson<{
        analysis: {
          summary: string;
          weakConcepts: Array<{ concept: string; severity: string; rootCause: string; actionStep: string }>;
          nextRecommendedTopic: string;
        };
      }>('/knowledge-gaps', {
        branch: profile.branch || 'Engineering',
        quizAttempts: quizAttempts.slice(0, 12).map((q) => ({
          subject: q.subject,
          topic: q.topic,
          accuracy: q.accuracy,
          weakConcepts: q.weakConcepts,
        })),
        progressRows: progressRows.slice(0, 15).map((p) => ({
          topicTitle: p.topicTitle,
          masteryScore: p.masteryScore,
          mistakesCount: p.mistakesCount || 0,
          minutesSpent: p.minutesSpent,
        })),
      });
      setGapReport(res.analysis);
    } catch (err) {
      setGapError(err instanceof Error ? err.message : 'Unable to analyze knowledge gaps.');
    } finally {
      setGapLoading(false);
    }
  }

  async function handleGenerateStudyPlan(e: React.FormEvent, regeneratePlanId?: string) {
    e.preventDefault();
    setPlanError('');
    setPlanLoading(true);
    const topics = planTopicsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await postEduPilotJson<{
        plan: {
          scheduleMarkdown: string;
          tasks: Array<{ dayLabel: string; title: string; durationMinutes: number; priority: 'High' | 'Medium' }>;
        };
      }>('/study-plan', {
        subject: planSubject,
        examDate: planExamDate,
        dailyHours: planDailyHours,
        prepLevel: planPrepLevel,
        topics: topics.length ? topics : ['Core Curriculum'],
        feedbackNote: planFeedbackNote.trim() || undefined,
      });

      const formattedTasks = (res.plan.tasks || []).map((t, idx) => ({
        id: `task_${Date.now()}_${idx}`,
        dayLabel: t.dayLabel,
        title: t.title,
        durationMinutes: t.durationMinutes,
        priority: t.priority === 'High' ? ('High' as const) : ('Medium' as const),
        completed: false,
      }));

      if (regeneratePlanId) {
        await updateStudyPlanDoc(profile.uid, regeneratePlanId, {
          examDate: planExamDate,
          dailyHours: planDailyHours,
          prepLevel: planPrepLevel,
          topics,
          scheduleMarkdown: res.plan.scheduleMarkdown,
          tasks: formattedTasks,
        });
      } else {
        await createStudyPlanDoc(profile.uid, {
          subject: planSubject,
          examDate: planExamDate,
          dailyHours: planDailyHours,
          prepLevel: planPrepLevel,
          topics,
          scheduleMarkdown: res.plan.scheduleMarkdown,
          tasks: formattedTasks,
        });
        await unlockBadgeIfNew(profile.uid, 'study_planner', achievements, profile);
      }
      setPlanFeedbackNote('');
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'Study plan generation failed.');
    } finally {
      setPlanLoading(false);
    }
  }

  async function handleGenerateNotes(e: React.FormEvent) {
    e.preventDefault();
    if (!notesSourceText.trim() && !notesFile) {
      setNotesError('Paste study material or attach a PDF/TXT/MD document.');
      return;
    }
    setNotesError('');
    setNotesSavedNotice('');
    setNotesLoading(true);
    try {
      const form = new FormData();
      form.append('subject', notesSubject);
      form.append('titleHint', notesTitleHint);
      form.append('sourceText', notesSourceText);
      if (notesFile) form.append('file', notesFile);

      const res = await postEduPilotForm<{
        notes: {
          title: string;
          summary: string;
          structuredNotes: string;
          definitions: Array<{ term: string; definition: string }>;
          formulas: string[];
          flashcards: Array<{ front: string; back: string }>;
          practiceQuestions: Array<{ question: string; answerHint: string }>;
        };
      }>('/notes', form);
      setGeneratedNotes(res.notes);
      setFlippedCardIndex(null);
    } catch (err) {
      setNotesError(err instanceof Error ? err.message : 'Notes generation failed.');
    } finally {
      setNotesLoading(false);
    }
  }

  async function handleSaveNotesToFirestore() {
    if (!generatedNotes) return;
    const practiceMd = generatedNotes.practiceQuestions?.length
      ? `\n\n### Practice Questions\n${generatedNotes.practiceQuestions
          .map((q, i) => `${i + 1}. **${q.question}** *(Hint: ${q.answerHint})*`)
          .join('\n')}`
      : '';

    await saveStudyNoteDoc(profile.uid, {
      subject: notesSubject,
      title: generatedNotes.title,
      summary: generatedNotes.summary,
      structuredNotes: `${generatedNotes.structuredNotes}${practiceMd}`,
      definitions: generatedNotes.definitions,
      formulas: generatedNotes.formulas,
      flashcards: generatedNotes.flashcards,
    });
    await awardXpAndStudyTime(profile.uid, profile, 35, 10);
    await unlockBadgeIfNew(profile.uid, 'note_architect', achievements, profile);
    setNotesSavedNotice('Saved to your personal library & synced across devices.');
  }

  async function handleGenerateQuiz(e: React.FormEvent) {
    e.preventDefault();
    setQuizError('');
    setQuizResult(null);
    setQuizAnswers({});
    setQuizLoading(true);
    const recentWeak = Array.from(
      new Set(quizAttempts.flatMap((a) => a.weakConcepts || []))
    ).slice(0, 6);

    try {
      const res = await postEduPilotJson<{
        questions: Array<{
          questionText: string;
          options: string[];
          correctIndex: number;
          explanation: string;
          conceptTag: string;
        }>;
      }>('/quiz', {
        subject: quizSubject,
        topic: quizTopic,
        difficulty: quizDifficulty,
        questionCount: quizCount,
        weakConcepts: recentWeak,
      });
      setQuizQuestions(res.questions || []);
      setQuizStartedAt(Date.now());
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Failed to generate quiz.');
    } finally {
      setQuizLoading(false);
    }
  }

  async function handleSubmitQuiz() {
    if (quizQuestions.length === 0) return;
    let score = 0;
    const weakSet = new Set<string>();
    quizQuestions.forEach((q, idx) => {
      if (quizAnswers[idx] === q.correctIndex) {
        score += 1;
      } else {
        weakSet.add(q.conceptTag);
      }
    });
    const elapsedSec = Math.max(15, Math.round((Date.now() - quizStartedAt) / 1000));
    const adapted = await recordQuizAttemptAndAdapt(
      profile.uid,
      profile,
      quizAttempts,
      progressRows,
      achievements,
      {
        subject: quizSubject,
        topic: quizTopic,
        difficulty: quizDifficulty,
        score,
        totalQuestions: quizQuestions.length,
        weakConcepts: Array.from(weakSet),
        timeSpentSeconds: elapsedSec,
      }
    );
    setQuizResult({
      score,
      total: quizQuestions.length,
      accuracy: adapted.accuracy,
      newComplexity: adapted.newComplexity,
      newConfidence: adapted.newConfidence,
    });
  }

  async function handleSolveDoubt(e: React.FormEvent) {
    e.preventDefault();
    if (!doubtQuestion.trim() && !doubtFile) {
      setDoubtError('Enter a question or upload an image/PDF.');
      return;
    }
    setDoubtError('');
    setDoubtLoading(true);
    try {
      const form = new FormData();
      form.append('subject', doubtSubject);
      form.append('questionText', doubtQuestion);
      form.append('studentAttempt', doubtAttempt);
      if (doubtFile) form.append('file', doubtFile);

      const res = await postEduPilotForm<{
        solution: {
          understoodQuestion: string;
          underlyingConcept: string;
          stepByStepSolution: string;
          similarPracticeProblem: string;
          understandingEvaluation: string;
        };
      }>('/doubt', form);
      setDoubtSolution(res.solution);

      await logAISession(profile.uid, {
        sessionType: 'doubt',
        subject: doubtSubject,
        prompt: doubtQuestion || `Uploaded file: ${doubtFile?.name}`,
        response: `${res.solution.underlyingConcept}\n\n${res.solution.stepByStepSolution}`,
      });
      await awardXpAndStudyTime(profile.uid, profile, 20, 5);
    } catch (err) {
      setDoubtError(err instanceof Error ? err.message : 'Unable to solve doubt.');
    } finally {
      setDoubtLoading(false);
    }
  }

  const tabs: Array<{ id: AIHubSubTab; label: string; icon: typeof BrainCircuit }> = [
    { id: 'tutor', label: 'Personal AI Tutor', icon: BrainCircuit },
    { id: 'gaps', label: 'Knowledge Gaps', icon: AlertTriangle },
    { id: 'study-plan', label: 'Study Planner', icon: CalendarPlus },
    { id: 'notes', label: 'Notes & Flashcards', icon: FileText },
    { id: 'quiz', label: 'Adaptive Quiz', icon: CheckCircle2 },
    { id: 'doubt', label: 'Doubt Solver', icon: HelpCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. PERSONAL AI TUTOR */}
      {subTab === 'tutor' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Personal AI Tutor
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adapted to {profile.aiComplexityLevel || 'Standard'} depth · {profile.learningStyle || 'Conceptual'} style
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={tutorSubject}
                onChange={(e) => setTutorSubject(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
              >
                {subjectChoices.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                type="text"
                value={tutorTopic}
                onChange={(e) => setTutorTopic(e.target.value)}
                placeholder="Topic focus"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['simple', 'Simple Intuition'],
                ['technical', 'Technical Rigor'],
                ['step_by_step', 'Step-by-Step'],
                ['hint_first', 'Hint Before Answer'],
                ['practice', 'Practice Drill'],
              ] as const
            ).map(([modeKey, label]) => (
              <button
                key={modeKey}
                type="button"
                onClick={() => setTutorMode(modeKey)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                  tutorMode === modeKey
                    ? 'border-cyan-500 bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="min-h-[260px] max-h-[460px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080E1E] p-4 space-y-4">
            {tutorHistory.length === 0 ? (
              <div className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                Ask any concept question or share where you are stuck. In Hint-First mode, EduPilot guides your reasoning before revealing the solution.
              </div>
            ) : (
              tutorHistory.map((msg, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-4 ${
                    msg.role === 'user'
                      ? 'bg-violet-600 text-white ml-8 sm:ml-16'
                      : 'bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 mr-4 sm:mr-12'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                  ) : (
                    <MarkdownRenderer content={msg.text} />
                  )}
                </div>
              ))
            )}
          </div>

          {tutorError && <p className="text-xs text-rose-600 dark:text-rose-400">{tutorError}</p>}

          <form onSubmit={handleTutorSend} className="flex gap-2">
            <input
              type="text"
              value={tutorPrompt}
              onChange={(e) => setTutorPrompt(e.target.value)}
              placeholder="Ask about time complexity, deadlocks, B+ trees, or paste an attempt..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            <button
              type="submit"
              disabled={tutorLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white px-5 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              {tutorLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Ask
            </button>
          </form>
        </div>
      )}

      {/* 2. KNOWLEDGE GAP DETECTOR */}
      {subTab === 'gaps' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                AI Knowledge Gap Detector
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspects {quizAttempts.length} quiz attempts & {progressRows.length} topic records to isolate weak fundamentals.
              </p>
            </div>
            <button
              type="button"
              disabled={gapLoading}
              onClick={handleRunKnowledgeGapScan}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white px-4 py-2.5 text-xs font-semibold"
            >
              {gapLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Analyze My Performance
            </button>
          </div>

          {gapError && <p className="text-xs text-rose-600 dark:text-rose-400">{gapError}</p>}

          {gapReport ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4">
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{gapReport.summary}</p>
                <p className="mt-2 text-xs font-semibold text-violet-600 dark:text-cyan-400">
                  Recommended Next Focus: {gapReport.nextRecommendedTopic}
                </p>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                {gapReport.weakConcepts.map((wc, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold text-sm text-slate-900 dark:text-white">{wc.concept}</h4>
                      <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">{wc.severity}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{wc.rootCause}</p>
                    <p className="text-xs font-medium text-cyan-700 dark:text-cyan-400">Action: {wc.actionStep}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setQuizTopic(wc.concept);
                        setSubTab('quiz');
                      }}
                      className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline"
                    >
                      Practice with Targeted Quiz →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Click "Analyze My Performance" to synthesize weak concepts from your quiz accuracy, mistakes, and study time.
            </div>
          )}
        </div>
      )}

      {/* 3. AI STUDY PLAN GENERATOR */}
      {subTab === 'study-plan' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => handleGenerateStudyPlan(e)}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Generate Exam Study Plan
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Subject</label>
              <select
                value={planSubject}
                onChange={(e) => setPlanSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              >
                {subjectChoices.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Exam Date</label>
                <input
                  type="date"
                  value={planExamDate}
                  onChange={(e) => setPlanExamDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Daily Hours</label>
                <input
                  type="number"
                  step={0.5}
                  min={0.5}
                  max={12}
                  value={planDailyHours}
                  onChange={(e) => setPlanDailyHours(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Prep Level</label>
              <select
                value={planPrepLevel}
                onChange={(e) => setPlanPrepLevel(e.target.value as SelfProficiency)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Topics (comma-separated)</label>
              <textarea
                rows={2}
                value={planTopicsText}
                onChange={(e) => setPlanTopicsText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Modification Note (optional)</label>
              <input
                type="text"
                value={planFeedbackNote}
                onChange={(e) => setPlanFeedbackNote(e.target.value)}
                placeholder="e.g. Keep weekends light for revision"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            {planError && <p className="text-xs text-rose-600 dark:text-rose-400">{planError}</p>}
            <button
              type="submit"
              disabled={planLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white py-2.5 text-sm font-semibold"
            >
              {planLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Create Study Plan
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {studyPlans.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Generated study plans will appear here with interactive task tracking.
              </div>
            ) : (
              studyPlans.map((plan) => (
                <div
                  key={plan.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {plan.subject}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Exam: {plan.examDate} · {plan.dailyHours} hrs/day · {plan.prepLevel}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={planLoading}
                        onClick={(e) => handleGenerateStudyPlan(e, plan.id)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Regenerate
                      </button>
                      {plan.id && (
                        <button
                          type="button"
                          onClick={() => deleteUserSubdoc(profile.uid, 'studyPlans', plan.id!)}
                          className="p-1.5 text-slate-400 hover:text-rose-500"
                          aria-label="Delete study plan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {plan.tasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={async () => {
                          if (!plan.id) return;
                          const next = plan.tasks.map((t) =>
                            t.id === task.id ? { ...t, completed: !t.completed } : t
                          );
                          await updateStudyPlanDoc(profile.uid, plan.id, { tasks: next });
                          if (!task.completed) {
                            await awardXpAndStudyTime(profile.uid, profile, 25, task.durationMinutes);
                          }
                        }}
                        className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-left text-sm"
                      >
                        <span className="flex items-center gap-2.5">
                          {task.completed ? (
                            <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span className={task.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}>
                            {task.dayLabel}: {task.title}
                          </span>
                        </span>
                        <span className="text-xs text-slate-500 tabular-nums shrink-0">{task.durationMinutes}m</span>
                      </button>
                    ))}
                  </div>

                  <details className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-sm">
                    <summary className="cursor-pointer font-semibold text-xs text-violet-600 dark:text-cyan-400">
                      View Full Schedule Breakdown
                    </summary>
                    <div className="mt-3">
                      <MarkdownRenderer content={plan.scheduleMarkdown} />
                    </div>
                  </details>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 4. AI NOTES & FLASHCARDS */}
      {subTab === 'notes' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleGenerateNotes}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              AI Notes & Flashcard Studio
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Subject</label>
              <select
                value={notesSubject}
                onChange={(e) => setNotesSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              >
                {subjectChoices.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Topic Title</label>
              <input
                type="text"
                value={notesTitleHint}
                onChange={(e) => setNotesTitleHint(e.target.value)}
                placeholder="e.g. ACID Properties & Two-Phase Locking"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Paste Lecture Text / Syllabus Excerpt
              </label>
              <textarea
                rows={5}
                value={notesSourceText}
                onChange={(e) => setNotesSourceText(e.target.value)}
                placeholder="Paste raw lecture notes or chapters..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="flex items-center gap-2 cursor-pointer rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                <Upload className="w-4 h-4 text-violet-500" />
                <span>{notesFile ? notesFile.name : 'Or upload PDF / TXT / MD (max 8 MB)'}</span>
                <input
                  type="file"
                  accept=".pdf,.txt,.md"
                  className="hidden"
                  onChange={(e) => setNotesFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            {notesError && <p className="text-xs text-rose-600 dark:text-rose-400">{notesError}</p>}
            <button
              type="submit"
              disabled={notesLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white py-2.5 text-sm font-semibold"
            >
              {notesLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Generate Structured Notes & Flashcards
            </button>
          </form>

          <div className="lg:col-span-7 space-y-5">
            {generatedNotes ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    {generatedNotes.title}
                  </h3>
                  <button
                    type="button"
                    onClick={handleSaveNotesToFirestore}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 text-xs font-semibold"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Save to Library
                  </button>
                </div>
                {notesSavedNotice && (
                  <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{notesSavedNotice}</p>
                )}

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{generatedNotes.summary}</p>
                <MarkdownRenderer content={generatedNotes.structuredNotes} />

                {generatedNotes.definitions.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-sm text-slate-900 dark:text-white mb-2">Key Definitions</h4>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {generatedNotes.definitions.map((d, i) => (
                        <div key={i} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs">
                          <p className="font-semibold text-violet-600 dark:text-cyan-400">{d.term}</p>
                          <p className="mt-1 text-slate-600 dark:text-slate-300">{d.definition}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {generatedNotes.flashcards.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-sm text-slate-900 dark:text-white mb-2">
                      Interactive Flashcards (click to flip)
                    </h4>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {generatedNotes.flashcards.map((card, idx) => {
                        const flipped = flippedCardIndex === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setFlippedCardIndex(flipped ? null : idx)}
                            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 hover:border-violet-500 p-4 min-h-[100px] transition-colors"
                          >
                            <p className="text-[11px] uppercase tracking-wider font-semibold text-violet-600 dark:text-cyan-400">
                              {flipped ? 'Answer' : `Card ${idx + 1} · Prompt`}
                            </p>
                            <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-200">
                              {flipped ? card.back : card.front}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-3">
                  Saved Notes ({savedNotes.length})
                </h3>
                {savedNotes.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Generate your first AI study deck on the left to store definitions, formulas, and flip flashcards.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {savedNotes.map((n) => (
                      <div key={n.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                        <p className="text-xs font-semibold text-violet-600 dark:text-cyan-400">{n.subject}</p>
                        <p className="font-semibold text-sm text-slate-900 dark:text-white mt-0.5">{n.title}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">{n.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. ADAPTIVE AI QUIZ GENERATOR */}
      {subTab === 'quiz' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-6">
          <form onSubmit={handleGenerateQuiz} className="grid sm:grid-cols-5 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Subject</label>
              <select
                value={quizSubject}
                onChange={(e) => setQuizSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              >
                {subjectChoices.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Topic</label>
              <input
                type="text"
                required
                value={quizTopic}
                onChange={(e) => setQuizTopic(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Difficulty</label>
              <select
                value={quizDifficulty}
                onChange={(e) => setQuizDifficulty(e.target.value as SelfProficiency)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={quizLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white px-4 py-2.5 text-sm font-semibold"
            >
              {quizLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Generate ({quizCount} Qs)
            </button>
          </form>

          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>Question count:</span>
            {[5, 8, 10].map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setQuizCount(cnt)}
                className={`px-2.5 py-1 rounded-lg border ${
                  quizCount === cnt
                    ? 'border-violet-500 text-violet-600 dark:text-cyan-400 font-semibold'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {cnt}
              </button>
            ))}
          </div>

          {quizError && <p className="text-xs text-rose-600 dark:text-rose-400">{quizError}</p>}

          {quizQuestions.length > 0 && (
            <div className="space-y-5 pt-2">
              {quizQuestions.map((q, qIdx) => (
                <div key={qIdx} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-sm text-slate-900 dark:text-white">
                      Q{qIdx + 1}. {q.questionText}
                    </p>
                    <span className="text-xs text-slate-500 shrink-0">{q.conceptTag}</span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => {
                      const picked = quizAnswers[qIdx] === optIdx;
                      const showResult = Boolean(quizResult);
                      const isCorrect = q.correctIndex === optIdx;
                      let style =
                        'border-slate-200 dark:border-slate-800 hover:border-violet-400 text-slate-700 dark:text-slate-300';
                      if (showResult) {
                        if (isCorrect) style = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 font-medium';
                        else if (picked) style = 'border-rose-500 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200';
                      } else if (picked) {
                        style = 'border-violet-600 bg-violet-50 dark:bg-violet-950/40 text-violet-900 dark:text-violet-200 font-medium';
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={showResult}
                          onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                          className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${style}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizResult && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                      <strong className="text-slate-900 dark:text-white">Explanation:</strong> {q.explanation}
                    </p>
                  )}
                </div>
              ))}

              {!quizResult ? (
                <button
                  type="button"
                  onClick={handleSubmitQuiz}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 text-sm font-semibold"
                >
                  Submit & Calibrate AI Profile
                </button>
              ) : (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-sm">
                  <p className="font-bold text-emerald-900 dark:text-emerald-200">
                    Score: {quizResult.score} / {quizResult.total} ({quizResult.accuracy}%)
                  </p>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-1">
                    Personalization updated: Complexity calibrated to {quizResult.newComplexity} · Model confidence {Math.round(quizResult.newConfidence * 100)}%.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 6. AI DOUBT SOLVER */}
      {subTab === 'doubt' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSolveDoubt}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              AI Doubt Solver
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Subject</label>
              <select
                value={doubtSubject}
                onChange={(e) => setDoubtSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              >
                {subjectChoices.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Your Question</label>
              <textarea
                rows={4}
                value={doubtQuestion}
                onChange={(e) => setDoubtQuestion(e.target.value)}
                placeholder="Paste a theorem, numerical problem, or conceptual doubt..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Your Current Attempt (for AI feedback)
              </label>
              <textarea
                rows={2}
                value={doubtAttempt}
                onChange={(e) => setDoubtAttempt(e.target.value)}
                placeholder="Optional: describe what you tried so EduPilot evaluates your reasoning..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
              <Upload className="w-4 h-4 text-violet-500" />
              <span>{doubtFile ? doubtFile.name : 'Upload problem photo or PDF (PNG/JPG/PDF)'}</span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.pdf"
                className="hidden"
                onChange={(e) => setDoubtFile(e.target.files?.[0] || null)}
              />
            </label>
            {doubtError && <p className="text-xs text-rose-600 dark:text-rose-400">{doubtError}</p>}
            <button
              type="submit"
              disabled={doubtLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white py-2.5 text-sm font-semibold"
            >
              {doubtLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Solve & Evaluate Understanding
            </button>
          </form>

          <div className="lg:col-span-7">
            {doubtSolution ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-cyan-400">
                    Understood Question
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">{doubtSolution.understoodQuestion}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                    Underlying Principle
                  </p>
                  <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{doubtSolution.underlyingConcept}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Step-by-Step Walkthrough
                  </p>
                  <MarkdownRenderer content={doubtSolution.stepByStepSolution} />
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Evaluation of Your Approach
                  </p>
                  <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{doubtSolution.understandingEvaluation}</p>
                </div>
                <div className="rounded-xl border border-violet-200 dark:border-violet-900/60 bg-violet-50/70 dark:bg-violet-950/30 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                    Try This Similar Practice Problem
                  </p>
                  <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">{doubtSolution.similarPracticeProblem}</p>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Submit text or upload a snapshot of a college assignment problem for structured step-by-step diagnosis.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
