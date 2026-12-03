import { useMemo } from 'react';
import {
  Award,
  BarChart3,
  CheckCircle2,
  Flame,
  Lock,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { BADGE_DEFINITIONS, CURRICULUM_SUBJECTS } from '../data/curriculumSeed.ts';
import { computeLevelFromXp } from '../services/firestoreService.ts';
import type {
  Achievement,
  LearningProgress,
  LibraryDoc,
  QuizAttempt,
  StudyNote,
  UserProfile,
} from '../types.ts';

interface AnalyticsGamificationViewProps {
  profile: UserProfile;
  progressRows: LearningProgress[];
  quizAttempts: QuizAttempt[];
  achievements: Achievement[];
  savedNotes: StudyNote[];
  libraryDocs: LibraryDoc[];
}

export function AnalyticsGamificationView({
  profile,
  progressRows,
  quizAttempts,
  achievements,
  savedNotes,
  libraryDocs,
}: AnalyticsGamificationViewProps) {
  const { level, nextLevelXp, progressPct } = computeLevelFromXp(profile.xp || 0);
  const unlockedKeys = new Set(achievements.map((a) => a.badgeKey));

  const subjectAnalytics = useMemo(() => {
    const map = new Map<string, { totalAcc: number; count: number; minutes: number }>();
    for (const q of quizAttempts) {
      const cur = map.get(q.subject) || { totalAcc: 0, count: 0, minutes: 0 };
      cur.totalAcc += q.accuracy;
      cur.count += 1;
      map.set(q.subject, cur);
    }
    for (const p of progressRows) {
      const subName = CURRICULUM_SUBJECTS.find((s) => s.id === p.subjectId)?.name || p.subjectId;
      const cur = map.get(subName) || { totalAcc: 0, count: 0, minutes: 0 };
      cur.minutes += p.minutesSpent;
      map.set(subName, cur);
    }
    return Array.from(map.entries()).map(([subject, data]) => ({
      subject,
      avgAccuracy: data.count > 0 ? Math.round((data.totalAcc / data.count) * 10) / 10 : null,
      attempts: data.count,
      minutes: data.minutes,
    }));
  }, [quizAttempts, progressRows]);

  const conceptRanking = useMemo(() => {
    const weakCount = new Map<string, number>();
    for (const q of quizAttempts) {
      for (const wc of q.weakConcepts || []) {
        weakCount.set(wc, (weakCount.get(wc) || 0) + 1);
      }
    }
    const weakest = Array.from(weakCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const strongest = [...progressRows]
      .sort((a, b) => b.masteryScore - a.masteryScore)
      .slice(0, 5);
    return { weakest, strongest };
  }, [quizAttempts, progressRows]);

  const recentTrend = useMemo(() => [...quizAttempts].slice(0, 8).reverse(), [quizAttempts]);

  const weeklyChallenges = [
    {
      title: 'Complete 3 Adaptive Quizzes',
      current: Math.min(3, quizAttempts.length),
      target: 3,
      rewardXp: 150,
    },
    {
      title: 'Log 120 Study Minutes',
      current: Math.min(120, profile.totalStudyMinutes || 0),
      target: 120,
      rewardXp: 120,
    },
    {
      title: 'Build 2 Library Notes or Docs',
      current: Math.min(2, savedNotes.length + libraryDocs.length),
      target: 2,
      rewardXp: 100,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Gamification & Level Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
        <div className="grid md:grid-cols-3 gap-6 items-center">
          <div className="md:col-span-2 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-cyan-400">
              Scholar Progression System
            </p>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Level {level} · {profile.xp || 0} XP
            </h1>
            <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden max-w-lg">
              <div
                className="h-full bg-gradient-to-r from-violet-600 to-cyan-500 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {nextLevelXp - (profile.xp || 0)} XP to Level {level + 1} · {achievements.length} / {BADGE_DEFINITIONS.length} badges unlocked
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Daily Learning Streak</p>
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {profile.streakDays || 1} Days
              </p>
            </div>
            <Flame className="w-8 h-8 text-amber-500" />
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-violet-600 dark:text-cyan-400" />
            Quiz Accuracy Over Time
          </h2>
          {recentTrend.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8">
              Complete quizzes in the AI Hub to populate your longitudinal accuracy chart.
            </p>
          ) : (
            <div className="flex items-end gap-3 h-48 pt-4">
              {recentTrend.map((q, idx) => (
                <div key={q.id || idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    {Math.round(q.accuracy)}%
                  </span>
                  <div className="w-full max-w-[40px] rounded-t-lg bg-gradient-to-t from-violet-600 to-cyan-500 transition-all"
                    style={{ height: `${Math.max(10, q.accuracy)}%` }}
                  />
                  <span className="text-[10px] text-slate-500 truncate w-full text-center">
                    #{idx + 1}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-cyan-500" />
            Subject-Wise Performance & Study Time
          </h2>
          {subjectAnalytics.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8">
              Subject analytics appear automatically as you log roadmap study minutes and submit quizzes.
            </p>
          ) : (
            <div className="space-y-3.5">
              {subjectAnalytics.map((s) => (
                <div key={s.subject} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{s.subject}</span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {s.avgAccuracy !== null ? `${s.avgAccuracy}% avg (${s.attempts} quizzes)` : 'No quizzes'} · {s.minutes}m studied
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-violet-600"
                      style={{ width: `${s.avgAccuracy ?? Math.min(100, s.minutes)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Strongest vs Weakest & Weekly Challenges */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Strongest & Weakest Concepts
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2">
                Top Mastered Topics
              </p>
              {conceptRanking.strongest.length === 0 ? (
                <p className="text-xs text-slate-500">No topic mastery records yet.</p>
              ) : (
                <div className="space-y-2">
                  {conceptRanking.strongest.map((t) => (
                    <div key={t.topicId} className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs">
                      <p className="font-medium text-slate-800 dark:text-slate-200 truncate">{t.topicTitle}</p>
                      <p className="text-emerald-600 dark:text-emerald-400 tabular-nums">{t.masteryScore}% mastery</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2">
                Needs Reinforcement
              </p>
              {conceptRanking.weakest.length === 0 ? (
                <p className="text-xs text-slate-500">No weak concepts detected.</p>
              ) : (
                <div className="space-y-2">
                  {conceptRanking.weakest.map(([concept, cnt]) => (
                    <div key={concept} className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs">
                      <p className="font-medium text-slate-800 dark:text-slate-200 truncate">{concept}</p>
                      <p className="text-amber-600 dark:text-amber-400 tabular-nums">{cnt} incorrect items</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Target className="w-5 h-5 text-violet-500" />
            Weekly Challenges
          </h2>
          <div className="space-y-3">
            {weeklyChallenges.map((ch) => {
              const pct = Math.min(100, Math.round((ch.current / ch.target) * 100));
              return (
                <div key={ch.title} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{ch.title}</span>
                    <span className="text-violet-600 dark:text-cyan-400 font-semibold tabular-nums">
                      {ch.current} / {ch.target} · +{ch.rewardXp} XP
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-violet-600 to-cyan-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Achievement Badges Grid */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-500" />
          Achievement Badges & Milestones
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BADGE_DEFINITIONS.map((b) => {
            const unlocked = unlockedKeys.has(b.badgeKey);
            return (
              <div
                key={b.badgeKey}
                className={`rounded-xl border p-4 space-y-2 ${
                  unlocked
                    ? 'border-violet-400/60 bg-violet-50/40 dark:bg-violet-950/20'
                    : 'border-slate-200 dark:border-slate-800 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-violet-600 dark:text-cyan-400">+{b.xpAwarded} XP</span>
                  {unlocked ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Unlocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Lock className="w-3.5 h-3.5" />
                      {b.requirementLabel}
                    </span>
                  )}
                </div>
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  {b.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">{b.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
