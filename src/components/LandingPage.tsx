import { useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  BrainCircuit,
  Code2,
  Compass,
  Download,
  Moon,
  Route,
  Sparkles,
  Sun,
  Target,
} from 'lucide-react';
import heroIllustration from '../assets/images/edupilot_college_hero_1796315033841.jpg';
import roadmapBlueprint from '../assets/images/edupilot_roadmap_blueprint_1796315034070.jpg';

interface LandingPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onGetStarted: () => void;
}

const CAPABILITIES = [
  {
    icon: BrainCircuit,
    title: '6 Adaptive Gemini AI Engines',
    desc: 'Personal tutor with hint-before-answer coaching, knowledge gap diagnostics, exam study planner, notes & flashcards generator, adaptive quizzes, and image/PDF doubt solver.',
  },
  {
    icon: Route,
    title: 'Dependency Smart Learning Path',
    desc: 'Visual module-to-topic mastery graph with prerequisite unlocking, completion tracking, and Gemini recommending your highest-impact next concept.',
  },
  {
    icon: Code2,
    title: 'Interactive Coding Lab',
    desc: 'Write Python, C++, or Java against real college test cases, get AI debugging and complexity reviews, or execute in a remote Judge0 sandbox.',
  },
  {
    icon: Compass,
    title: 'Search-Grounded Resources',
    desc: 'Discover verified MIT OCW, NPTEL, official docs, and curated references via Google Search grounding and organize them in your personal library.',
  },
  {
    icon: BookOpenCheck,
    title: 'Semantic Document Library',
    desc: 'Upload PDFs and lecture notes, extract structured content, and query across your materials using Gemini semantic embeddings with cited answers.',
  },
  {
    icon: Target,
    title: 'Real Analytics & Progression',
    desc: 'Watch AI complexity and confidence evolve from actual quiz attempts, earn XP, maintain daily study streaks, and unlock scholarly milestones.',
  },
];

export function LandingPage({ theme, onToggleTheme, onGetStarted }: LandingPageProps) {
  const [heroLoaded, setHeroLoaded] = useState(true);
  const [roadmapLoaded, setRoadmapLoaded] = useState(true);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070B16] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top 3-zone SaaS Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#0B1222]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white">
                EDUPILOT <span className="text-violet-600 dark:text-violet-400">AI</span>
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#engines" className="hover:text-violet-600 dark:hover:text-cyan-400 transition-colors whitespace-nowrap">
              AI Learning Engines
            </a>
            <a href="#roadmap-preview" className="hover:text-violet-600 dark:hover:text-cyan-400 transition-colors whitespace-nowrap">
              Smart Roadmaps
            </a>
            <a href="#workflow" className="hover:text-violet-600 dark:hover:text-cyan-400 transition-colors whitespace-nowrap">
              Adaptive Workflow
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href="/download/edupilot-ai.zip"
              download="edupilot-ai.zip"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-violet-600 dark:text-cyan-400" />
              Export .zip
            </a>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 text-sm font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0"
            >
              Launch Workspace
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-violet-600 dark:text-cyan-400">
              College Academic Intelligence · Adaptive Tutoring · Mentorship
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12] text-balance">
              Master college coursework with an AI companion built around how you learn.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              EduPilot AI calibrates to your engineering branch, semester, available study hours, and quiz performance—detecting conceptual gaps early, generating exam study plans, and guiding you with hints instead of passive shortcuts.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white px-6 py-3.5 text-sm font-semibold shadow-lg shadow-violet-600/20 transition-all whitespace-nowrap shrink-0"
              >
                Sign in with Google
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="/download/edupilot-ai.zip"
                download="edupilot-ai.zip"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800 px-5 py-3.5 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4 text-violet-600 dark:text-cyan-400" />
                Download Project (.zip)
              </a>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Gemini Adaptive Tutoring</span>
              <span>·</span>
              <span>Python / C++ / Java Lab</span>
              <span>·</span>
              <span>Semantic Library Search</span>
              <span>·</span>
              <span>Firestore Cloud Sync</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 shadow-2xl">
              {heroLoaded ? (
                <img
                  src={heroIllustration}
                  alt="EDUPILOT AI college workspace environment"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroLoaded(false)}
                  className="w-full h-[320px] sm:h-[400px] object-cover"
                />
              ) : (
                <div className="w-full h-[360px] flex items-center justify-center bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#083344] p-8 text-center">
                  <div className="space-y-2">
                    <Sparkles className="w-10 h-10 text-cyan-400 mx-auto" />
                    <p className="text-sm font-semibold text-white">EDUPILOT AI Adaptive Learning Workspace</p>
                  </div>
                </div>
              )}
              <div className="p-4 sm:p-5 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">AI Modules</p>
                  <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums">6 Engines</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Code Languages</p>
                  <p className="text-base font-bold text-slate-900 dark:text-white">Py · C++ · Java</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Retrieval</p>
                  <p className="text-base font-bold text-violet-600 dark:text-cyan-400">Grounded Citations</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="engines" className="border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1222] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest text-violet-600 dark:text-cyan-400">
              Platform Architecture
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white">
              Everything a college learner needs in one adaptive system
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F172A] p-6 hover:border-violet-400/60 dark:hover:border-violet-500/50 transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-violet-600/10 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {cap.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {cap.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Roadmap & Adaptive Workflow Showcase */}
      <section id="roadmap-preview" className="py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 shadow-xl">
              {roadmapLoaded ? (
                <img
                  src={roadmapBlueprint}
                  alt="EDUPILOT AI dependency roadmap blueprint"
                  referrerPolicy="no-referrer"
                  onError={() => setRoadmapLoaded(false)}
                  className="w-full h-[300px] sm:h-[340px] object-cover"
                />
              ) : (
                <div className="w-full h-[320px] flex items-center justify-center bg-slate-900 text-slate-300">
                  Smart Learning Path Dependency Graph
                </div>
              )}
            </div>
          </div>

          <div id="workflow" className="lg:col-span-6 order-1 lg:order-2 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-cyan-600 dark:text-cyan-400">
              Continuous Personalization Loop
            </p>
            <h2 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
              From onboarding calibration to exam mastery
            </h2>
            <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4">
                <p className="font-semibold text-slate-900 dark:text-white">1. Academic Baseline & Learning Style</p>
                <p className="mt-1">Tell EduPilot your college, branch, semester, daily hours, and study style—Gemini builds an initial strategy with transparent starting confidence.</p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4">
                <p className="font-semibold text-slate-900 dark:text-white">2. Practice, Diagnostics & Hint-First Coaching</p>
                <p className="mt-1">Every quiz score, missed concept, and study session feeds your real Firestore progression profile and recalibrates explanation rigor automatically.</p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4">
                <p className="font-semibold text-slate-900 dark:text-white">3. Student Control & Transparency</p>
                <p className="mt-1">Inspect your AI confidence indicator anytime and override complexity or learning preferences manually whenever you want.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
        EDUPILOT AI — Personal AI Learning Companion for College Students
      </footer>
    </div>
  );
}
