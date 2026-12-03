import { useEffect, useState } from 'react';
import {
  BookOpen,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { ADMIN_BOOTSTRAP_EMAIL } from '../firebase.ts';
import {
  createCuratedResource,
  deleteCuratedResource,
  deleteGlobalSubject,
  fetchAllUsersForAdmin,
  updateUserRoleByAdmin,
  upsertGlobalSubject,
} from '../services/firestoreService.ts';
import type { CuratedResource, SubjectRecord, UserProfile } from '../types.ts';

interface AdminDashboardProps {
  profile: UserProfile;
  curatedResources: CuratedResource[];
  adminSubjects: SubjectRecord[];
  onRefreshGlobal: () => Promise<void>;
}

export function AdminDashboard({
  profile,
  curatedResources,
  adminSubjects,
  onRefreshGlobal,
}: AdminDashboardProps) {
  const isAdmin =
    profile.role === 'admin' ||
    profile.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [error, setError] = useState('');

  // Resource form
  const [resTitle, setResTitle] = useState('');
  const [resSource, setResSource] = useState('');
  const [resUrl, setResUrl] = useState('');
  const [resSubject, setResSubject] = useState('Data Structures & Algorithms');
  const [resDifficulty, setResDifficulty] = useState('Intermediate');
  const [resDesc, setResDesc] = useState('');
  const [savingRes, setSavingRes] = useState(false);

  // Subject form
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subBranch, setSubBranch] = useState('Computer Science & Engineering');
  const [subDesc, setSubDesc] = useState('');
  const [savingSub, setSavingSub] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    setLoadingUsers(true);
    fetchAllUsersForAdmin()
      .then((rows) => setUsers(rows))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load user directory.'))
      .finally(() => setLoadingUsers(false));
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-8 text-center">
        <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
          Administrator privileges are required to view this dashboard.
        </p>
      </div>
    );
  }

  const totalStudents = users.filter((u) => u.role === 'student').length;
  const activeLearners = users.filter((u) => (u.totalStudyMinutes || 0) > 0 || u.onboardingCompleted).length;
  const totalMinutesAll = users.reduce((acc, u) => acc + (u.totalStudyMinutes || 0), 0);

  async function handleAddResource(e: React.FormEvent) {
    e.preventDefault();
    setSavingRes(true);
    setError('');
    try {
      await createCuratedResource(profile.uid, {
        title: resTitle.trim(),
        source: resSource.trim(),
        resourceType: 'Curated',
        url: resUrl.trim(),
        description: resDesc.trim() || 'Admin curated study resource.',
        duration: 'Self-paced',
        difficulty: resDifficulty,
        subject: resSubject,
      });
      setResTitle('');
      setResSource('');
      setResUrl('');
      setResDesc('');
      await onRefreshGlobal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish resource.');
    } finally {
      setSavingRes(false);
    }
  }

  async function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    setSavingSub(true);
    setError('');
    try {
      const slug = `${subCode}_${subName}`.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      await upsertGlobalSubject(profile.uid, slug, {
        name: subName.trim(),
        code: subCode.trim().toUpperCase(),
        branch: subBranch.trim(),
        description: subDesc.trim(),
      });
      setSubName('');
      setSubCode('');
      setSubDesc('');
      await onRefreshGlobal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save subject.');
    } finally {
      setSavingSub(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-600/10 text-violet-600 dark:text-cyan-400 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Admin Operations & Curriculum Control
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Platform-wide learner metrics, role governance, curated resources, and official curriculum subjects.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Platform KPIs */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Registered Students</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {totalStudents}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Learners</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {activeLearners}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Cumulative Study Minutes</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {totalMinutesAll} min
          </p>
        </div>
      </div>

      {/* Curated Resources + Subjects Forms */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-violet-500" />
            Manage Curated Resources ({curatedResources.length})
          </h2>
          <form onSubmit={handleAddResource} className="space-y-3">
            <input
              type="text"
              required
              value={resTitle}
              onChange={(e) => setResTitle(e.target.value)}
              placeholder="Resource Title"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={resSource}
                onChange={(e) => setResSource(e.target.value)}
                placeholder="Source (e.g. NPTEL)"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={resSubject}
                onChange={(e) => setResSubject(e.target.value)}
                placeholder="Subject"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="url"
                required
                value={resUrl}
                onChange={(e) => setResUrl(e.target.value)}
                placeholder="https://..."
                className="col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
              <select
                value={resDifficulty}
                onChange={(e) => setResDifficulty(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <input
              type="text"
              value={resDesc}
              onChange={(e) => setResDesc(e.target.value)}
              placeholder="Short description"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={savingRes}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              {savingRes ? 'Publishing...' : 'Publish Resource'}
            </button>
          </form>

          <div className="space-y-2 pt-2">
            {curatedResources.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs">
                <span className="truncate font-medium text-slate-800 dark:text-slate-200">{r.title}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCuratedResource(r.id);
                    await onRefreshGlobal();
                  }}
                  className="text-slate-400 hover:text-rose-500 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Curriculum Subjects ({adminSubjects.length})
          </h2>
          <form onSubmit={handleAddSubject} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={subCode}
                onChange={(e) => setSubCode(e.target.value)}
                placeholder="Code (CS405)"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="Subject Name"
                className="col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              required
              value={subBranch}
              onChange={(e) => setSubBranch(e.target.value)}
              placeholder="Academic Branch"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={subDesc}
              onChange={(e) => setSubDesc(e.target.value)}
              placeholder="Syllabus scope summary"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={savingSub}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              {savingSub ? 'Saving...' : 'Save Curriculum Subject'}
            </button>
          </form>

          <div className="space-y-2 pt-2">
            {adminSubjects.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs">
                <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                  {s.code} · {s.name}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteGlobalSubject(s.id);
                    await onRefreshGlobal();
                  }}
                  className="text-slate-400 hover:text-rose-500 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* User Directory */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-cyan-500" />
          User Directory & Role Management
        </h2>
        {loadingUsers ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading users...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Learner</th>
                  <th className="py-2.5 pr-4">College / Branch</th>
                  <th className="py-2.5 pr-4">XP / Streak</th>
                  <th className="py-2.5 pr-4">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-2.5 pr-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{u.displayName}</p>
                      <p className="text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                      {u.college || 'Pending onboarding'} · {u.branch || '—'}
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums text-slate-700 dark:text-slate-300">
                      {u.xp} XP · {u.streakDays}d
                    </td>
                    <td className="py-2.5 pr-4">
                      <select
                        value={u.role}
                        disabled={u.uid === profile.uid}
                        onChange={async (e) => {
                          const nextRole = e.target.value as 'student' | 'admin';
                          await updateUserRoleByAdmin(u.uid, nextRole);
                          setUsers((prev) =>
                            prev.map((row) => (row.uid === u.uid ? { ...row, role: nextRole } : row))
                          );
                        }}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
                      >
                        <option value="student">student</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
