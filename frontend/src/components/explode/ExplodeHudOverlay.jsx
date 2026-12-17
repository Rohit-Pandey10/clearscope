import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { EXPLODE_STATES } from './explodeConfig.js';
import { ProjectTypeChips } from './ProjectTypeChips.jsx';

/**
 * Technical HUD framing & live telemetry overlays for /explode:
 * - Screen corner viewfinder brackets (always visible)
 * - Top-left: ClearScope logo + live mono terminal readout (in exploded state)
 * - Top-right: live OBJ / VAGUE / CLEAR / MISSING counters + optional Sound toggle + project-type chips
 * - Right edge: vertical clarity gauge (blue bottom -> orange top) with animated marker
 * - Bottom-left: hovered part telemetry readout
 * - Bottom-right: "Generate brief" button
 */
export function ExplodeHudOverlay({
  phase,
  model,
  hoveredPart,
  focusedPart,
  soundOn,
  disabled,
  onToggleSound,
  onGenerateBrief,
  onOpenReplyModal,
  onViewReplies,
  replyCount = 0,
  onResetToStart,
  showBottomDock = false,
  detectedTypes = [],
  selectedTypes = [],
  detectionConfidence = 'none',
  isTypeOverridden = false,
  onToggleProjectType,
  onResetProjectTypes,
  alertMessage = '',
}) {
  const showExplodedHud =
    phase === EXPLODE_STATES.EXPLODED ||
    phase === EXPLODE_STATES.EXPLODING ||
    phase === EXPLODE_STATES.ZOOMING ||
    phase === EXPLODE_STATES.FOCUSED ||
    phase === EXPLODE_STATES.ZOOMING_OUT;

  const { authenticated, user } = useAuth();
  const isFocused = phase === EXPLODE_STATES.FOCUSED || phase === EXPLODE_STATES.ZOOMING;
  const activeTelemetryPart = hoveredPart || focusedPart || null;
  const authLabel = authenticated && user
    ? (user.name || user.email || 'ACCOUNT').split(' ')[0].toUpperCase()
    : 'SIGN IN';

  return (
    <>
      {/* Full-screen camera viewfinder corner brackets */}
      <div aria-hidden="true" className="fixed inset-4 pointer-events-none z-20">
        <span className="absolute top-0 left-0 w-5 h-5 border-t border-l border-white/30" />
        <span className="absolute top-0 right-0 w-5 h-5 border-t border-r border-white/30" />
        <span className="absolute bottom-0 left-0 w-5 h-5 border-b border-l border-white/30" />
        <span className="absolute bottom-0 right-0 w-5 h-5 border-b border-r border-white/30" />
      </div>

      {/* Top-Left: ClearScope Logo + Live Terminal Telemetry */}
      <div className="fixed top-7 left-8 z-30 flex flex-col items-start gap-3 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onResetToStart}
            className="inline-flex items-center gap-2.5 text-left rounded px-1 py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span
              className="w-2.5 h-2.5 rounded-sm bg-primary inline-block shadow-[0_0_10px_#F07030]"
              aria-hidden="true"
            />
            <span className="font-headline text-[15px] font-semibold tracking-tight text-on-surface">
              ClearScope
            </span>
          </button>
        </div>

        {/* Live Mono Terminal Readout */}
        {showExplodedHud && (
          <div
            data-testid="explode-terminal"
            className="explode-hud-chip rounded-md px-3.5 py-2.5 w-[272px] font-mono-stitch text-[11px] leading-[17px] text-on-surface-variant"
            style={{
              opacity: isFocused ? 0.55 : 1,
              transition: 'opacity 250ms ease-out',
            }}
          >
            <div className="text-primary/90">
              &gt; {phase === EXPLODE_STATES.EXPLODING ? 'breaking down brief' : 'analysis ready'}
              <span className="explode-terminal-cursor ml-1 inline-block w-1.5 h-3 bg-primary align-middle" />
            </div>
            <div>&gt; {model.counts.tokens} words analysed</div>
            <div>
              &gt; <span className="text-primary">{model.counts.vague} vague</span> ·{' '}
              <span className="text-on-success-container">{model.counts.clear} clear</span>
            </div>
            <div>
              &gt; {model.counts.missing} requirements missing
            </div>
            {Array.isArray(model.groupedBaseline) && model.groupedBaseline.length > 0 && (
              <div className="mt-1 pt-1 border-t border-white/10 text-[10px] text-on-surface-variant/85">
                {model.groupedBaseline.map((grp) => (
                  <div key={grp.group} className="truncate">
                    &gt; {grp.heading} ({grp.slots.length})
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Top-Right: History + Sign-In chips in IDLE state */}
      {phase === EXPLODE_STATES.IDLE && (
        <div className="fixed top-7 right-8 z-30 flex items-center gap-2">
          <Link
            to="/history"
            data-testid="home-history-btn"
            className="explode-hud-chip rounded-md px-3 py-1.5 font-mono-stitch text-[11px] tracking-wider text-on-surface-variant hover:text-on-surface hover:border-primary/60 transition-colors"
          >
            HISTORY
          </Link>
          <Link
            to="/auth"
            data-testid="home-auth-btn"
            className="explode-hud-chip rounded-md px-3 py-1.5 font-mono-stitch text-[11px] tracking-wider text-on-surface border-primary/45 hover:border-primary transition-colors"
          >
            {authLabel}
          </Link>
        </div>
      )}

      {/* Top-Right: Live Telemetry Counters + Sound Toggle + Project-Type Chip Row */}
      {showExplodedHud && !isFocused && (
        <div className="fixed top-7 right-8 z-30 flex flex-col items-end gap-2">
          <div
            data-testid="explode-counters"
            className="flex items-center gap-2"
          >
            <div className="explode-hud-chip rounded-md px-3 py-1.5 flex items-center gap-3 font-mono-stitch text-[11px] tracking-wider">
              <span className="text-on-surface">
                ITEMS <strong className="font-semibold">{model.counts.objects}</strong>
              </span>
              <span className="text-white/20">|</span>
              <span className="text-primary">
                VAGUE <strong className="font-semibold">{model.counts.vague}</strong>
              </span>
              <span className="text-white/20">|</span>
              <span className="text-on-success-container">
                CLEAR <strong className="font-semibold">{model.counts.clear}</strong>
              </span>
              <span className="text-white/20">|</span>
              <span className="text-on-surface-variant">
                MISSING <strong className="font-semibold">{model.counts.missing}</strong>
              </span>
            </div>

            <button
              id="explode-sound-toggle"
              type="button"
              aria-pressed={soundOn}
              onClick={onToggleSound}
              className={`explode-hud-chip rounded-md px-2.5 py-1.5 font-mono-stitch text-[11px] tracking-wider transition-colors ${
                soundOn
                  ? 'border-primary/70 text-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              title="Toggle telemetry sound"
            >
              {soundOn ? 'SFX ON' : 'SFX OFF'}
            </button>

            <Link
              to="/history"
              data-testid="home-history-btn"
              className="explode-hud-chip rounded-md px-2.5 py-1.5 font-mono-stitch text-[11px] tracking-wider text-on-surface-variant hover:text-on-surface hover:border-primary/60 transition-colors"
            >
              HISTORY
            </Link>

            <Link
              to="/auth"
              className="explode-hud-chip rounded-md px-2.5 py-1.5 font-mono-stitch text-[11px] tracking-wider text-on-surface border-primary/45 hover:border-primary transition-colors"
            >
              {authLabel}
            </Link>
          </div>

          {onToggleProjectType && (
            <div className="explode-hud-chip rounded-md px-3 py-2">
              <ProjectTypeChips
                compact
                disabled={disabled}
                detectedTypes={detectedTypes}
                selectedTypes={selectedTypes}
                detectionConfidence={detectionConfidence}
                isOverridden={isTypeOverridden}
                onToggleType={onToggleProjectType}
                onResetToDetected={onResetProjectTypes}
              />
            </div>
          )}

          {alertMessage && (
            <div
              role="alert"
              data-testid="analyze-status-alert"
              className="explode-hud-chip rounded-md border-primary/70 bg-[#1B120C]/95 px-3 py-2 font-mono-stitch text-[11px] text-primary max-w-[380px] text-right"
            >
              {alertMessage}
            </div>
          )}
        </div>
      )}

      {/* Right Edge: Vertical Clarity Gauge (blue bottom -> orange top, live marker) */}
      {showExplodedHud && (
        <aside
          aria-label={`Overall clarity score ${model.clarityScore}%`}
          data-testid="explode-clarity-gauge"
          className="fixed right-7 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-2 select-none"
        >
          <span className="font-mono-stitch text-[10px] tracking-[0.14em] text-primary">
            CLARITY
          </span>
          <div className="relative w-3 h-[240px] rounded-full bg-white/10 p-[2px] border border-white/15">
            <div className="w-full h-full rounded-full explode-clarity-gauge-track opacity-90" />
            {/* Tick marks */}
            <div className="absolute inset-y-2 -left-2 flex flex-col justify-between pointer-events-none">
              {[100, 75, 50, 25, 0].map((tick) => (
                <span key={tick} className="block w-1.5 h-px bg-white/30" />
              ))}
            </div>
            {/* Live clarity score marker */}
            <div
              data-testid="explode-gauge-marker"
              style={{
                bottom: `calc(${Math.max(0, Math.min(100, model.clarityScore))}% - 5px)`,
                transition: 'bottom 420ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="absolute -left-2.5 -right-2.5 h-2.5 flex items-center justify-between pointer-events-none"
            >
              <span className="w-2 h-2 rotate-45 bg-on-surface border border-primary shadow-[0_0_8px_#F07030]" />
              <span className="flex-1 h-[2px] bg-on-surface/90 mx-0.5" />
            </div>
          </div>
          <span className="font-mono-stitch text-[11px] font-semibold tabular-nums text-on-surface">
            {model.clarityScore}%
          </span>
        </aside>
      )}

      {/* Unified Bottom Flex Bar: Readout (left) + Original Message Dock (center) + Generate Brief (right) */}
      {((showExplodedHud && !isFocused) || showBottomDock) && (
        <div className="fixed bottom-7 inset-x-8 z-30 flex items-end justify-between gap-4 pointer-events-none">
          {/* Bottom-Left: Hovered / Focused Part Readout */}
          {showExplodedHud && !isFocused ? (
            <div
              data-testid="explode-bottom-readout"
              className="pointer-events-auto shrink-0 explode-hud-chip rounded-md px-3.5 py-2.5 w-[260px] xl:w-[310px] font-mono-stitch text-[11px]"
            >
              {activeTelemetryPart ? (
                <>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-primary tracking-wider">
                      {activeTelemetryPart.category}
                    </span>
                    <span className="text-on-surface-variant text-[10px]">
                      {activeTelemetryPart.answered ? 'RESOLVED' : activeTelemetryPart.status}
                    </span>
                  </div>
                  <div className="text-on-surface truncate mb-0.5">
                    {activeTelemetryPart.kind === 'word'
                      ? `“${activeTelemetryPart.label}”`
                      : activeTelemetryPart.label}
                  </div>
                  <div className="text-[10px] text-on-surface-variant truncate">
                    {activeTelemetryPart.reason}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-on-surface-variant tracking-wider mb-0.5">
                    INSPECTOR
                  </div>
                  <div className="text-[10px] text-on-surface-variant/75">
                    Hover an item to inspect · Click or press Enter to edit
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="hidden sm:block w-[160px] shrink-0" aria-hidden="true" />
          )}

          {/* Bottom-Center: Original Message Shrunk Dock */}
          <div className="min-w-0 flex-1 flex justify-center">
            {showBottomDock && (
              <button
                id="explode-dock-btn"
                type="button"
                disabled={disabled}
                onClick={onResetToStart}
                className="pointer-events-auto explode-hud-chip group inline-flex items-center gap-3 px-4 py-2 rounded-md border border-white/15 hover:border-primary/70 disabled:opacity-50 transition-colors max-w-full xl:max-w-[380px] min-w-0"
                title="Click to re-assemble parts back into the prompt bar"
              >
                <span className="font-mono-stitch text-[10px] uppercase tracking-[0.14em] text-primary shrink-0">
                  ORIGINAL MESSAGE
                </span>
                <span className="w-px h-3.5 bg-white/15 shrink-0" aria-hidden="true" />
                <span className="text-[13px] font-medium text-on-surface/90 truncate min-w-0">
                  “{model.text}”
                </span>
                <span className="font-mono-stitch text-[10px] text-on-surface-variant group-hover:text-primary shrink-0">
                  ↺
                </span>
              </button>
            )}
          </div>

          {/* Bottom-Right: View Replies + Paste Client Reply + Generate Brief CTAs */}
          {showExplodedHud && !isFocused ? (
            <div className="pointer-events-auto shrink-0 flex items-center gap-2">
              {replyCount > 0 && onViewReplies && (
                <button
                  id="explode-view-replies-btn"
                  data-testid="explode-view-replies-btn"
                  type="button"
                  disabled={disabled}
                  onClick={onViewReplies}
                  className="explode-hud-chip inline-flex items-center gap-1.5 px-3 py-2.5 rounded-md border border-primary/45 hover:border-primary font-label text-[13px] font-medium text-on-surface disabled:opacity-55 transition-colors"
                  title="Inspect previous client replies and verified quote citations"
                >
                  <span>Replies</span>
                  <span className="font-mono-stitch text-[10px] px-1.5 py-0.5 rounded bg-primary/20 text-primary tabular-nums">
                    {replyCount}
                  </span>
                </button>
              )}
              {onOpenReplyModal && (
                <button
                  id="explode-paste-reply-btn"
                  data-testid="explode-paste-reply-btn"
                  type="button"
                  disabled={disabled}
                  onClick={onOpenReplyModal}
                  className="explode-hud-chip inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md border border-white/20 hover:border-primary/80 font-label text-[13px] font-medium text-on-surface disabled:opacity-55 transition-colors"
                  title="Paste a client follow-up reply to verify and promote answers automatically"
                >
                  <span>Paste reply</span>
                </button>
              )}
              <button
                id="explode-generate-brief-btn"
                type="button"
                disabled={disabled}
                onClick={onGenerateBrief}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-90 disabled:opacity-55 transition-opacity shadow-[0_8px_24px_-6px_rgba(240,112,48,0.65)]"
              >
                <span>Generate brief</span>
                <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
                  <path
                    d="M4.5 10H15.5M15.5 10L11 5.5M15.5 10L11 14.5"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          ) : (
            <div className="hidden sm:block w-[160px] shrink-0" aria-hidden="true" />
          )}
        </div>
      )}
    </>
  );
}

