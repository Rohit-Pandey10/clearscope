import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useHistoryStore } from '../context/HistoryContext.jsx';
import { EXPLODE_SAMPLES } from '../components/explode/explodeConfig.js';
import { filterIdeaHistory } from '../lib/ideaHistory.js';
import { ParticleWaveBackground } from '../components/ParticleWaveBackground.jsx';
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

  const authLabel =
    authenticated && user
      ? (user.name || user.email || 'ACCOUNT').split(' ')[0].toUpperCase()
      : 'SIGN IN';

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
    <div className="explode-root relative h-dvh w-full overflow-hidden flex flex-col selection:bg-primary selection:text-on-primary">
      {/* Same black & orange 3D particle wave background + vignette as Home & Auth */}
      <ParticleWaveBackground />
      <div aria-hidden="true" className="fixed inset-0 explode-vignette pointer-events-none z-[1]" />

      {/* Desktop viewfinder corner brackets matching Home & Auth */}
      <div aria-hidden="true" className="hidden md:block fixed inset-4 pointer-events-none z-20">
        <span className="absolute top-0 left-0 w-5 h-5 border-t border-l border-white/30" />
        <span className="absolute top-0 right-0 w-5 h-5 border-t border-r border-white/30" />
        <span className="absolute bottom-0 left-0 w-5 h-5 border-b border-l border-white/30" />
        <span className="absolute bottom-0 right-0 w-5 h-5 border-b border-r border-white/30" />
      </div>

      {/* Minimal HUD Header matching Home & Auth */}
      <header className="relative z-30 shrink-0 flex items-center justify-between gap-3 px-4 sm:px-8 pt-5 sm:pt-7 pb-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 rounded px-1 py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap shrink-0"
        >
          <span
            className="w-2.5 h-2.5 rounded-sm bg-primary inline-block shadow-[0_0_10px_#F07030]"
            aria-hidden="true"
          />
          <span className="font-headline text-[15px] font-semibold tracking-tight text-on-surface">
            ClearScope
          </span>
        </Link>

        <nav aria-label="Primary actions" className="flex items-center gap-2 shrink-0">
          <Link
            to="/"
            state={{ startFresh: true }}
            className="explode-hud-chip inline-flex items-center gap-1.5 rounded-md px-2.5 sm:px-3 py-1.5 font-mono-stitch text-[11px] tracking-wider text-on-surface-variant hover:text-on-surface hover:border-primary/60 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>NEW IDEA</span>
          </Link>
          <Link
            to="/auth"
            data-testid="history-auth-btn"
            className="explode-hud-chip rounded-md px-2.5 sm:px-3 py-1.5 font-mono-stitch text-[11px] tracking-wider text-on-surface border-primary/50 hover:border-primary transition-colors whitespace-nowrap"
          >
            {authLabel}
          </Link>
        </nav>
      </header>

      {/* Main Workspace — open live particle wave mesh with floating glass panels */}
      <main className="relative z-20 flex-1 min-h-0 px-4 sm:px-10 pb-5 sm:pb-8 flex flex-col">
        {error && (
          <div
            role="alert"
            className="mx-auto mb-3 w-full max-w-[1160px] shrink-0 rounded-lg border border-primary/45 bg-[#141414]/80 px-4 py-2 text-[12.5px] text-on-surface backdrop-blur-md"
          >
            {error}
          </div>
        )}

        {!loading && ideas.length === 0 ? (
          <section
            aria-label="Empty idea history"
            className="flex flex-1 items-center justify-center"
          >
            <article className="relative w-[740px] max-w-[88vw] explode-glass border border-white/15 rounded-xl p-6 sm:p-7 text-left">
              <header className="flex items-center justify-between mb-3">
                <h1 className="font-mono-stitch text-[11px] uppercase tracking-[0.16em] text-on-surface-variant">
                  PREVIOUS IDEAS
                </h1>
              </header>

              <p className="mb-5 text-[22px] sm:text-[26px] font-medium leading-[30px] sm:leading-[34px] tracking-[-0.02em] text-on-surface">
                No ideas saved yet. Pick a sample or analyse a new message.
              </p>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[12px] text-on-surface-variant mr-1">
                    Samples:
                  </span>
                  {EXPLODE_SAMPLES.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => handleStartSampleIdea(s.sample)}
                      className="px-2.5 py-1 rounded border border-white/15 bg-white/[0.03] text-[12px] font-medium text-on-surface-variant hover:border-primary/70 hover:text-on-surface transition-colors"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <Link
                  to="/"
                  state={{ startFresh: true }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-90 transition-opacity shrink-0 shadow-[0_8px_24px_-6px_rgba(240,112,48,0.65)]"
                >
                  <span>Analyse</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          </section>
        ) : (
          <div className="mx-auto flex h-full w-full max-w-[1160px] min-h-0 flex-1 gap-4">
            {/* Left Column: Floating Glass Ideas List */}
            <div
              className={`${
                mobileShowChat && selectedIdea ? 'hidden md:flex' : 'flex'
              } h-full w-full md:w-auto overflow-hidden rounded-xl border border-white/15 bg-[#121212]/62 backdrop-blur-[8px] shadow-[0_20px_54px_-20px_rgba(0,0,0,0.85)]`}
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
              />
            </div>

            {/* Right Column: Open Translucent Chat Canvas (unblurred so the live particle mesh shines through) */}
            <div
              className={`${
                mobileShowChat && selectedIdea ? 'flex' : 'hidden md:flex'
              } h-full min-w-0 flex-1 overflow-hidden rounded-xl border border-white/15 bg-[#0A0A0A]/22 shadow-[0_20px_54px_-20px_rgba(0,0,0,0.85)]`}
            >
              {selectedIdea ? (
                <IdeaChatPanel
                  idea={selectedIdea}
                  onSendMessage={sendChatMessage}
                  onGenerateBrief={appendBriefMessage}
                  onBackToList={() => setMobileShowChat(false)}
                />
              ) : (
                <section
                  aria-label="No matching idea selected"
                  className="flex h-full w-full flex-1 items-center justify-center px-6"
                >
                  <p className="text-[15px] text-on-surface-variant">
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
