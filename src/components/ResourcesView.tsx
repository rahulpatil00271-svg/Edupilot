import { useMemo, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  Compass,
  ExternalLink,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import { postEduPilotJson } from '../api.ts';
import { CURRICULUM_SUBJECTS, DEFAULT_CURATED_RESOURCES } from '../data/curriculumSeed.ts';
import {
  awardXpAndStudyTime,
  saveResourceToLibrary,
  unlockBadgeIfNew,
} from '../services/firestoreService.ts';
import type {
  Achievement,
  CuratedResource,
  SavedResource,
  UserProfile,
} from '../types.ts';

interface ResourcesViewProps {
  profile: UserProfile;
  curatedResources: CuratedResource[];
  savedResources: SavedResource[];
  achievements: Achievement[];
}

interface DiscoveredResource {
  title: string;
  source: string;
  resourceType: string;
  url: string;
  description: string;
  duration: string;
  difficulty: string;
}

export function ResourcesView({
  profile,
  curatedResources,
  savedResources,
  achievements,
}: ResourcesViewProps) {
  const subjectChoices = profile.subjects?.length
    ? profile.subjects
    : CURRICULUM_SUBJECTS.map((s) => s.name);

  const [subject, setSubject] = useState(subjectChoices[0]);
  const [topic, setTopic] = useState('Graph Algorithms & Shortest Paths');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [collectionTag, setCollectionTag] = useState('Exam Prep');

  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [aiTip, setAiTip] = useState('');
  const [discovered, setDiscovered] = useState<DiscoveredResource[]>([]);
  const [catalogFilter, setCatalogFilter] = useState('All');

  const savedUrlSet = useMemo(() => new Set(savedResources.map((r) => r.url)), [savedResources]);

  const combinedCatalog = useMemo(() => {
    const adminIds = new Set(curatedResources.map((r) => r.url));
    const defaults = DEFAULT_CURATED_RESOURCES.filter((d) => !adminIds.has(d.url));
    const merged = [...curatedResources, ...defaults];
    if (catalogFilter === 'All') return merged;
    return merged.filter((r) => r.subject === catalogFilter);
  }, [curatedResources, catalogFilter]);

  async function handleDiscover(e: React.FormEvent) {
    e.preventDefault();
    setSearchError('');
    setSearching(true);
    try {
      const res = await postEduPilotJson<{
        summary: string;
        resources: DiscoveredResource[];
      }>('/resources/discover', { topic, subject, difficulty });
      setAiTip(res.summary);
      setDiscovered(res.resources || []);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Unable to discover resources.');
    } finally {
      setSearching(false);
    }
  }

  async function handleSaveResource(item: {
    title: string;
    source: string;
    resourceType?: string;
    url: string;
    description?: string;
    duration?: string;
    difficulty?: string;
    subject: string;
  }) {
    if (savedUrlSet.has(item.url)) return;
    await saveResourceToLibrary(profile.uid, {
      ...item,
      collectionName: collectionTag,
    });
    await awardXpAndStudyTime(profile.uid, profile, 15, 0);
    if (savedResources.length + 1 >= 3) {
      await unlockBadgeIfNew(profile.uid, 'library_curator', achievements, profile);
    }
  }

  return (
    <div className="space-y-6">
      {/* Search-Grounded Discovery Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Compass className="w-6 h-6 text-violet-600 dark:text-cyan-400" />
            Resource Recommendation Engine
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Uses Gemini Google Search grounding to retrieve real college lectures, official docs, YouTube walkthroughs, and practice portals.
          </p>
        </div>

        <form onSubmit={handleDiscover} className="grid sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Subject</label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            >
              {subjectChoices.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Topic</label>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Level</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={searching}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white px-4 py-2.5 text-sm font-semibold"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Find Verified Links
            </button>
          </div>
        </form>

        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Save into collection:</span>
          {['Exam Prep', 'Core Concepts', 'Assignments'].map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => setCollectionTag(col)}
              className={`px-2.5 py-1 rounded-lg border ${
                collectionTag === col
                  ? 'border-cyan-500 text-cyan-700 dark:text-cyan-300 font-semibold'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              {col}
            </button>
          ))}
        </div>

        {searchError && <p className="text-xs text-rose-600 dark:text-rose-400">{searchError}</p>}

        {aiTip && (
          <div className="rounded-xl border border-cyan-200 dark:border-cyan-900/50 bg-cyan-50/50 dark:bg-cyan-950/20 p-4 text-sm text-slate-700 dark:text-slate-200">
            <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 flex items-center gap-1 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              Study Strategy Tip
            </p>
            {aiTip}
          </div>
        )}

        {discovered.length > 0 && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
            {discovered.map((res) => {
              const saved = savedUrlSet.has(res.url);
              return (
                <div
                  key={res.url}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-violet-600 dark:text-cyan-400">
                      {res.resourceType} · {res.source}
                    </p>
                    <h3 className="mt-1 font-semibold text-sm text-slate-900 dark:text-white line-clamp-2">
                      {res.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{res.description}</p>
                    <p className="mt-2 text-[11px] text-slate-500">
                      {res.difficulty} · {res.duration}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-cyan-400 hover:underline"
                    >
                      Open Link
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      disabled={saved}
                      onClick={() => handleSaveResource({ ...res, subject })}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                        saved
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-violet-500'
                      }`}
                    >
                      {saved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                      {saved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Curated College Catalog */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Curated Academic Library
          </h2>
          <select
            value={catalogFilter}
            onChange={(e) => setCatalogFilter(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
          >
            <option value="All">All Subjects</option>
            {CURRICULUM_SUBJECTS.map((s) => (
              <option key={s.id} value={s.name}>{s.name}</option>
            ))}
          </select>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {combinedCatalog.map((res) => {
            const saved = savedUrlSet.has(res.url);
            return (
              <div
                key={res.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">
                    {res.resourceType || 'Resource'} · {res.source}
                  </p>
                  <h3 className="mt-1 font-semibold text-sm text-slate-900 dark:text-white">{res.title}</h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{res.description}</p>
                  <p className="mt-2 text-[11px] text-slate-500">
                    {res.subject} · {res.difficulty || 'Intermediate'} · {res.duration || 'Self-paced'}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-cyan-400 hover:underline"
                  >
                    Visit
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    disabled={saved}
                    onClick={() => handleSaveResource(res)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-violet-600"
                  >
                    {saved ? <BookmarkCheck className="w-3.5 h-3.5 text-emerald-500" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                    {saved ? 'Saved' : 'Bookmark'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
