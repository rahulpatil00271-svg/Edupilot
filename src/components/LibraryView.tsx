import { useMemo, useState } from 'react';
import {
  BookMarked,
  ExternalLink,
  FileText,
  FolderOpen,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { postEduPilotForm, postEduPilotJson } from '../api.ts';
import { CURRICULUM_SUBJECTS } from '../data/curriculumSeed.ts';
import {
  awardXpAndStudyTime,
  deleteUserSubdoc,
  saveLibraryDoc,
  unlockBadgeIfNew,
} from '../services/firestoreService.ts';
import type {
  Achievement,
  LibraryDoc,
  SavedResource,
  StudyNote,
  UserProfile,
} from '../types.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';

interface LibraryViewProps {
  profile: UserProfile;
  libraryDocs: LibraryDoc[];
  savedNotes: StudyNote[];
  savedResources: SavedResource[];
  achievements: Achievement[];
}

export function LibraryView({
  profile,
  libraryDocs,
  savedNotes,
  savedResources,
  achievements,
}: LibraryViewProps) {
  const subjectChoices = profile.subjects?.length
    ? profile.subjects
    : CURRICULUM_SUBJECTS.map((s) => s.name);

  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadSubject, setUploadSubject] = useState(subjectChoices[0]);
  const [uploadCollection, setUploadCollection] = useState('Core Concepts');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const [filterSubject, setFilterSubject] = useState('All');
  const [semanticQuery, setSemanticQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [semanticResult, setSemanticResult] = useState<{
    answer: string;
    matchedDocs: Array<{ id: string; title: string; subject: string; relevance: number }>;
  } | null>(null);

  const filteredDocs = useMemo(
    () => (filterSubject === 'All' ? libraryDocs : libraryDocs.filter((d) => d.subject === filterSubject)),
    [libraryDocs, filterSubject]
  );

  const filteredNotes = useMemo(
    () => (filterSubject === 'All' ? savedNotes : savedNotes.filter((n) => n.subject === filterSubject)),
    [savedNotes, filterSubject]
  );

  const filteredResources = useMemo(
    () => (filterSubject === 'All' ? savedResources : savedResources.filter((r) => r.subject === filterSubject)),
    [savedResources, filterSubject]
  );

  async function handleUploadDocument(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile) {
      setUploadError('Choose a PDF, TXT, or MD file to extract and index.');
      return;
    }
    setUploadError('');
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', uploadFile);
      const extracted = await postEduPilotForm<{ fileName: string; contentText: string }>(
        '/library/extract',
        form
      );

      await saveLibraryDoc(profile.uid, {
        title: uploadTitle.trim() || extracted.fileName,
        subject: uploadSubject,
        collectionName: uploadCollection,
        fileName: extracted.fileName,
        contentText: extracted.contentText || 'No readable text extracted.',
      });
      await awardXpAndStudyTime(profile.uid, profile, 30, 5);
      await unlockBadgeIfNew(profile.uid, 'library_curator', achievements, profile);

      setUploadTitle('');
      setUploadFile(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSemanticSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!semanticQuery.trim()) return;
    setSearchError('');
    setSearching(true);
    try {
      const corpus = [
        ...libraryDocs.map((d) => ({
          id: d.id || d.fileName,
          title: d.title,
          subject: d.subject,
          contentText: d.contentText,
        })),
        ...savedNotes.map((n) => ({
          id: n.id || n.title,
          title: n.title,
          subject: n.subject,
          contentText: `${n.summary}\n${n.structuredNotes}`,
        })),
      ];

      const res = await postEduPilotJson<{
        answer: string;
        matchedDocs: Array<{ id: string; title: string; subject: string; relevance: number }>;
      }>('/library/semantic-search', {
        query: semanticQuery.trim(),
        documents: corpus.slice(0, 20),
      });
      setSemanticResult(res);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Semantic search failed.');
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* AI Semantic Search Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookMarked className="w-6 h-6 text-violet-600 dark:text-cyan-400" />
            Student Library & AI Semantic Search
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Upload PDFs or study notes and ask questions grounded strictly in your personal documents using Gemini embeddings.
          </p>
        </div>

        <form onSubmit={handleSemanticSearch} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={semanticQuery}
            onChange={(e) => setSemanticQuery(e.target.value)}
            placeholder="Ask a question across your uploaded PDFs and saved AI notes..."
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white px-5 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Semantic Search
          </button>
        </form>

        {searchError && <p className="text-xs text-rose-600 dark:text-rose-400">{searchError}</p>}

        {semanticResult && (
          <div className="rounded-xl border border-violet-200 dark:border-violet-900/60 bg-violet-50/40 dark:bg-violet-950/20 p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-cyan-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Grounded Retrieval Answer
            </p>
            <MarkdownRenderer content={semanticResult.answer} />
            {semanticResult.matchedDocs.length > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
                {semanticResult.matchedDocs.map((m) => (
                  <span key={m.id} className="font-medium">
                    {m.title} ({m.relevance}% match)
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Upload + Collections Grid */}
      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleUploadDocument}
          className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4 h-fit"
        >
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Upload Study Document
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Document Title</label>
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="e.g. OS Unit 3 Paging Lecture Notes"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Subject</label>
            <select
              value={uploadSubject}
              onChange={(e) => setUploadSubject(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            >
              {subjectChoices.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Collection</label>
            <select
              value={uploadCollection}
              onChange={(e) => setUploadCollection(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="Core Concepts">Core Concepts</option>
              <option value="Exam Prep">Exam Prep</option>
              <option value="Assignments">Assignments</option>
            </select>
          </div>
          <label className="flex items-center gap-2 cursor-pointer rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-3.5 py-3 text-xs text-slate-600 dark:text-slate-300">
            <Upload className="w-4 h-4 text-violet-500 shrink-0" />
            <span className="truncate">{uploadFile ? uploadFile.name : 'Choose PDF, TXT, or MD (max 8 MB)'}</span>
            <input
              type="file"
              accept=".pdf,.txt,.md"
              className="hidden"
              onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
            />
          </label>
          {uploadError && <p className="text-xs text-rose-600 dark:text-rose-400">{uploadError}</p>}
          <button
            type="submit"
            disabled={uploading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white py-2.5 text-sm font-semibold"
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Extract & Save Document
          </button>
        </form>

        <div className="lg:col-span-8 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-cyan-500" />
              Saved Collections
            </h2>
            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
            >
              <option value="All">All Subjects</option>
              {subjectChoices.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Uploaded Docs */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Uploaded Study Files ({filteredDocs.length})
            </h3>
            {filteredDocs.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No documents uploaded for this filter yet.</p>
            ) : (
              filteredDocs.map((docItem) => (
                <div
                  key={docItem.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">{docItem.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {docItem.subject} · {docItem.collectionName} · {docItem.fileName}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {docItem.contentText}
                    </p>
                  </div>
                  {docItem.id && (
                    <button
                      type="button"
                      onClick={() => deleteUserSubdoc(profile.uid, 'libraryDocs', docItem.id!)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 shrink-0"
                      aria-label="Delete document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Saved Notes */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Saved AI Notes & Flashcards ({filteredNotes.length})
            </h3>
            {filteredNotes.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No saved AI notes yet.</p>
            ) : (
              filteredNotes.map((note) => (
                <div
                  key={note.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-violet-500 shrink-0" />
                      {note.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {note.subject} · {note.flashcards?.length || 0} flashcards
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">{note.summary}</p>
                  </div>
                  {note.id && (
                    <button
                      type="button"
                      onClick={() => deleteUserSubdoc(profile.uid, 'notes', note.id!)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 shrink-0"
                      aria-label="Delete note"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Bookmarked Resources */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Bookmarked Resources ({filteredResources.length})
            </h3>
            {filteredResources.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">Bookmark recommended links in the Resources module.</p>
            ) : (
              filteredResources.map((res) => (
                <div
                  key={res.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5"
                >
                  <div className="min-w-0">
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-sm text-violet-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1"
                    >
                      {res.title}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {res.subject} · {res.source} · {res.collectionName || 'Saved'}
                    </p>
                  </div>
                  {res.id && (
                    <button
                      type="button"
                      onClick={() => deleteUserSubdoc(profile.uid, 'savedResources', res.id!)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 shrink-0"
                      aria-label="Remove bookmark"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
