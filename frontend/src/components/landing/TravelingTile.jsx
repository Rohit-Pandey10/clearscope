import { forwardRef, useEffect, useRef } from 'react';
import { TILE_BASE_WIDTH } from './scrollConfig.js';

/**
 * The ONE real Prompt Tile on desktop.
 * Uses GPU transforms only (translate3d + scale) driven by the GSAP master timeline.
 * Shows only "Original client message" (or "1. ORIGINAL REQUEST" in Brief) and the quote/input.
 */
export const TravelingTile = forwardRef(function TravelingTile(
  {
    text,
    tokens,
    isHeroEditable,
    activeStep,
    baseWidth = TILE_BASE_WIDTH,
    onChangeText,
    onAnalyse,
    onNextSlide,
    onBackToTop,
    isAtFinalSlide = false,
    isBubbleAnimating = false,
    nextBtnHidden = false,
    nextBtnRef,
    textareaRef,
    isStaticFallback = false,
    hasSeparateBackdrop = false,
  },
  ref
) {
  const localTextareaRef = useRef(null);
  const inputRef = textareaRef || localTextareaRef;

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(36, Math.min(el.scrollHeight, 144))}px`;
  }, [text, isHeroEditable, inputRef]);

  const headerTitle =
    activeStep >= 4 ? '1. ORIGINAL REQUEST' : 'Original client message';

  return (
    <article
      ref={ref}
      data-component-id="card-elevated"
      data-component-type="card"
      data-component-variant="elevated"
      style={
        isStaticFallback
          ? undefined
          : {
              position: 'fixed',
              top: 0,
              left: 0,
              width: `${baseWidth}px`,
              transformOrigin: 'top left',
              willChange: 'transform, opacity',
              zIndex: 30,
            }
      }
      className={isHeroEditable ? 'pointer-events-auto' : 'pointer-events-none'}
    >
      <div
        data-tile-pulse
        style={{ willChange: 'transform' }}
        className={`${
          hasSeparateBackdrop
            ? 'bg-transparent border border-transparent shadow-none'
            : `prompt-tile-glass border ${
                activeStep >= 4 ? 'border-primary/40' : 'border-outline'
              }`
        } rounded-tile px-6 pt-5 pb-6 text-left transition-colors duration-150`}
      >
        <header className="flex items-center justify-between gap-gutter-sm mb-3">
          <span
            className={`font-fragment text-mono-xs uppercase tracking-wider ${
              activeStep >= 4 ? 'text-primary' : 'text-on-surface-variant'
            }`}
          >
            {headerTitle}
          </span>
        </header>

        <div
          className={`relative flex items-center justify-between ${
            isHeroEditable ? 'gap-4' : 'gap-0'
          }`}
        >
          <div className="flex-1 min-w-0 grid">
            {/* Editable Hero Input (visible at Step 0) */}
            <div
              className={`col-start-1 row-start-1 flex items-center gap-1 transition-opacity duration-150 ${
                isHeroEditable
                  ? 'opacity-100 pointer-events-auto'
                  : 'opacity-0 pointer-events-none'
              }`}
              aria-hidden={!isHeroEditable}
            >
              <label htmlFor="hero-prompt-input" className="sr-only">
                Original client message
              </label>
              <textarea
                ref={inputRef}
                id="hero-prompt-input"
                rows={1}
                tabIndex={isHeroEditable ? 0 : -1}
                value={text}
                onChange={(e) => onChangeText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    onAnalyse();
                  }
                }}
                placeholder="Type a client message..."
                aria-label="Original client message"
                className="w-full resize-none bg-transparent border-0 p-0 font-crimson-italic text-[25px] leading-[34px] tracking-[-0.2px] text-on-surface focus:ring-0 focus:outline-none placeholder:text-on-surface-variant/60"
              />
              <span
                className="w-0.5 h-7 bg-primary blink-cursor shrink-0"
                aria-hidden="true"
              />
            </div>

            {/* Word-tokenized Trace View (always laid out for invariant SVG connector coordinates) */}
            <p
              data-tile-quote-text
              aria-hidden={isHeroEditable}
              className={`col-start-1 row-start-1 font-crimson-italic text-[25px] ${
                isHeroEditable ? 'leading-[34px]' : 'leading-[52px]'
              } tracking-[-0.2px] text-on-surface break-words transition-opacity duration-150 ${
                isHeroEditable ? 'opacity-0 pointer-events-none select-none' : 'opacity-100'
              }`}
            >
              “
              {tokens.map((tok) => {
                if (!tok.isWord) {
                  return <span key={tok.id}>{tok.text}</span>;
                }
                if (tok.kind === 'vague') {
                  return (
                    <span
                      key={tok.id}
                      data-word-kind="vague"
                      data-span-id={tok.spanId || undefined}
                      data-vague-id={tok.vagueId || undefined}
                      className="tile-word relative inline-block leading-[1.16] align-baseline"
                    >
                      <span className="tile-word-label transition-colors duration-150">
                        {tok.text}
                      </span>
                      <svg
                        data-underline
                        aria-hidden="true"
                        viewBox="0 0 60 6"
                        preserveAspectRatio="none"
                        className="tile-wavy-line pointer-events-none absolute left-0 right-0 -bottom-1 h-[6px] w-full overflow-visible opacity-0"
                      >
                        <path
                          d="M0 3 Q 5 0, 10 3 T 20 3 T 30 3 T 40 3 T 50 3 T 60 3"
                          fill="none"
                          stroke="#F07030"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  );
                }
                if (tok.kind === 'clear') {
                  return (
                    <span
                      key={tok.id}
                      data-word-kind="clear"
                      data-span-id={tok.spanId || undefined}
                      className="tile-word relative inline-block leading-[1.16] align-baseline"
                    >
                      <span>{tok.text}</span>
                      <span
                        data-underline
                        aria-hidden="true"
                        className="tile-solid-line pointer-events-none absolute left-0 right-0 -bottom-0.5 h-[2px] bg-[#F5F5F5] origin-left scale-x-0 opacity-0"
                      />
                    </span>
                  );
                }
                return (
                  <span
                    key={tok.id}
                    data-word-kind="plain"
                    className="tile-word inline-block leading-[1.16] align-baseline"
                  >
                    {tok.text}
                  </span>
                );
              })}
              ”
            </p>
          </div>

          {/* Analyse button in Hero (fades out cleanly once tile lifts off) */}
          <div
            className={`shrink-0 transition-opacity duration-150 ${
              isHeroEditable
                ? 'opacity-100 pointer-events-auto'
                : 'opacity-0 pointer-events-none w-0 overflow-hidden'
            }`}
          >
            <button
              id="analyse-btn"
              data-component-id="button-primary"
              data-component-type="button"
              data-component-variant="primary"
              type="button"
              tabIndex={isHeroEditable ? 0 : -1}
              onClick={onAnalyse}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg transition-opacity duration-150 hover:opacity-90 whitespace-nowrap"
            >
              <span>Analyse</span>
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                arrow_downward
              </span>
            </button>
          </div>
        </div>

        {/* In-tile bottom-right Next slide / Back to top button (hidden on Hero, visible from Trace to end) */}
        {!isHeroEditable && (onNextSlide || onBackToTop) && (
          <div className="mt-14 flex items-center justify-end">
            <button
              ref={nextBtnRef}
              id={isStaticFallback ? undefined : 'next-slide-btn'}
              data-next-slide-trigger
              type="button"
              disabled={isBubbleAnimating}
              onMouseDown={(e) => e.preventDefault()}
              onClick={isAtFinalSlide ? onBackToTop : onNextSlide}
              style={{
                willChange: 'transform, opacity',
                opacity: nextBtnHidden ? 0 : 1,
                pointerEvents: nextBtnHidden || isBubbleAnimating ? 'none' : 'auto',
              }}
              className="relative z-20 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md bg-primary text-on-primary font-label text-[13.5px] leading-none font-semibold tracking-wide transition-opacity duration-150 hover:opacity-90 disabled:opacity-70 whitespace-nowrap shadow-[0_6px_18px_-4px_rgba(240,112,48,0.5)]"
            >
              <span>{isAtFinalSlide ? 'Back to top' : 'Next slide'}</span>
              <svg
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
                className="w-3.5 h-3.5 shrink-0"
              >
                {isAtFinalSlide ? (
                  <path
                    d="M10 15.5V4.5M10 4.5L5.5 9M10 4.5L14.5 9"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : (
                  <path
                    d="M10 4.5V15.5M10 15.5L5.5 11M10 15.5L14.5 11"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </svg>
            </button>
          </div>
        )}
      </div>
    </article>
  );
});
