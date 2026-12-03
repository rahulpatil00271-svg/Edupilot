import { useState } from 'react';
import { signInWithPopup, signInWithRedirect } from 'firebase/auth';
import { ArrowLeft, Loader2, Moon, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { auth, googleProvider } from '../firebase.ts';

interface AuthGateProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onBack: () => void;
}

export function AuthGate({ theme, onToggleTheme, onBack }: AuthGateProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleGoogleSignIn() {
    setError('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      const msg = err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      setError(msg.replace('Firebase: ', ''));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070B16] text-slate-900 dark:text-slate-100 flex flex-col">
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-violet-600 dark:hover:text-cyan-400"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Overview
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 pb-12">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-8 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white flex items-center justify-center mb-5 shadow-md">
            <Sparkles className="w-6 h-6" />
          </div>

          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Sign in to EDUPILOT AI
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Access your personalized college study plans, Gemini AI tutor, coding practice lab, and synced library.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="mt-6 w-full inline-flex items-center justify-center gap-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white px-5 py-3.5 text-sm font-semibold shadow-lg shadow-violet-600/20 transition-all"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            {loading ? 'Connecting Google Account...' : 'Continue with Google'}
          </button>

          <p className="mt-5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed text-center">
            Secured with Firebase Authentication & per-user Firestore access rules. Your academic history stays private to your account.
          </p>
        </div>
      </div>
    </div>
  );
}
