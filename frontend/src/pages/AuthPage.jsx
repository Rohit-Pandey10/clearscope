import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ParticleWaveBackground } from '../components/ParticleWaveBackground.jsx';
import { BrandGlyph } from '../components/ui/BrandLogo.jsx';
import '../styles/explode.css';

function GoogleLogo({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export default function AuthPage() {
  const { user, authenticated, loading, connecting, authError, signInWithGoogle, signOut } =
    useAuth();
  const navigate = useNavigate();

  // Track whether the visitor started unauthenticated or initiated sign-in here so
  // completing login redirects straight to Home (/), while already-signed-in users
  // visiting /auth can still view their account and sign out.
  const wasUnauthenticatedRef = useRef(false);
  const initiatedLoginRef = useRef(false);

  useEffect(() => {
    document.title = 'Sign in — ClearScope';
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!authenticated) {
      wasUnauthenticatedRef.current = true;
      return;
    }
    if (user && (wasUnauthenticatedRef.current || initiatedLoginRef.current)) {
      initiatedLoginRef.current = false;
      navigate('/', { replace: true });
    }
  }, [loading, authenticated, user, navigate]);

  const handleGoogleSignIn = async () => {
    initiatedLoginRef.current = true;
    await signInWithGoogle();
  };

  return (
    <div className="explode-root relative min-h-dvh w-full overflow-x-clip flex flex-col justify-between selection:bg-primary selection:text-on-primary">
      {/* Same black & orange 3D particle wave background as Home */}
      <ParticleWaveBackground />
      <div aria-hidden="true" className="fixed inset-0 explode-vignette pointer-events-none z-[1]" />

      {/* Desktop viewfinder corner brackets matching the main view */}
      <div aria-hidden="true" className="hidden md:block [@media(max-height:560px)]:hidden fixed inset-4 pointer-events-none z-20">
        <span className="absolute top-0 left-0 w-5 h-5 border-t border-l border-[#F5F2EB]/25" />
        <span className="absolute top-0 right-0 w-5 h-5 border-t border-r border-[#F5F2EB]/25" />
        <span className="absolute bottom-0 left-0 w-5 h-5 border-b border-l border-[#F5F2EB]/25" />
        <span className="absolute bottom-0 right-0 w-5 h-5 border-b border-r border-[#F5F2EB]/25" />
      </div>

      {/* Minimal HUD Header */}
      <header className="relative z-30 flex items-center justify-between gap-2 min-w-0 pt-[max(0.875rem,env(safe-area-inset-top))] pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] sm:px-8 sm:pt-7">
        <Link
          to="/"
          className="inline-flex items-center gap-2 min-w-0 shrink rounded px-0.5 py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2A]"
        >
          <BrandGlyph className="h-5 w-5 min-[380px]:h-6 min-[380px]:w-6 shrink-0" />
          <span className="font-sans text-[16px] min-[380px]:text-[18px] sm:text-[19px] font-semibold tracking-tight text-[#F5F2EB] truncate">
            ClearScope
          </span>
        </Link>

        <div className="flex items-center gap-1.5 min-[380px]:gap-2.5 shrink-0">
          <Link
            to="/history"
            className="explode-hud-chip inline-flex items-center justify-center gap-1.5 rounded px-2.5 min-[380px]:px-3.5 py-2 min-h-[38px] sm:px-4 sm:min-h-[40px] font-sans text-[13px] min-[380px]:text-[14px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors whitespace-nowrap"
          >
            <span>History</span>
          </Link>
          <Link
            to="/"
            className="explode-hud-chip inline-flex items-center justify-center gap-1.5 rounded px-2.5 min-[380px]:px-3.5 py-2 min-h-[38px] sm:px-4 sm:min-h-[40px] font-sans text-[13px] min-[380px]:text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5 min-[380px]:h-4 min-[380px]:w-4 text-[#FF4D2A] shrink-0" aria-hidden="true" />
            <span>Home</span>
          </Link>
        </div>
      </header>

      {/* Centered Card */}
      <main className="relative z-20 flex flex-1 items-center justify-center px-3.5 sm:px-4 py-4 sm:py-8">
        <section
          aria-label={authenticated ? 'Account sign out' : 'Sign in or guest mode'}
          className="liquid-glass-panel explode-glass relative w-full max-w-[450px] rounded-md border border-[#F5F2EB]/[0.13] p-6 sm:p-8"
        >
          <div className="mb-6 border-b border-[#F5F2EB]/[0.13] pb-3.5">
            <span className="font-sans text-[12px] font-medium uppercase tracking-[0.14em] text-[#969188]">
              ACCOUNT ACCESS
            </span>
          </div>

          {loading ? (
            <div className="py-10 text-center font-sans text-[15px] text-[#C9C4BA]">
              Checking session...
            </div>
          ) : authenticated && user ? (
            <div className="flex flex-col items-center text-center">
              {user.picture ? (
                <img
                  src={user.picture}
                  alt={user.name || 'Google account avatar'}
                  referrerPolicy="no-referrer"
                  className="mb-4 h-16 w-16 rounded-full border border-[#F5F2EB]/20 object-cover"
                />
              ) : (
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-[#F5F2EB]/20 bg-[#1C1C21] text-xl font-semibold text-[#F5F2EB]">
                  {(user.name || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}

              <h1 className="font-sans text-[26px] sm:text-[28px] font-semibold tracking-[-0.02em] text-[#F5F2EB] text-balance">
                {user.name || 'Signed in'}
              </h1>
              <p className="mt-1.5 max-w-full truncate text-[15px] text-[#C9C4BA]">{user.email}</p>

              <div className="mt-7 flex w-full flex-col gap-3">
                <Link
                  to="/history"
                  className="liquid-glass-accent inline-flex h-12 w-full items-center justify-center gap-2 rounded px-5 text-[15px] sm:text-[16px] font-semibold whitespace-nowrap"
                >
                  <span>Idea History</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>

                <Link
                  to="/"
                  className="liquid-glass-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded px-5 text-[15px] sm:text-[16px] font-medium text-[#F5F2EB] whitespace-nowrap"
                >
                  <span>Back to Home</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#FF4D2A]" />
                </Link>

                <button
                  type="button"
                  onClick={signOut}
                  className="liquid-glass-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded px-5 text-[15px] sm:text-[16px] font-medium text-[#F5F2EB] whitespace-nowrap"
                >
                  <LogOut className="h-4 w-4 shrink-0 text-[#C9C4BA]" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center text-center">
              <h1 className="font-sans text-[28px] sm:text-[32px] font-semibold tracking-[-0.02em] text-[#F5F2EB] text-balance">
                Sign in or sign up
              </h1>
              <p className="mt-2.5 text-[16px] leading-relaxed text-[#C9C4BA]">
                Sign in with Google to save your work across sessions, or continue in guest mode.
              </p>

              <div className="mt-7 flex w-full flex-col gap-3">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={connecting}
                  className="liquid-glass-google inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded px-4 sm:px-5 py-2.5 text-[14px] min-[380px]:text-[15px] sm:text-[16px] font-semibold whitespace-nowrap disabled:bg-[#232328] disabled:text-[#8A857C] disabled:border-[#232328]"
                >
                  <GoogleLogo className="h-[18px] w-[18px] shrink-0" />
                  <span>{connecting ? 'Connecting to Google...' : 'Continue with Google'}</span>
                </button>

                <div className="my-0.5 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[#F5F2EB]/[0.13]" aria-hidden="true" />
                  <span className="font-sans text-[13px] text-[#969188]">
                    or
                  </span>
                  <span className="h-px flex-1 bg-[#F5F2EB]/[0.13]" aria-hidden="true" />
                </div>

                <Link
                  to="/"
                  className="liquid-glass-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded px-5 text-[15px] sm:text-[16px] font-medium text-[#F5F2EB] whitespace-nowrap"
                >
                  <span>Continue as Guest</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#FF4D2A]" />
                </Link>
              </div>

              <p className="mt-5 font-sans text-[14px] text-[#969188]">
                Guest mode stays strictly in your browser.
              </p>

              {authError && (
                <div
                  role="alert"
                  className="mt-4 w-full rounded border border-red-500/45 bg-[#1C1C21] px-4 py-2.5 text-left text-[14px] text-red-400"
                >
                  {authError}
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Subtle bottom spacer to balance viewport vertically */}
      <div aria-hidden="true" className="h-6 sm:h-8" />
    </div>
  );
}
