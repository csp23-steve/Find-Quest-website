import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Compass, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { PrismBrandMark } from './PrismBrandMark';

export function AuthScreen() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in was canceled before completion. Please try again.');
      } else if (code === 'auth/popup-blocked') {
        setError('Your browser blocked the sign-in popup. Please allow popups for this site.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="prism-canvas min-h-screen flex flex-col justify-between px-6 py-8 md:px-12">
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <PrismBrandMark className="w-8 h-8" />
          <span className="font-display text-xl font-bold tracking-tight text-slate-900">
            FindQuest
          </span>
        </div>
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="prism-cta px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all active:scale-[0.98] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? 'Signing in...' : 'Sign in with Google'}
        </button>
      </header>

      <main className="max-w-6xl w-full mx-auto my-auto py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <h1
            className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight text-slate-900 leading-[1.08]"
            style={{ textWrap: 'balance' }}
          >
            Reunite lost essentials through live community mapping
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
            Pin lost or found items on an interactive neighborhood map, receive automated similarity
            matches synced with the FindQuest Android app, and verify ownership safely before handoff.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="prism-cta inline-flex items-center gap-3 px-6 py-3.5 rounded-2xl text-sm font-semibold text-white transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
                />
                <path
                  fill="#4285F4"
                  d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.3 14.8c-.2-.8-.4-1.6-.4-2.5s.2-1.7.4-2.5L1.6 7C.6 9 0 11.2 0 13.5s.6 4.5 1.6 6.5l3.7-2.9z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.9C3.5 21.3 7.4 24 12 24z"
                />
              </svg>
              <span>{loading ? 'Connecting account...' : 'Continue with Google'}</span>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="prism-glass rounded-xl px-4 py-3 text-sm text-rose-700 border border-rose-200 max-w-xl"
            >
              {error}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="prism-glass-strong prism-ring-border rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-slate-900">
                Built for safe community recovery
              </h2>
              <p className="text-sm text-slate-600">
                Your reports, claims, and notifications stay live across web and mobile.
              </p>
            </div>

            <div className="space-y-4 divide-y divide-slate-200/70">
              <div className="pt-1 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-700 flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Interactive Leaflet Location Pins
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Drop exact coordinates or browse nearby lost and found pins in real time.
                  </p>
                </div>
              </div>

              <div className="pt-4 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-700 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Automated Smart Matching
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Cross-references category, characteristics, distance, and date to surface strong leads.
                  </p>
                </div>
              </div>

              <div className="pt-4 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-700 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Private Verification &amp; Claims
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Owner-only secret clues stay isolated while claimants submit proof for review.
                  </p>
                </div>
              </div>

              <div className="pt-4 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-700 flex items-center justify-center shrink-0">
                  <Compass className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Cross-Device Firebase Sync
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Sign in with your Google account to access reports created on Android and Web.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto pt-4 flex items-center justify-between text-xs text-slate-500">
        <span>FindQuest Community Network</span>
        <span>Protected by Google Sign-In &amp; Firestore Security Rules</span>
      </footer>
    </div>
  );
}
