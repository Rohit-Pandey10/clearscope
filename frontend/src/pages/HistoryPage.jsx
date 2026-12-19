import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useHistoryStore } from '../context/HistoryContext.jsx';
import { EXPLODE_SAMPLES } from '../components/explode/explodeConfig.js';
import { filterIdeaHistory } from '../lib/ideaHistory.js';
import { ParticleWaveBackground } from '../components/ParticleWaveBackground.jsx';
import { BrandGlyph } from '../components/ui/BrandLogo.jsx';
import { IdeaListSidebar } from '../components/history/IdeaListSidebar.jsx';
import { IdeaChatPanel } from '../components/history/IdeaChatPanel.jsx';
import '../styles/explode.css';

export default function HistoryPage() {
  const { ideaId: routeIdeaId } = useParams();
  const navigate = useNavigate();
  const { authenticated, user } = useAuth();
  const {
    ideas,
    activeIdeaId,
    setActiveIdeaId,
    loading,
    error,
    recordIdeaFromExplode,
    sendChatMessage,
    appendBriefMessage,
    removeIdea,
  } = useHistoryStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(routeIdeaId));
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isShortLandscape = viewport.h < 560;
  const isSinglePane = viewport.w < 768 || isShortLandscape;

  const authLabel =
    authenticated && user
      ? (user.name || user.email || 'Account').split(' ')[0]
      : 'Sign in';

  useEffect(() => {
    document.title = 'History — ClearScope';
  }, []);

  // Sync URL param (:ideaId) with selected idea cleanly
  useEffect(() => {
    if (routeIdeaId) {
      setActiveIdeaId(routeIdeaId);
      setMobileShowChat(true);
    }
  }, [routeIdeaId, setActiveIdeaId]);

  const filteredIdeas = useMemo(
    () => filterIdeaHistory(ideas, { query: searchQuery, filter }),
    [ideas, searchQuery, filter]
  );

  const selectedIdea = useMemo(() => {
    if (routeIdeaId) {
      const fromRoute = ideas.find((i) => i.id === routeIdeaId);
      if (fromRoute) return fromRoute;
    }
    if (activeIdeaId) {
      const fromActive = ideas.find((i) => i.id === activeIdeaId);
      if (fromActive) return fromActive;
    }
    return filteredIdeas[0] || ideas[0] || null;
  }, [ideas, filteredIdeas, routeIdeaId, activeIdeaId]);

  const handleSelectIdea = (id) => {
    setActiveIdeaId(id);
    setMobileShowChat(true);
    navigate(`/history/${encodeURIComponent(id)}`, { replace: true });
  };

  const handleDeleteIdea = async (id) => {
    const remaining = ideas.filter((item) => item.id !== id);
    await removeIdea(id);
    if (selectedIdea?.id === id) {
      const next = remaining[0] || null;
      if (next) {
        setActiveIdeaId(next.id);
        navigate(`/history/${encodeURIComponent(next.id)}`, { replace: true });
      } else {
        setMobileShowChat(false);
        navigate('/history', { replace: true });
      }
    }
  };

  const handleStartSampleIdea = async (sampleText) => {
    const created = await recordIdeaFromExplode({ promptText: sampleText });
    if (created?.id) {
      setActiveIdeaId(created.id);
      setMobileShowChat(true);
      navigate(`/history/${encodeURIComponent(created.id)}`, { replace: true });
    }
  };

  return (
    <div
      className={`explode-root relative w-full flex flex-col selection:bg-primary selection:text-on-primary ${
        isShortLandscape ? 'min-h-dvh overflow-x-clip' : 'h-dvh overflow-hidden'
      }`}
    >
      {/* Same black & orange 3D particle wave background + vignette as Home & Auth */}
      <ParticleWaveBackground />
      <div aria-hidden="true" className="fixed inset-0 explode-vignette pointer-events-none z-[1]" />

      {/* Desktop viewfinder corner brackets matching Home & Auth */}
      {!isShortLandscape && (
        <div aria-hidden="true" className="hidden md:block fixed inset-4 pointer-events-none z-20">
          <span className="absolute top-0 left-0 w-5 h-5 border-t border-l border-[#F5F2EB]/25" />
          <span className="absolute top-0 right-0 w-5 h-5 border-t border-r border-[#F5F2EB]/25" />
          <span className="absolute bottom-0 left-0 w-5 h-5 border-b border-l border-[#F5F2EB]/25" />
          <span className="absolute bottom-0 right-0 w-5 h-5 border-b border-r border-[#F5F2EB]/25" />
        </div>
      )}

      {/* Minimal HUD Header matching Home & Auth */}
      <header
        className={`relative z-30 shrink-0 flex items-center justify-between gap-2 min-w-0 ${
          isShortLandscape
            ? 'pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]'
            : 'pt-[max(0.875rem,env(safe-area-inset-top))] pb-3.5 pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] sm:px-8 sm:pt-7 sm:pb-4'
        }`}
      >
        <Link
          to="/"
          className="inline-flex items-center gap-2 min-w-0 shrink rounded px-0.5 py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2A] whitespace-nowrap"
        >
          <BrandGlyph className="h-5 w-5 min-[380px]:h-6 min-[380px]:w-6 shrink-0" />
          <span className="font-sans text-[16px] min-[380px]:text-[18px] sm:text-[19px] font-semibold tracking-tight text-[#F5F2EB] truncate">
            ClearScope
          </span>
        </Link>

        <nav aria-label="Primary actions" className="flex items-center gap-1.5 min-[380px]:gap-2.5 shrink-0">
          <Link
            to="/"
            state={{ startFresh: true }}
            aria-label="New Idea"
            className="explode-hud-chip inline-flex items-center justify-center gap-1.5 rounded px-2.5 min-[380px]:px-3.5 py-2 min-h-[38px] sm:px-4 sm:min-h-[40px] font-sans text-[13px] min-[380px]:text-[14px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4 text-[#FF4D2A] shrink-0" aria-hidden="true" />
            <span className="hidden min-[380px]:inline">New Idea</span>
            <span className="min-[380px]:hidden">New</span>
          </Link>
          <Link
            to="/auth"
            data-testid="history-auth-btn"
            className="explode-hud-chip inline-flex items-center justify-center rounded px-2.5 min-[380px]:px-3.5 py-2 min-h-[38px] sm:px-4 sm:min-h-[40px] max-w-[92px] min-[380px]:max-w-none font-sans text-[13px] min-[380px]:text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors whitespace-nowrap"
          >
            <span className="truncate">{authLabel}</span>
          </Link>
        </nav>
      </header>

      {/* Main Workspace — open live particle wave mesh with floating glass panels */}
      <main
        className={`relative z-20 flex-1 min-h-0 flex flex-col ${
          isShortLandscape
            ? 'pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]'
            : 'pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] sm:px-8 lg:px-10 sm:pb-8'
        }`}
      >
        {error && (
          <div
            role="alert"
            className="mx-auto mb-3 w-full max-w-[1280px] shrink-0 rounded-md border border-[#FF4D2A]/45 bg-[#141417] px-4 py-2.5 text-[14px] text-[#F5F2EB]"
          >
            {error}
          </div>
        )}

        {!loading && ideas.length === 0 ? (
          <section
            aria-label="Empty idea history"
            className="flex flex-1 items-center justify-center"
          >
            <article className="relative w-full max-w-[900px] explode-glass border border-[#F5F2EB]/[0.13] rounded-md p-7 sm:p-9 text-left">
              <header className="flex items-center justify-between mb-3">
                <p className="font-sans text-[12px] font-medium uppercase tracking-[0.14em] text-[#969188]">
                  PREVIOUS IDEAS
                </p>
              </header>

              <h1 className="mb-6 text-[24px] sm:text-[28px] font-semibold leading-snug tracking-[-0.02em] text-[#F5F2EB]">
                No ideas saved yet. Pick a sample or analyse a new message.
              </h1>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4 border-t border-[#F5F2EB]/[0.13]">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[14px] text-[#C9C4BA]">
                  <span>Samples:</span>
                  {EXPLODE_SAMPLES.map((s, idx) => (
                    <span key={s.label} className="inline-flex items-center gap-2.5">
                      {idx > 0 && (
                        <span aria-hidden="true" className="text-[#969188]">
                          /
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleStartSampleIdea(s.sample)}
                        className="text-[14px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] underline-offset-4 hover:underline decoration-[#F5F2EB]/30 transition-colors"
                      >
                        {s.label}
                      </button>
                    </span>
                  ))}
                </div>

                <Link
                  to="/"
                  state={{ startFresh: true }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 min-h-[46px] rounded bg-[#FF4D2A] text-[#0C0C0E] font-sans text-[15px] sm:text-[16px] font-semibold hover:bg-[#FF6647] transition-colors shrink-0"
                >
                  <span>Analyse</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          </section>
        ) : (
          <div
            className={`mx-auto flex w-full max-w-[1280px] min-h-0 flex-1 gap-4 ${
              isShortLandscape ? 'h-auto' : 'h-full'
            }`}
          >
            {/* Left Column: Warm Dark Ideas List */}
            <div
              className={`${
                isSinglePane
                  ? mobileShowChat && selectedIdea
                    ? 'hidden'
                    : 'flex w-full'
                  : 'flex w-auto'
              } ${
                isShortLandscape ? 'h-auto' : 'h-full overflow-hidden'
              } rounded-md border border-[#F5F2EB]/[0.13] bg-[#141417]/95 backdrop-blur-[8px]`}
            >
              <IdeaListSidebar
                ideas={filteredIdeas}
                totalCount={ideas.length}
                selectedId={selectedIdea?.id || null}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                filter={filter}
                onFilterChange={setFilter}
                onSelectIdea={handleSelectIdea}
                onDeleteIdea={handleDeleteIdea}
                loading={loading}
                compact={isShortLandscape}
              />
            </div>

            {/* Right Column: Chat Thread Canvas */}
            <div
              className={`${
                isSinglePane
                  ? mobileShowChat && selectedIdea
                    ? 'flex w-full'
                    : 'hidden'
                  : 'flex'
              } ${
                isShortLandscape ? 'h-auto' : 'h-full overflow-hidden'
              } min-w-0 flex-1 rounded-md border border-[#F5F2EB]/[0.13] bg-[#0C0C0E]/80`}
            >
              {selectedIdea ? (
                <IdeaChatPanel
                  idea={selectedIdea}
                  onSendMessage={sendChatMessage}
                  onGenerateBrief={appendBriefMessage}
                  onBackToList={() => setMobileShowChat(false)}
                  showBackButton={isSinglePane}
                  compact={isShortLandscape}
                />
              ) : (
                <section
                  aria-label="No matching idea selected"
                  className="flex h-full w-full flex-1 items-center justify-center px-6"
                >
                  <p className="text-[16px] text-[#C9C4BA]">
                    Select an idea to open its thread.
                  </p>
                </section>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
