import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  Play,
  Route,
  Sparkles,
} from 'lucide-react';
import { CURRICULUM_SUBJECTS } from '../data/curriculumSeed.ts';
import {
  awardXpAndStudyTime,
  unlockBadgeIfNew,
  upsertTopicProgress,
} from '../services/firestoreService.ts';
import type {
  Achievement,
  ActiveTab,
  LearningProgress,
  SubjectRecord,
  UserProfile,
} from '../types.ts';

interface LearningPathViewProps {
  profile: UserProfile;
  progressRows: LearningProgress[];
  achievements: Achievement[];
  adminSubjects: SubjectRecord[];
  onNavigate: (tab: ActiveTab, subTab?: string) => void;
}

export function LearningPathView({
  profile,
  progressRows,
  achievements,
  adminSubjects,
  onNavigate,
}: LearningPathViewProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState(CURRICULUM_SUBJECTS[0].id);
  const [busyTopicId, setBusyTopicId] = useState<string | null>(null);

  const progressMap = useMemo(() => {
    const map = new Map<string, LearningProgress>();
    for (const row of progressRows) {
      map.set(row.topicId, row);
    }
    return map;
  }, [progressRows]);

  const activeSubject = useMemo(
    () => CURRICULUM_SUBJECTS.find((s) => s.id === selectedSubjectId) || CURRICULUM_SUBJECTS[0],
    [selectedSubjectId]
  );

  const recommendedTopicId = useMemo(() => {
    for (const mod of activeSubject.modules) {
      for (const topic of mod.topics) {
        const row = progressMap.get(topic.id);
        const done = (row?.completionPercent || 0) >= 70;
        const unlocked = topic.prerequisites.every((pid) => (progressMap.get(pid)?.completionPercent || 0) >= 70);
        if (!done && unlocked) return topic.id;
      }
    }
    return null;
  }, [activeSubject, progressMap]);

  async function handleLogStudy(topicId: string, topicTitle: string, markComplete: boolean) {
    setBusyTopicId(topicId);
    try {
      const existing = progressMap.get(topicId);
      const nextCompletion = markComplete
        ? 100
        : Math.min(100, (existing?.completionPercent || 0) + 35);
      const nextMastery = markComplete
        ? Math.max(85, existing?.masteryScore || 85)
        : Math.max(60, existing?.masteryScore || 60);

      await upsertTopicProgress(
        profile.uid,
        {
          subjectId: activeSubject.id,
          topicId,
          topicTitle,
          masteryScore: nextMastery,
          completionPercent: nextCompletion,
          minutesDelta: 25,
        },
        existing
      );

      await awardXpAndStudyTime(profile.uid, profile, markComplete ? 55 : 25, 25);

      const completedCount =
        progressRows.filter((r) => r.completionPercent >= 70).length + (markComplete && (existing?.completionPercent || 0) < 70 ? 1 : 0);
      if (completedCount >= 2) {
        await unlockBadgeIfNew(profile.uid, 'roadmap_pioneer', achievements, profile);
      }
    } finally {
      setBusyTopicId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Route className="w-6 h-6 text-violet-600 dark:text-cyan-400" />
              Smart Dependency Learning Path
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Complete prerequisite concepts (70%+ mastery) to unlock advanced modules. EduPilot highlights your highest-impact next topic.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {CURRICULUM_SUBJECTS.map((sub) => {
            const active = sub.id === activeSubject.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSelectedSubjectId(sub.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-violet-600 border-violet-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-violet-400'
                }`}
              >
                {sub.code} · {sub.name}
              </button>
            );
          })}
        </div>
      </div>

      {adminSubjects.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            Institution Curriculum Tracks (Admin Managed)
          </p>
          <div className="flex flex-wrap gap-2">
            {adminSubjects.map((s) => (
              <span
                key={s.id}
                className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-slate-700 dark:text-slate-200"
              >
                {s.code} · {s.name} ({s.branch})
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Visual Module & Prerequisite Roadmap */}
      <div className="space-y-6">
        {activeSubject.modules.map((mod) => (
          <div
            key={mod.id}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {mod.chapterTitle}
            </h2>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {mod.topics.map((topic) => {
                const row = progressMap.get(topic.id);
                const completion = row?.completionPercent || 0;
                const prereqsMet = topic.prerequisites.every(
                  (pid) => (progressMap.get(pid)?.completionPercent || 0) >= 70
                );
                const isRecommended = topic.id === recommendedTopicId;

                return (
                  <div
                    key={topic.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                      isRecommended
                        ? 'border-cyan-500 bg-cyan-50/40 dark:bg-cyan-950/20'
                        : prereqsMet
                          ? 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60'
                          : 'border-slate-200/70 dark:border-slate-800/60 bg-slate-100/50 dark:bg-slate-950/50 opacity-80'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-violet-600 dark:text-cyan-400">
                          {topic.difficulty} · {topic.estimatedMinutes}m
                        </span>
                        {completion >= 100 ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mastered
                          </span>
                        ) : !prereqsMet ? (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Lock className="w-3.5 h-3.5" />
                            Locked
                          </span>
                        ) : isRecommended ? (
                          <span className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400 font-semibold">
                            <Sparkles className="w-3.5 h-3.5" />
                            AI Next
                          </span>
                        ) : null}
                      </div>

                      <h3 className="font-display font-semibold text-slate-900 dark:text-white text-base">
                        {topic.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {topic.summary}
                      </p>

                      {topic.prerequisites.length > 0 && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Requires: {topic.prerequisites.join(', ')}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-slate-500 dark:text-slate-400">Completion</span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                            {completion}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-violet-600 to-cyan-500 transition-all"
                            style={{ width: `${completion}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={!prereqsMet || busyTopicId === topic.id}
                          onClick={() => handleLogStudy(topic.id, topic.title, false)}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-50 py-1.5 px-2.5 text-xs font-medium"
                        >
                          <Clock className="w-3 h-3" />
                          +25m Study
                        </button>
                        <button
                          type="button"
                          disabled={!prereqsMet || busyTopicId === topic.id}
                          onClick={() => handleLogStudy(topic.id, topic.title, true)}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white py-1.5 px-2.5 text-xs font-semibold"
                        >
                          <Play className="w-3 h-3" />
                          Complete
                        </button>
                      </div>

                      {prereqsMet && (
                        <button
                          type="button"
                          onClick={() => onNavigate('ai-hub', 'tutor')}
                          className="w-full text-center text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline"
                        >
                          Learn this topic in AI Tutor →
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
