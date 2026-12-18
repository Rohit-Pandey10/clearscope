import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { BrandGlyph } from '../ui/BrandLogo.jsx';
import { EXPLODE_STATES } from './explodeConfig.js';
import { getPartDisplay } from './explodeParts.js';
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
  customProjectType = '',
  isSuggestingCustom = false,
  onToggleProjectType,
  onSetCustomProjectType,
  onResetProjectTypes,
  alertMessage = '',
  showFirstUseGuide = false,
  onDismissGuide,
  isCanvasScrollable = false,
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
  const activeTelemetryDisplay = activeTelemetryPart ? getPartDisplay(activeTelemetryPart) : null;
  const authLabel = authenticated && user
    ? (user.name || user.email || 'Account').split(' ')[0]
    : 'Sign in';

  return (
    <>
      {/* Full-screen camera viewfinder corner brackets */}
      <div aria-hidden="true" className="fixed inset-4 pointer-events-none z-20">
        <span className="absolute top-0 left-0 w-5 h-5 border-t border-l border-[#F5F2EB]/25" />
        <span className="absolute top-0 right-0 w-5 h-5 border-t border-r border-[#F5F2EB]/25" />
        <span className="absolute bottom-0 left-0 w-5 h-5 border-b border-l border-[#F5F2EB]/25" />
        <span className="absolute bottom-0 right-0 w-5 h-5 border-b border-r border-[#F5F2EB]/25" />
      </div>

      {/* Top-Left: ClearScope Logo + Live Terminal Telemetry */}
      <div data-explode-hud="top-left" className="fixed top-6 left-8 z-30 flex flex-col items-start gap-3 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onResetToStart}
            className="inline-flex items-center gap-2.5 text-left rounded px-1 py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2A]"
          >
            <BrandGlyph className="h-6 w-6" />
            <span className="font-sans text-[18px] sm:text-[19px] font-semibold tracking-tight text-[#F5F2EB]">
              ClearScope
            </span>
          </button>
        </div>

        {/* Live Telemetry Readout */}
        {showExplodedHud && (
          <div
            data-testid="explode-terminal"
            className="explode-hud-chip rounded-md px-4 py-3 w-[284px] font-sans text-[13px] leading-[19px] text-[#C9C4BA]"
            style={{
              opacity: isFocused ? 0.55 : 1,
              transition: 'opacity 250ms ease-out',
            }}
          >
            <div className="font-medium text-[#FF4D2A]">
              {phase === EXPLODE_STATES.EXPLODING ? 'Breaking down message' : 'Analysis ready'}
            </div>
            <div>
              <span className="font-mono-stitch tabular-nums text-[#F5F2EB]">{model.counts.tokens}</span> words
            </div>
            <div>
              <span className="text-[#FF4D2A]">
                <span className="font-mono-stitch tabular-nums">{model.counts.vague}</span> unclear
              </span>{' '}
              ·{' '}
              <span className="text-[#4ADE80]">
                <span className="font-mono-stitch tabular-nums">{model.counts.clear}</span> confirmed
              </span>
            </div>
            <div>
              <span className="font-mono-stitch tabular-nums text-[#F5F2EB]">{model.counts.missing}</span> missing details
            </div>
            {Array.isArray(model.groupedBaseline) && model.groupedBaseline.length > 0 && (
              <div className="mt-1.5 pt-1.5 border-t border-[#F5F2EB]/[0.13] text-[12px] text-[#C9C4BA]">
                {model.groupedBaseline.map((grp) => (
                  <div key={grp.group} className="truncate">
                    {grp.heading} (<span className="font-mono-stitch tabular-nums">{grp.slots.length}</span>)
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* First-Time Contextual Quick Guide (dismissible, tucked cleanly in top-left stack) */}
        {showExplodedHud && !isFocused && showFirstUseGuide && (
          <div
            data-testid="explode-first-use-guide"
            className="pointer-events-auto explode-hud-chip rounded-md border border-[#FF4D2A]/45 px-3.5 py-2.5 w-[284px] flex items-start justify-between gap-2 text-[12px] leading-[17px] text-[#F5F2EB]"
          >
            <div className="text-[#C9C4BA]">
              <strong className="text-[#FF4D2A] font-semibold">1.</strong> Click any card to clarify ·{' '}
              <strong className="text-[#FF4D2A] font-semibold">2.</strong> Paste reply ·{' '}
              <strong className="text-[#FF4D2A] font-semibold">3.</strong> Generate brief
            </div>
            {onDismissGuide && (
              <button
                type="button"
                onClick={onDismissGuide}
                aria-label="Dismiss quick guide"
                className="shrink-0 px-1.5 py-0.5 -mt-0.5 rounded text-[#969188] hover:text-[#F5F2EB] transition-colors"
              >
                ×
              </button>
            )}
          </div>
        )}
      </div>

      {/* Top-Right: History + Sign-In chips in IDLE state */}
      {phase === EXPLODE_STATES.IDLE && (
        <div className="fixed top-6 right-8 z-30 flex items-center gap-2.5">
          <Link
            to="/history"
            data-testid="home-history-btn"
            className="explode-hud-chip inline-flex items-center justify-center rounded px-4 py-2 min-h-[40px] font-sans text-[14px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors whitespace-nowrap"
          >
            History
          </Link>
          <Link
            to="/auth"
            data-testid="home-auth-btn"
            className="explode-hud-chip inline-flex items-center justify-center rounded px-4 py-2 min-h-[40px] font-sans text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors whitespace-nowrap"
          >
            {authLabel}
          </Link>
        </div>
      )}

      {/* Top-Right: Live Telemetry Counters + Sound Toggle + Project-Type Chip Row */}
      {showExplodedHud && !isFocused && (
        <div data-explode-hud="top-right" className="fixed top-6 right-8 z-30 flex flex-col items-end gap-2 max-w-[calc(100vw-360px)]">
          <div
            data-testid="explode-counters"
            className="flex items-center gap-2 flex-wrap justify-end"
          >
            <div className="explode-hud-chip rounded px-3.5 py-2 min-h-[38px] flex items-center gap-3 font-sans text-[13px] tracking-wide">
              <span className="text-[#F5F2EB]">
                Total <strong className="font-mono-stitch font-semibold tabular-nums">{model.counts.objects}</strong>
              </span>
              <span className="text-[#F5F2EB]/20">|</span>
              <span className="text-[#FF4D2A]">
                Unclear <strong className="font-mono-stitch font-semibold tabular-nums">{model.counts.vague}</strong>
              </span>
              <span className="text-[#F5F2EB]/20">|</span>
              <span className="text-[#4ADE80]">
                Confirmed <strong className="font-mono-stitch font-semibold tabular-nums">{model.counts.clear}</strong>
              </span>
              <span className="text-[#F5F2EB]/20">|</span>
              <span className="text-[#C9C4BA]">
                Missing <strong className="font-mono-stitch font-semibold tabular-nums">{model.counts.missing}</strong>
              </span>
            </div>

            <button
              id="explode-sound-toggle"
              type="button"
              aria-pressed={soundOn}
              onClick={onToggleSound}
              className={`explode-hud-chip rounded px-3.5 py-2 min-h-[38px] font-sans text-[13px] font-medium transition-colors whitespace-nowrap ${
                soundOn
                  ? 'border-[#FF4D2A]/75 text-[#FF4D2A]'
                  : 'text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26]'
              }`}
              title="Toggle sound"
            >
              {soundOn ? 'SFX On' : 'SFX Off'}
            </button>

            <Link
              to="/history"
              data-testid="home-history-btn"
              className="explode-hud-chip inline-flex items-center justify-center rounded px-3.5 py-2 min-h-[38px] font-sans text-[14px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors whitespace-nowrap"
            >
              History
            </Link>

            <Link
              to="/auth"
              className="explode-hud-chip inline-flex items-center justify-center rounded px-3.5 py-2 min-h-[38px] font-sans text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors whitespace-nowrap"
            >
              {authLabel}
            </Link>
          </div>

          {onToggleProjectType && (
            <div className="explode-hud-chip rounded-md px-3.5 py-2.5">
              <ProjectTypeChips
                compact
                disabled={disabled}
                detectedTypes={detectedTypes}
                selectedTypes={selectedTypes}
                detectionConfidence={detectionConfidence}
                isOverridden={isTypeOverridden}
                customProjectType={customProjectType}
                isSuggestingCustom={isSuggestingCustom}
                onToggleType={onToggleProjectType}
                onSetCustomProjectType={onSetCustomProjectType}
                onResetToDetected={onResetProjectTypes}
              />
            </div>
          )}

          {alertMessage && (
            <div
              role="alert"
              data-testid="analyze-status-alert"
              className="explode-hud-chip rounded-md border-[#FF4D2A]/70 bg-[#1B120C]/95 px-3.5 py-2.5 text-[13px] text-[#FF4D2A] max-w-[400px] text-right"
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
          <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FF4D2A]">
            CLARITY
          </span>
          <div className="relative w-3.5 h-[240px] rounded-sm bg-[#1C1C21] p-[2px] border border-[#F5F2EB]/[0.16]">
            <div className="w-full h-full rounded-sm explode-clarity-gauge-track opacity-90" />
            {/* Tick marks */}
            <div className="absolute inset-y-2 -left-2 flex flex-col justify-between pointer-events-none">
              {[100, 75, 50, 25, 0].map((tick) => (
                <span key={tick} className="block w-1.5 h-px bg-[#F5F2EB]/30" />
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
              <span className="w-2 h-2 rotate-45 bg-[#F5F2EB] border border-[#FF4D2A]" />
              <span className="flex-1 h-[2px] bg-[#F5F2EB]/90 mx-0.5" />
            </div>
          </div>
          <span className="font-mono-stitch text-[13px] font-semibold tabular-nums text-[#F5F2EB]">
            {model.clarityScore}%
          </span>
        </aside>
      )}

      {/* Unified Bottom Flex Bar: Readout (left) + Original Message Dock (center) + Generate Brief (right) */}
      {((showExplodedHud && !isFocused) || showBottomDock) && (
        <div
          data-explode-hud="bottom"
          className={`fixed ${isCanvasScrollable && !isFocused ? 'bottom-7' : 'bottom-6'} inset-x-8 z-30 flex items-end justify-between gap-4 pointer-events-none transition-[bottom] duration-200`}
        >
          {/* Bottom-Left: Hovered / Focused Part Readout */}
          {showExplodedHud && !isFocused ? (
            <div
              data-testid="explode-bottom-readout"
              className="pointer-events-auto shrink-0 explode-hud-chip rounded-md px-4 py-3 w-[276px] xl:w-[320px] font-sans text-[13px]"
            >
              {activeTelemetryPart ? (
                <>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono-stitch text-[11px] text-[#FF4D2A] tracking-wider">
                      {activeTelemetryPart.category}
                    </span>
                    <span
                      className={`text-[11px] font-medium uppercase ${
                        activeTelemetryPart.status === 'CLEAR'
                          ? 'text-[#4ADE80]'
                          : activeTelemetryPart.status === 'VAGUE'
                            ? 'text-[#FF4D2A]'
                            : 'text-[#C9C4BA]'
                      }`}
                    >
                      {activeTelemetryPart.answered ? 'RESOLVED' : activeTelemetryPart.status}
                    </span>
                  </div>
                  <div className="text-[14px] font-medium text-[#F5F2EB] truncate mb-0.5">
                    {activeTelemetryPart.kind === 'word'
                      ? activeTelemetryDisplay.title
                      : activeTelemetryPart.label}
                  </div>
                  <div className="text-[13px] text-[#C9C4BA] truncate">
                    {activeTelemetryDisplay.subtitle}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-[#969188] mb-0.5">
                    DETAILS
                  </div>
                  <div className="text-[13px] text-[#C9C4BA]">
                    Hover to inspect · Click to edit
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
                className="pointer-events-auto cursor-pointer disabled:cursor-not-allowed explode-hud-chip group inline-flex items-center gap-3 px-4 py-2.5 min-h-[42px] rounded border border-[#F5F2EB]/[0.13] hover:border-[#FF4D2A]/60 hover:bg-[#1C1C21]/95 disabled:opacity-50 transition-colors max-w-full xl:max-w-[400px] min-w-0"
                title="Click to return to landing page and edit original message"
              >
                <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FF4D2A] shrink-0">
                  ORIGINAL MESSAGE
                </span>
                <span className="w-px h-3.5 bg-[#F5F2EB]/15 shrink-0" aria-hidden="true" />
                <span className="text-[14px] font-medium text-[#F5F2EB] truncate min-w-0">
                  “{model.text}”
                </span>
                <span className="font-sans text-[13px] text-[#C9C4BA] group-hover:text-[#FF4D2A] shrink-0">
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
                  className="explode-hud-chip inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded border border-[#F5F2EB]/[0.20] hover:border-[#F5F2EB]/[0.35] font-sans text-[14px] font-medium text-[#F5F2EB] disabled:opacity-55 transition-colors whitespace-nowrap"
                  title="Inspect client replies and quoted text"
                >
                  <span>Replies</span>
                  <span className="font-mono-stitch text-[12px] px-1.5 py-0.5 rounded bg-[#1C1C21] text-[#F5F2EB] tabular-nums">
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
                  className="explode-hud-chip inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded border border-[#F5F2EB]/[0.20] hover:border-[#F5F2EB]/[0.35] font-sans text-[14px] font-medium text-[#F5F2EB] disabled:opacity-55 transition-colors whitespace-nowrap"
                  title="Paste a client follow-up reply to update confirmed details"
                >
                  <span>Paste reply</span>
                </button>
              )}
              <button
                id="explode-generate-brief-btn"
                type="button"
                disabled={disabled}
                onClick={onGenerateBrief}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded bg-[#FF4D2A] text-[#0C0C0E] font-sans text-[14px] font-semibold hover:bg-[#FF6647] disabled:bg-[#232328] disabled:text-[#8A857C] disabled:cursor-not-allowed transition-colors whitespace-nowrap"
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

