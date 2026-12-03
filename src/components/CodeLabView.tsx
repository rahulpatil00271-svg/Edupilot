import { useState } from 'react';
import {
  Bug,
  CheckCircle2,
  Code2,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { postEduPilotJson } from '../api.ts';
import { CODING_PROBLEMS } from '../data/curriculumSeed.ts';
import { awardXpAndStudyTime } from '../services/firestoreService.ts';
import type { UserProfile } from '../types.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';

interface CodeLabViewProps {
  profile: UserProfile;
  sandboxConfigured: boolean;
}

export function CodeLabView({ profile, sandboxConfigured }: CodeLabViewProps) {
  const [selectedProblemId, setSelectedProblemId] = useState(CODING_PROBLEMS[0].id);
  const initialProblem = CODING_PROBLEMS[0];

  const [language, setLanguage] = useState<'python' | 'cpp' | 'java'>(initialProblem.language);
  const [code, setCode] = useState(initialProblem.starterCode);
  const [stdin, setStdin] = useState('');
  const [aiNotes, setAiNotes] = useState('');
  const [aiFeedback, setAiFeedback] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const [execLoading, setExecLoading] = useState(false);
  const [execOutput, setExecOutput] = useState<string>('');
  const [execError, setExecError] = useState<string>('');

  const activeProblem = CODING_PROBLEMS.find((p) => p.id === selectedProblemId) || CODING_PROBLEMS[0];

  function handleSelectProblem(probId: string) {
    const found = CODING_PROBLEMS.find((p) => p.id === probId);
    if (!found) return;
    setSelectedProblemId(found.id);
    setLanguage(found.language);
    setCode(found.starterCode);
    setAiFeedback('');
    setExecOutput('');
    setExecError('');
  }

  async function handleAiAction(action: 'explain' | 'debug' | 'quality' | 'evaluate') {
    setAiLoading(true);
    setAiFeedback('');
    try {
      const res = await postEduPilotJson<{ feedback: string }>('/code/assist', {
        action,
        language,
        code,
        problemPrompt: `${activeProblem.title}: ${activeProblem.prompt}`,
        errorOrNotes: aiNotes || execError || undefined,
      });
      setAiFeedback(res.feedback);
      await awardXpAndStudyTime(profile.uid, profile, 15, 5);
    } catch (err) {
      setAiFeedback(err instanceof Error ? err.message : 'Unable to run AI code analysis.');
    } finally {
      setAiLoading(false);
    }
  }

  async function handleRunSandbox() {
    setExecLoading(true);
    setExecOutput('');
    setExecError('');
    try {
      const res = await postEduPilotJson<{
        available: boolean;
        result?: {
          stdout?: string;
          stderr?: string;
          compile_output?: string;
          status?: { description?: string };
        };
      }>('/code/execute', { language, code, stdin });
      const r = res.result;
      const statusText = r?.status?.description ? `[${r.status.description}]\n` : '';
      const combined = `${statusText}${r?.stdout || ''}${r?.stderr ? `\nStderr:\n${r.stderr}` : ''}${
        r?.compile_output ? `\nCompiler:\n${r.compile_output}` : ''
      }`;
      setExecOutput(combined.trim() || 'Execution completed with no output.');
    } catch (err) {
      setExecError(err instanceof Error ? err.message : 'Execution failed.');
    } finally {
      setExecLoading(false);
    }
  }

  const lineCount = Math.max(12, code.split('\n').length);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Code2 className="w-6 h-6 text-violet-600 dark:text-cyan-400" />
              Interactive Code Learning Lab
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Practice Python, C++, and Java with structured test cases, Gemini code quality evaluation, and optional Judge0 remote execution.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {sandboxConfigured ? 'Remote Judge0 Sandbox Connected' : 'AI Evaluation Ready · Judge0 Optional'}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {CODING_PROBLEMS.map((prob) => (
            <button
              key={prob.id}
              type="button"
              onClick={() => handleSelectProblem(prob.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
                selectedProblemId === prob.id
                  ? 'bg-violet-600 border-violet-600 text-white'
                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {prob.language.toUpperCase()} · {prob.title}
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-violet-600 dark:text-cyan-400">
              {activeProblem.topic} · {activeProblem.difficulty}
            </span>
          </div>
          <p className="text-sm text-slate-800 dark:text-slate-200">{activeProblem.prompt}</p>
          <div className="grid sm:grid-cols-2 gap-2 pt-2">
            {activeProblem.testCases.map((tc, i) => (
              <div key={i} className="rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5 text-xs font-mono">
                <p className="text-slate-500">Input: {tc.input}</p>
                <p className="text-emerald-600 dark:text-emerald-400 mt-0.5">Expected: {tc.expectedOutput}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Code Editor Column */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl overflow-hidden border border-slate-800 bg-[#0B1120] text-slate-100 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800 bg-[#111827]">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'python' | 'cpp' | 'java')}
                className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-xs font-mono text-slate-200"
              >
                <option value="python">Python 3</option>
                <option value="cpp">C++ 17</option>
                <option value="java">Java 17</option>
              </select>

              <button
                type="button"
                disabled={execLoading}
                onClick={handleRunSandbox}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white px-3 py-1.5 text-xs font-semibold"
              >
                {execLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                Run in Sandbox
              </button>
            </div>

            <div className="flex font-mono text-xs leading-6">
              <div className="select-none py-3 px-3 text-right text-slate-500 bg-[#080D1A] border-r border-slate-800/80">
                {Array.from({ length: lineCount }, (_, idx) => (
                  <div key={idx}>{idx + 1}</div>
                ))}
              </div>
              <textarea
                rows={16}
                spellCheck={false}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="flex-1 bg-transparent p-3 text-slate-100 focus:outline-none resize-y font-mono leading-6"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              placeholder="Optional stdin input"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono"
            />
            <input
              type="text"
              value={aiNotes}
              onChange={(e) => setAiNotes(e.target.value)}
              placeholder="Optional error message or question for debugger"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => handleAiAction('explain')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white px-3.5 py-2 text-xs font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Explain Logic
            </button>
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => handleAiAction('debug')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold"
            >
              <Bug className="w-3.5 h-3.5 text-amber-500" />
              Debug Issues
            </button>
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => handleAiAction('quality')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-500" />
              Code Quality & Complexity
            </button>
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => handleAiAction('evaluate')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Evaluate vs Test Cases
            </button>
          </div>
        </div>

        {/* Output & AI Feedback Column */}
        <div className="lg:col-span-5 space-y-4">
          {(execOutput || execError) && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Sandbox Output
              </p>
              {execError ? (
                <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed">{execError}</p>
              ) : (
                <pre className="text-xs font-mono text-slate-800 dark:text-emerald-300 whitespace-pre-wrap">
                  {execOutput}
                </pre>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 min-h-[300px]">
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-cyan-400 mb-3">
              AI Code Review & Conceptual Feedback
            </p>
            {aiLoading ? (
              <div className="flex items-center gap-2 text-sm text-slate-500 py-8">
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing your {language} implementation...
              </div>
            ) : aiFeedback ? (
              <MarkdownRenderer content={aiFeedback} />
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Click Explain Logic, Debug Issues, Code Quality, or Evaluate vs Test Cases to receive college interview-grade feedback from Gemini.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
