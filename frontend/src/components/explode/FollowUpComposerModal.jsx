import { useEffect, useMemo, useState } from 'react';
import { copyText } from '../../lib/export.js';
import {
  buildMailtoHref,
  composeFollowUpMessage,
  FOLLOW_UP_CHANNELS,
} from '../../lib/followUpComposer.js';

/**
 * One-Click Follow-Up Composer Modal (Improvement 3):
 * Formats ONLY unresolved ranked questions into a polite WhatsApp, Slack, or Email
 * message without inventing scope. Users can edit the draft before copying.
 */
export function FollowUpComposerModal({ open, model, onClose, onCopied }) {
  const [channel, setChannel] = useState('whatsapp');
  const composed = useMemo(
    () => composeFollowUpMessage({ model, channel }),
    [model, channel]
  );
  const [draftText, setDraftText] = useState(composed.body);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraftText(composed.body);
    setCopied(false);
  }, [open, composed.body]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const mailto = useMemo(
    () =>
      channel === 'email'
        ? buildMailtoHref({ subject: composed.subject, body: draftText })
        : null,
    [channel, composed.subject, draftText]
  );

  if (!open) return null;

  const fullCopyPayload =
    channel === 'email' && composed.subject
      ? `Subject: ${composed.subject}\n\n${draftText}`
      : draftText;

  const handleCopy = async () => {
    const ok = await copyText(fullCopyPayload);
    if (ok) {
      setCopied(true);
      onCopied?.(`Copied ${FOLLOW_UP_CHANNELS.find((c) => c.id === channel)?.label || ''} follow-up`);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/70 backdrop-blur-sm pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.625rem,env(safe-area-inset-bottom))] pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <article
        role="dialog"
        aria-modal="true"
        aria-label="Draft client follow-up message"
        data-testid="followup-composer-modal"
        className="relative w-full max-w-[580px] max-h-full sm:max-h-[86dvh] explode-glass border border-[#F5F2EB]/[0.13] rounded-md flex flex-col text-left overflow-hidden"
      >
        <header className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-6 pt-3.5 sm:pt-5 pb-2.5 sm:pb-3.5 border-b border-[#F5F2EB]/[0.13]">
          <div className="min-w-0">
            <span className="font-sans text-[11px] sm:text-[12px] font-medium tracking-[0.12em] uppercase text-[#FF4D2A] block mb-0.5 sm:mb-1">
              Client follow-up · unresolved questions only
            </span>
            <h2 className="font-sans text-[19px] sm:text-[24px] leading-tight font-semibold text-[#F5F2EB] tracking-[-0.02em]">
              Draft client follow-up
            </h2>
            <p className="mt-1 sm:mt-1.5 text-[13.5px] sm:text-[15px] leading-relaxed text-[#C9C4BA] [@media(max-height:520px)]:hidden">
              {composed.allResolved
                ? 'All checklist requirements and extracted terms are confirmed.'
                : `Includes ${composed.questionCount} ranked unresolved ${
                    composed.questionCount === 1 ? 'question' : 'questions'
                  } with zero assumed scope.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close follow-up composer"
            className="shrink-0 px-3 py-1.5 min-h-[36px] rounded border border-[#F5F2EB]/[0.13] bg-[#1C1C21] font-sans text-[13px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors"
          >
            <span className="hidden sm:inline">Esc</span>
            <span className="sm:hidden">Close</span>
          </button>
        </header>

        <div className="overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-3.5 sm:py-5 space-y-4">
          {/* Channel Preset Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2" role="tablist" aria-label="Channel preset">
              {FOLLOW_UP_CHANNELS.map((preset) => {
                const active = preset.id === channel;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`followup-preset-${preset.id}`}
                    onClick={() => setChannel(preset.id)}
                    className={`px-4 py-2 min-h-[38px] rounded font-sans text-[14px] font-medium border transition-colors ${
                      active
                        ? 'border-[#FF4D2A] bg-[#FF4D2A]/15 text-[#F5F2EB]'
                        : 'border-[#F5F2EB]/[0.13] bg-[#1C1C21] text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setDraftText(composed.body)}
              className="font-sans text-[13px] font-medium text-[#C9C4BA] hover:text-[#FF4D2A] underline underline-offset-4"
            >
              Reset draft
            </button>
          </div>

          {channel === 'email' && (
            <div className="space-y-2">
              <div
                data-testid="followup-email-subject"
                className="rounded border border-[#F5F2EB]/[0.13] bg-[#1C1C21] px-4 py-2.5 text-[14px] text-[#C9C4BA]"
              >
                <span className="text-[#969188] mr-1.5">Subject:</span>
                <span className="text-[#F5F2EB] font-medium">{composed.subject}</span>
              </div>
              {mailto?.tooLong && (
                <p
                  role="status"
                  data-testid="followup-mailto-warning"
                  className="rounded border border-[#FF4D2A]/45 bg-[#FF4D2A]/10 px-4 py-2 text-[13px] text-[#FF4D2A]"
                >
                  {mailto.reason}
                </p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="followup-composer-textarea" className="sr-only">
              Editable follow-up message
            </label>
            <textarea
              id="followup-composer-textarea"
              data-testid="followup-composer-textarea"
              rows={10}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              className="w-full rounded bg-[#0C0C0E] border border-[#F5F2EB]/[0.13] focus:border-[#FF4D2A] focus:outline-none px-4 py-3 text-[15px] leading-relaxed text-[#F5F2EB] resize-y"
            />
          </div>
        </div>

        <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 px-4 sm:px-6 py-3 sm:py-4 border-t border-[#F5F2EB]/[0.13] bg-[#141417]">
          <span className="text-[13px] text-[#969188]">
            <span className="font-mono-stitch tabular-nums">{composed.questionCount}</span> open {composed.questionCount === 1 ? 'item' : 'items'} · editable before sending
          </span>
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 min-h-[40px] rounded border border-[#F5F2EB]/[0.16] font-sans text-[14px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors"
            >
              Close
            </button>
            {channel === 'email' && mailto && !mailto.tooLong && (
              <a
                href={mailto.href}
                data-testid="followup-mailto-link"
                className="inline-flex items-center px-4 py-2 min-h-[40px] rounded border border-[#F5F2EB]/[0.18] bg-[#1C1C21] font-sans text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.35] transition-colors"
              >
                Open in Email
              </a>
            )}
            <button
              type="button"
              data-testid="followup-copy-btn"
              onClick={handleCopy}
              className="px-5 py-2 min-h-[40px] rounded bg-[#FF4D2A] text-[#0C0C0E] font-sans text-[14px] font-semibold hover:bg-[#FF6647] transition-colors"
            >
              {copied ? 'Copied!' : 'Copy follow-up'}
            </button>
          </div>
        </footer>
      </article>
    </div>
  );
}
