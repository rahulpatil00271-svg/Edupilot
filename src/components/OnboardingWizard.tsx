import { useState } from 'react';
import { CheckCircle2, GraduationCap, Loader2, Sparkles } from 'lucide-react';
import { postEduPilotJson } from '../api.ts';
import { CURRICULUM_SUBJECTS } from '../data/curriculumSeed.ts';
import {
  awardXpAndStudyTime,
  unlockBadgeIfNew,
  updateUserProfile,
} from '../services/firestoreService.ts';
import type {
  Achievement,
  AIComplexityLevel,
  LearningStyle,
  SelfProficiency,
  UserProfile,
} from '../types.ts';

interface OnboardingWizardProps {
  profile: UserProfile;
  existingBadges: Achievement[];
  onCompleted: (updated: Partial<UserProfile>, initialObjectives: string[]) => void;
}

const BRANCH_OPTIONS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Artificial Intelligence & Data Science',
  'Electronics & Communication',
  'Mechanical Engineering',
  'Science & Mathematics',
  'Commerce & Management',
];

const LEARNING_STYLES: LearningStyle[] = ['Visual', 'Conceptual', 'Step-by-Step', 'Hands-On'];
const PROFICIENCY_LEVELS: SelfProficiency[] = ['Beginner', 'Intermediate', 'Advanced'];

export function OnboardingWizard({
  profile,
  existingBadges,
  onCompleted,
}: OnboardingWizardProps) {
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [college, setCollege] = useState(profile.college || '');
  const [branch, setBranch] = useState(profile.branch || BRANCH_OPTIONS[0]);
  const [semester, setSemester] = useState(profile.semester || 'Semester 4');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(
    profile.subjects?.length
      ? profile.subjects
      : ['Data Structures & Algorithms', 'Operating Systems', 'Database Management Systems']
  );
  const [academicGoals, setAcademicGoals] = useState(
    profile.academicGoals || 'Build strong core fundamentals, ace semester exams, and prepare for technical interviews.'
  );
  const [learningStyle, setLearningStyle] = useState<LearningStyle>(profile.learningStyle || 'Step-by-Step');
  const [dailyStudyMinutes, setDailyStudyMinutes] = useState<number>(profile.dailyStudyMinutes || 90);
  const [selfProficiency, setSelfProficiency] = useState<SelfProficiency>(profile.selfProficiency || 'Intermediate');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function toggleSubject(name: string) {
    setSelectedSubjects((prev) =>
      prev.includes(name)
        ? prev.length > 1
          ? prev.filter((s) => s !== name)
          : prev
        : prev.length < 8
          ? [...prev, name]
          : prev
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim() || !college.trim() || selectedSubjects.length === 0) {
      setError('Please enter your name, college name, and select at least one subject.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const aiResult = await postEduPilotJson<{
        aiProfileSummary: string;
        aiComplexityLevel: AIComplexityLevel;
        aiConfidence: number;
        dailyObjectives: string[];
      }>('/onboarding/analyze', {
        displayName: displayName.trim(),
        college: college.trim(),
        branch,
        semester,
        subjects: selectedSubjects,
        academicGoals: academicGoals.trim(),
        learningStyle,
        dailyStudyMinutes,
        selfProficiency,
      });

      const updates: Partial<UserProfile> = {
        displayName: displayName.trim(),
        college: college.trim(),
        branch,
        semester,
        subjects: selectedSubjects,
        academicGoals: academicGoals.trim(),
        learningStyle,
        dailyStudyMinutes,
        selfProficiency,
        aiProfileSummary: aiResult.aiProfileSummary,
        aiComplexityLevel: aiResult.aiComplexityLevel,
        aiConfidence: aiResult.aiConfidence,
        onboardingCompleted: true,
      };

      await updateUserProfile(profile.uid, updates);
      await unlockBadgeIfNew(profile.uid, 'first_onboarding', existingBadges, profile);
      await awardXpAndStudyTime(profile.uid, profile, 50, 0);

      onCompleted(updates, aiResult.dailyObjectives || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save onboarding profile.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070B16] text-slate-900 dark:text-slate-100 py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Personalize Your College Learning Profile
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Gemini analyzes your responses to calibrate explanation depth, study targets, and smart roadmaps.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                College / University
              </label>
              <input
                type="text"
                required
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                placeholder="e.g. COEP Technological University"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Academic Branch / Major
              </label>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              >
                {BRANCH_OPTIONS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Current Semester / Year
              </label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              >
                {['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6', 'Semester 7', 'Semester 8', 'Postgraduate'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Active Subjects (select 1–6)
            </label>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {CURRICULUM_SUBJECTS.map((sub) => {
                const selected = selectedSubjects.includes(sub.name);
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => toggleSubject(sub.name)}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                      selected
                        ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/40 text-violet-900 dark:text-violet-200 font-medium'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="truncate pr-2">{sub.name}</span>
                    {selected && <CheckCircle2 className="w-4 h-4 text-violet-600 dark:text-cyan-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Preferred Learning Style
              </label>
              <select
                value={learningStyle}
                onChange={(e) => setLearningStyle(e.target.value as LearningStyle)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm"
              >
                {LEARNING_STYLES.map((style) => (
                  <option key={style} value={style}>{style}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Self-Assessed Proficiency
              </label>
              <select
                value={selfProficiency}
                onChange={(e) => setSelfProficiency(e.target.value as SelfProficiency)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm"
              >
                {PROFICIENCY_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>{lvl}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Daily Study Time: {dailyStudyMinutes} min
              </label>
              <input
                type="range"
                min={30}
                max={360}
                step={15}
                value={dailyStudyMinutes}
                onChange={(e) => setDailyStudyMinutes(Number(e.target.value))}
                className="w-full mt-2 accent-violet-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Academic Goals & Upcoming Deadlines
            </label>
            <textarea
              rows={3}
              required
              value={academicGoals}
              onChange={(e) => setAcademicGoals(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white px-5 py-3.5 text-sm font-semibold shadow-lg shadow-violet-600/20 transition-all"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {submitting ? 'Analyzing Profile with Gemini AI...' : 'Generate My Personalized Learning Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}
