import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckSquare,
  Clock,
  Flame,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  Square,
  Target,
  TrendingUp,
} from 'lucide-react';
import { postEduPilotJson } from '../api.ts';
import { CURRICULUM_SUBJECTS } from '../data/curriculumSeed.ts';
import {
  awardXpAndStudyTime,
  computeLevelFromXp,
  createStudyPlanDoc,
  unlockBadgeIfNew,
  updateStudyPlanDoc,
  updateUserProfile,
} from '../services/firestoreService.ts';
import type {
  Achievement,
  ActiveTab,
  AIComplexityLevel,
  LearningProgress,
  LearningStyle,
  QuizAttempt,
  StudyPlan,
  UserProfile,
} from '../types.ts';

interface DashboardViewProps {
  profile: UserProfile;
  progressRows: LearningProgress[];
  quizAttempts: QuizAttempt[];
  studyPlans: StudyPlan[];
  achievements: Achievement[];
  initialObjectives: string[];
  onNavigate: (tab: ActiveTab, subTab?: string) => void;
}

export function DashboardView({
  profile,
  progressRows,
  quizAttempts,
  studyPlans,
  achievements,
  initialObjectives,
  onNavigate,
}: DashboardViewProps) {
  const [editingCalibration, setEditingCalibration] = useState(false);
  const [complexityInput, setComplexityInput] = useState<AIComplexityLevel>(profile.aiComplexityLevel || 'Standard');
  const [styleInput, setStyleInput] = useState<LearningStyle>(profile.learningStyle || 'Step-by-Step');
  const [savingCalibration, setSavingCalibration] = useState(false);

  const [generatingQuickPlan, setGeneratingQuickPlan] = useState(false);
  const [quickPlanError, setQuickPlanError] = useState('');

  const { level, progressPct } = computeLevelFromXp(profile.xp || 0);

  const avgQuizAccuracy = useMemo(() => {
    if (quizAttempts.length === 0) return null;
    const sum = quizAttempts.reduce((acc, a) => acc + a.accuracy, 0);
    return Math.round((sum / quizAttempts.length) * 10) / 10;
  }, [quizAttempts]);

  const activeSubjects = profile.subjects?.length
    ? profile.subjects
    : CURRICULUM_SUBJECTS.slice(0, 3).map((s) => s.name);

  const subjectProficiency = useMemo(() => {
    return activeSubjects.map((subName) => {
      const subSeed = CURRICULUM_SUBJECTS.find((s) => s.name === subName);
      const subAttempts = quizAttempts.filter((q) => q.subject === subName);
      const subTopics = progressRows.filter(
        (p) => p.subjectId === subSeed?.id || p.subjectId.toLowerCase().includes(subName.toLowerCase().slice(0, 6))
      );

      let score = 0;
      if (subTopics.length > 0 && subAttempts.length > 0) {
        const tAvg = subTopics.reduce((a, b) => a + b.masteryScore, 0) / subTopics.length;
        const qAvg = subAttempts.reduce((a, b) => a + b.accuracy, 0) / subAttempts.length;
        score = Math.round((tAvg + qAvg) / 2);
      } else if (subTopics.length > 0) {
        score = Math.round(subTopics.reduce((a, b) => a + b.masteryScore, 0) / subTopics.length);
      } else if (subAttempts.length > 0) {
        score = Math.round(subAttempts.reduce((a, b) => a + b.accuracy, 0) / subAttempts.length);
      }
      return { name: subName, score, evidenceCount: subTopics.length + subAttempts.length };
    });
  }, [activeSubjects, progressRows, quizAttempts]);

  const weakConcepts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const attempt of quizAttempts) {
      for (const wc of attempt.weakConcepts || []) {
        counts.set(wc, (counts.get(wc) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
  }, [quizAttempts]);

  const nextRecommendedTopic = useMemo(() => {
    const completedIds = new Set(
      progressRows.filter((p) => p.completionPercent >= 70).map((p) => p.topicId)
    );
    for (const subject of CURRICULUM_SUBJECTS) {
      if (!activeSubjects.includes(subject.name)) continue;
      for (const mod of subject.modules) {
        for (const topic of mod.topics) {
          if (!completedIds.has(topic.id)) {
            const prereqsMet = topic.prerequisites.every((p) => completedIds.has(p));
            if (prereqsMet) {
              return { subjectName: subject.name, topic };
            }
          }
        }
      }
    }
    return {
      subjectName: CURRICULUM_SUBJECTS[0].name,
      topic: CURRICULUM_SUBJECTS[0].modules[0].topics[0],
    };
  }, [activeSubjects, progressRows]);

  const latestPlan = studyPlans[0];
  const pendingTasks = useMemo(() => {
    if (!latestPlan) return [];
    return latestPlan.tasks.filter((t) => !t.completed).slice(0, 5);
  }, [latestPlan]);

  async function handleSaveCalibration() {
    setSavingCalibration(true);
    try {
      await updateUserProfile(profile.uid, {
        aiComplexityLevel: complexityInput,
        learningStyle: styleInput,
      });
      setEditingCalibration(false);
    } finally {
      setSavingCalibration(false);
    }
  }

  async function handleTogglePlanTask(taskId: string) {
    if (!latestPlan?.id) return;
    const updatedTasks = latestPlan.tasks.map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );
    const targetTask = latestPlan.tasks.find((t) => t.id === taskId);
    await updateStudyPlanDoc(profile.uid, latestPlan.id, { tasks: updatedTasks });
    if (targetTask && !targetTask.completed) {
      await awardXpAndStudyTime(profile.uid, profile, 25, targetTask.durationMinutes);
    }
  }

  async function handleGenerateQuickDailyPlan() {
    setQuickPlanError('');
    setGeneratingQuickPlan(true);
    try {
      const subject = activeSubjects[0] || 'Data Structures & Algorithms';
      const targetDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
      const topics =
        CURRICULUM_SUBJECTS.find((s) => s.name === subject)?.modules.flatMap((m) => m.topics.map((t) => t.title)) || [
          'Core Concepts',
          'Problem Solving',
          'Revision',
        ];
      const res = await postEduPilotJson<{
        plan: {
          scheduleMarkdown: string;
          tasks: Array<{ dayLabel: string; title: string; durationMinutes: number; priority: 'High' | 'Medium' }>;
        };
      }>('/study-plan', {
        subject,
        examDate: targetDate,
        dailyHours: Math.max(1, Math.round(((profile.dailyStudyMinutes || 90) / 60) * 10) / 10),
        prepLevel: profile.selfProficiency || 'Intermediate',
        topics,
      });

      const tasks = (res.plan.tasks || []).map((t, i) => ({
        id: `task_${Date.now()}_${i}`,
        dayLabel: t.dayLabel,
        title: t.title,
        durationMinutes: t.durationMinutes,
        priority: t.priority === 'High' ? ('High' as const) : ('Medium' as const),
        completed: false,
      }));

      await createStudyPlanDoc(profile.uid, {
        subject,
        examDate: targetDate,
        dailyHours: Math.max(1, Math.round(((profile.dailyStudyMinutes || 90) / 60) * 10) / 10),
        prepLevel: profile.selfProficiency || 'Intermediate',
        topics,
        scheduleMarkdown: res.plan.scheduleMarkdown,
        tasks,
      });
      await unlockBadgeIfNew(profile.uid, 'study_planner', achievements, profile);
    } catch (err) {
      setQuickPlanError(err instanceof Error ? err.message : 'Unable to generate study plan.');
    } finally {
      setGeneratingQuickPlan(false);
    }
  }

  const aiConfidencePct = Math.round((profile.aiConfidence ?? 0.45) * 100);

  return (
    <div className="space-y-6">
      {/* Welcome & Personalization Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-cyan-400">
              {profile.college || 'College Workspace'} · {profile.branch || 'Engineering'} · {profile.semester || 'Current Term'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Welcome back, {profile.displayName}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              {profile.aiProfileSummary ||
                'Your adaptive profile is active. Complete quizzes, roadmap topics, and study sessions to refine recommendations.'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-4 min-w-[260px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                AI Calibration
              </span>
              <button
                type="button"
                onClick={() => setEditingCalibration(!editingCalibration)}
                className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {editingCalibration ? 'Close' : 'Override'}
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-300">Complexity:</span>
              <span className="font-semibold text-slate-900 dark:text-white">{profile.aiComplexityLevel || 'Standard'}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-300">Model Confidence:</span>
              <span className="font-semibold text-violet-600 dark:text-cyan-400 tabular-nums">{aiConfidencePct}%</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-600 to-cyan-500 transition-all"
                style={{ width: `${aiConfidencePct}%` }}
              />
            </div>

            {editingCalibration && (
              <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <select
                  value={complexityInput}
                  onChange={(e) => setComplexityInput(e.target.value as AIComplexityLevel)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                >
                  <option value="Foundational">Foundational</option>
                  <option value="Standard">Standard</option>
                  <option value="Rigorous">Rigorous</option>
                </select>
                <select
                  value={styleInput}
                  onChange={(e) => setStyleInput(e.target.value as LearningStyle)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                >
                  <option value="Visual">Visual</option>
                  <option value="Conceptual">Conceptual</option>
                  <option value="Step-by-Step">Step-by-Step</option>
                  <option value="Hands-On">Hands-On</option>
                </select>
                <button
                  type="button"
                  disabled={savingCalibration}
                  onClick={handleSaveCalibration}
                  className="w-full rounded-lg bg-violet-600 hover:bg-violet-500 text-white py-1.5 text-xs font-semibold"
                >
                  {savingCalibration ? 'Saving...' : 'Save Preferences'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Learning Streak</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {profile.streakDays || 1} Days
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Target: {profile.dailyStudyMinutes || 90} min/day
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Study Time Logged</span>
            <Clock className="w-4 h-4 text-cyan-500" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {profile.totalStudyMinutes || 0} min
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {progressRows.length} active roadmap topics
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Quiz Accuracy</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {avgQuizAccuracy !== null ? `${avgQuizAccuracy}%` : 'No attempts yet'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {quizAttempts.length} assessments recorded
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Scholar Level {level}</span>
            <Sparkles className="w-4 h-4 text-violet-500" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {profile.xp || 0} XP
          </p>
          <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-violet-600" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </div>

      {/* Main Two-Column Analytical Workspace */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Daily Study Plan & Pending Tasks */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarClock className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                  AI Daily Study Plan & Pending Tasks
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {latestPlan
                    ? `${latestPlan.subject} · Exam target ${latestPlan.examDate}`
                    : 'Generate a personalized exam & daily task schedule using Gemini'}
                </p>
              </div>
              <button
                type="button"
                disabled={generatingQuickPlan}
                onClick={handleGenerateQuickDailyPlan}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                {generatingQuickPlan ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {latestPlan ? 'New Quick Plan' : 'Generate Daily Plan'}
              </button>
            </div>

            {quickPlanError && (
              <p className="mb-3 text-xs text-rose-600 dark:text-rose-400">{quickPlanError}</p>
            )}

            {latestPlan ? (
              <div className="space-y-2.5">
                {pendingTasks.length === 0 ? (
                  <p className="text-sm text-emerald-600 dark:text-emerald-400">
                    All tasks in your current study plan are complete! Generate a fresh plan in the AI Hub.
                  </p>
                ) : (
                  pendingTasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => handleTogglePlanTask(task.id)}
                      className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 hover:border-violet-400 px-3.5 py-2.5 text-left transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {task.completed ? (
                          <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{task.title}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {task.dayLabel} · {task.durationMinutes} min · {task.priority} priority
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-violet-600 dark:text-cyan-400 shrink-0">+25 XP</span>
                    </button>
                  ))
                )}
              </div>
            ) : initialObjectives.length > 0 ? (
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {initialObjectives.map((obj, idx) => (
                  <li key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
                    {obj}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-sm text-slate-600 dark:text-slate-400">
                No active study plan saved yet. Click "Generate Daily Plan" above or open the Study Planner in the AI Hub.
              </div>
            )}
          </div>

          {/* Subject Proficiency */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
              Subject-Wise Proficiency
            </h2>
            <div className="space-y-4">
              {subjectProficiency.map((sub) => (
                <div key={sub.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{sub.name}</span>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                      {sub.evidenceCount > 0 ? `${sub.score}% mastery` : 'No quiz or topic data yet'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-500 transition-all"
                      style={{ width: `${sub.evidenceCount > 0 ? Math.max(4, sub.score) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Recommended Next Lesson & Knowledge Gap Alerts */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
              Recommended Next Lesson
            </p>
            <h3 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white">
              {nextRecommendedTopic.topic.title}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {nextRecommendedTopic.subjectName} · {nextRecommendedTopic.topic.difficulty} · {nextRecommendedTopic.topic.estimatedMinutes} min
            </p>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {nextRecommendedTopic.topic.summary}
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('ai-hub', 'tutor')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Target className="w-3.5 h-3.5" />
                Study with AI Tutor
              </button>
              <button
                type="button"
                onClick={() => onNavigate('roadmap')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
              >
                View Full Roadmap
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-amber-500" />
                Knowledge Gap Alerts
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('ai-hub', 'gaps')}
                className="text-xs font-semibold text-violet-600 dark:text-cyan-400 hover:underline"
              >
                Run Deep Scan
              </button>
            </div>

            {weakConcepts.length === 0 ? (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                No weak concepts flagged yet. Take an adaptive diagnostic quiz in the AI Hub so EduPilot can identify recurring conceptual gaps.
              </p>
            ) : (
              <div className="space-y-2.5">
                {weakConcepts.map(([concept, count]) => (
                  <div
                    key={concept}
                    className="flex items-center justify-between rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/25 px-3.5 py-2.5"
                  >
                    <span className="text-sm font-medium text-slate-900 dark:text-amber-100">{concept}</span>
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                      {count}x missed
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
