import { useCallback, useEffect, useState } from 'react';
import { getRedirectResult, onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  BarChart3,
  BookMarked,
  BrainCircuit,
  Code2,
  Compass,
  Download,
  Flame,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Route,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { fetchHealthStatus } from './api.ts';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { ADMIN_BOOTSTRAP_EMAIL, auth, db, testFirestoreConnection } from './firebase.ts';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AILearningHub } from './components/AILearningHub.tsx';
import { AnalyticsGamificationView } from './components/AnalyticsGamificationView.tsx';
import { AuthGate } from './components/AuthGate.tsx';
import { CodeLabView } from './components/CodeLabView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { LearningPathView } from './components/LearningPathView.tsx';
import { LibraryView } from './components/LibraryView.tsx';
import { OnboardingWizard } from './components/OnboardingWizard.tsx';
import { ResourcesView } from './components/ResourcesView.tsx';
import {
  ensureUserProfile,
  fetchCuratedResources,
  fetchGlobalSubjects,
  subscribeSubcollection,
} from './services/firestoreService.ts';
import type {
  Achievement,
  ActiveTab,
  CuratedResource,
  LearningProgress,
  LibraryDoc,
  QuizAttempt,
  SavedResource,
  StudyNote,
  StudyPlan,
  SubjectRecord,
  UserProfile,
} from './types.ts';

function EduPilotShell() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('edupilot_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [fbUser, setFbUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showAuthGate, setShowAuthGate] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [initialObjectives, setInitialObjectives] = useState<string[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [aiHubSubTab, setAiHubSubTab] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sandboxConfigured, setSandboxConfigured] = useState(false);

  // Real-time Firestore collections
  const [progressRows, setProgressRows] = useState<LearningProgress[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [studyPlans, setStudyPlans] = useState<StudyPlan[]>([]);
  const [savedNotes, setSavedNotes] = useState<StudyNote[]>([]);
  const [savedResources, setSavedResources] = useState<SavedResource[]>([]);
  const [libraryDocs, setLibraryDocs] = useState<LibraryDoc[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [curatedResources, setCuratedResources] = useState<CuratedResource[]>([]);
  const [adminSubjects, setAdminSubjects] = useState<SubjectRecord[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('edupilot_theme', theme);
  }, [theme]);

  useEffect(() => {
    getRedirectResult(auth).catch(() => undefined);
    testFirestoreConnection().catch(() => undefined);
    fetchHealthStatus()
      .then((h) => setSandboxConfigured(Boolean(h.sandboxConfigured)))
      .catch(() => undefined);
  }, []);

  const refreshGlobalData = useCallback(async () => {
    try {
      const [resList, subList] = await Promise.all([
        fetchCuratedResources(),
        fetchGlobalSubjects(),
      ]);
      setCuratedResources(resList);
      setAdminSubjects(subList);
    } catch {
      // Ignore if not signed in yet
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        return;
      }

      setProfileLoading(true);
      try {
        const ensured = await ensureUserProfile({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
        });
        setProfile(ensured);
        await refreshGlobalData();
      } finally {
        setProfileLoading(false);
      }
    });
    return unsub;
  }, [refreshGlobalData]);

  // Live Firestore listeners once signed in
  useEffect(() => {
    if (!fbUser) return;
    const uid = fbUser.uid;
    const unsubProfile = onSnapshot(doc(db, 'users', uid), (snap) => {
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
      }
    });

    const unsubs = [
      unsubProfile,
      subscribeSubcollection<LearningProgress>(uid, 'learningProgress', 'updatedAt', setProgressRows, 60),
      subscribeSubcollection<QuizAttempt>(uid, 'quizAttempts', 'createdAt', setQuizAttempts, 40),
      subscribeSubcollection<StudyPlan>(uid, 'studyPlans', 'updatedAt', setStudyPlans, 15),
      subscribeSubcollection<StudyNote>(uid, 'notes', 'createdAt', setSavedNotes, 30),
      subscribeSubcollection<SavedResource>(uid, 'savedResources', 'createdAt', setSavedResources, 40),
      subscribeSubcollection<LibraryDoc>(uid, 'libraryDocs', 'createdAt', setLibraryDocs, 30),
      subscribeSubcollection<Achievement>(uid, 'achievements', 'unlockedAt', setAchievements, 25),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [fbUser]);

  function toggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }

  function handleNavigate(tab: ActiveTab, subTab?: string) {
    setActiveTab(tab);
    setAiHubSubTab(subTab);
    setMobileMenuOpen(false);
  }

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#070B16] text-slate-700 dark:text-slate-200">
        <div className="flex items-center gap-3 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-violet-600" />
          Initializing EDUPILOT AI Workspace...
        </div>
      </div>
    );
  }

  if (!fbUser || !profile) {
    if (showAuthGate) {
      return (
        <AuthGate
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => setShowAuthGate(false)}
        />
      );
    }
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onGetStarted={() => setShowAuthGate(true)}
      />
    );
  }

  if (!profile.onboardingCompleted) {
    return (
      <OnboardingWizard
        profile={profile}
        existingBadges={achievements}
        onCompleted={(updates, objectives) => {
          setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
          setInitialObjectives(objectives);
        }}
      />
    );
  }

  const isAdmin =
    profile.role === 'admin' ||
    profile.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'ai-hub', label: 'AI Learning Hub', icon: BrainCircuit },
    { id: 'roadmap', label: 'Smart Roadmap', icon: Route },
    { id: 'resources', label: 'Resources', icon: Compass },
    { id: 'code-lab', label: 'Code Lab', icon: Code2 },
    { id: 'library', label: 'Student Library', icon: BookMarked },
    { id: 'analytics', label: 'Analytics & XP', icon: BarChart3 },
    ...(isAdmin ? [{ id: 'admin' as const, label: 'Admin Portal', icon: ShieldCheck }] : []),
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070B16] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white">
            EDUPILOT <span className="text-violet-600 dark:text-cyan-400">AI</span>
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-slate-900 dark:text-white truncate">{profile.displayName}</p>
            <p className="text-slate-500 dark:text-slate-400 truncate">{profile.email}</p>
          </div>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0B1222]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <p className="font-display font-semibold text-sm sm:text-base text-slate-900 dark:text-white truncate">
              {navItems.find((n) => n.id === activeTab)?.label}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                {profile.streakDays || 1}d streak
              </span>
              <span>·</span>
              <span className="text-violet-600 dark:text-cyan-400">{profile.xp || 0} XP</span>
            </div>

            <a
              href="/download/edupilot-ai.zip"
              download="edupilot-ai.zip"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <Download className="w-3.5 h-3.5 text-violet-600 dark:text-cyan-400" />
              Export .zip
            </a>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                    active ? 'bg-violet-600 text-white' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 dark:text-rose-400"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        )}

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
          {activeTab === 'dashboard' && (
            <DashboardView
              profile={profile}
              progressRows={progressRows}
              quizAttempts={quizAttempts}
              studyPlans={studyPlans}
              achievements={achievements}
              initialObjectives={initialObjectives}
              onNavigate={handleNavigate}
            />
          )}
          {activeTab === 'ai-hub' && (
            <AILearningHub
              profile={profile}
              initialSubTab={aiHubSubTab}
              progressRows={progressRows}
              quizAttempts={quizAttempts}
              studyPlans={studyPlans}
              savedNotes={savedNotes}
              achievements={achievements}
            />
          )}
          {activeTab === 'roadmap' && (
            <LearningPathView
              profile={profile}
              progressRows={progressRows}
              achievements={achievements}
              adminSubjects={adminSubjects}
              onNavigate={handleNavigate}
            />
          )}
          {activeTab === 'resources' && (
            <ResourcesView
              profile={profile}
              curatedResources={curatedResources}
              savedResources={savedResources}
              achievements={achievements}
            />
          )}
          {activeTab === 'code-lab' && (
            <CodeLabView profile={profile} sandboxConfigured={sandboxConfigured} />
          )}
          {activeTab === 'library' && (
            <LibraryView
              profile={profile}
              libraryDocs={libraryDocs}
              savedNotes={savedNotes}
              savedResources={savedResources}
              achievements={achievements}
            />
          )}
          {activeTab === 'analytics' && (
            <AnalyticsGamificationView
              profile={profile}
              progressRows={progressRows}
              quizAttempts={quizAttempts}
              achievements={achievements}
              savedNotes={savedNotes}
              libraryDocs={libraryDocs}
            />
          )}
          {activeTab === 'admin' && (
            <AdminDashboard
              profile={profile}
              curatedResources={curatedResources}
              adminSubjects={adminSubjects}
              onRefreshGlobal={refreshGlobalData}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EduPilotShell />
    </ErrorBoundary>
  );
}
