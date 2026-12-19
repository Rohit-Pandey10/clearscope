import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileText,
  Send,
} from 'lucide-react';
import { buildExplodedModel } from '../explode/explodeParts.js';
import { formatChatTimestamp, getNextOpenPart } from '../../lib/ideaHistory.js';
import { copyText } from '../../lib/export.js';

function BriefBubbleCard({ meta, onCopy, onDownload, copiedId, msgId }) {
  const clarified = Array.isArray(meta?.clarifiedAnswers) ? meta.clarifiedAnswers : [];
  const baseline = Array.isArray(meta?.baselineStatuses) ? meta.baselineStatuses : [];
  const openQs = Array.isArray(meta?.openQuestions) ? meta.openQuestions : [];

  return (
    <div className="mt-3.5 rounded-md border border-[#F5F2EB]/[0.13] bg-[#0C0C0E] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#F5F2EB]/[0.13] pb-3">
        <div>
          <span className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#FF4D2A] block">
            Project Brief
          </span>
          <span className="font-mono-stitch text-[13px] tabular-nums text-[#C9C4BA]">
            {meta?.clarityScore ?? 0}% clarity
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onCopy(meta?.markdown || '', msgId)}
            className="inline-flex items-center gap-1.5 rounded border border-[#F5F2EB]/[0.13] bg-[#1C1C21] px-3 py-1.5 min-h-[36px] text-[13px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors whitespace-nowrap"
          >
            {copiedId === msgId ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#FF4D2A]" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#C9C4BA]" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onDownload(meta?.markdown || '')}
            className="inline-flex items-center gap-1.5 rounded bg-[#FF4D2A] px-3 py-1.5 min-h-[36px] text-[13px] font-semibold text-[#0C0C0E] hover:bg-[#FF6647] transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>.md</span>
          </button>
        </div>
      </div>

      {meta?.originalRequest && (
        <p className="text-[16px] font-medium leading-relaxed text-[#F5F2EB]">
          “{meta.originalRequest}”
        </p>
      )}

      {clarified.length > 0 && (
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#F5F2EB] mb-2">
            Confirmed ({clarified.length})
          </div>
          <ul className="space-y-1.5 text-[14px]">
            {clarified.map((item) => (
              <li key={item.id} className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                <span className="text-[13px] font-medium text-[#C9C4BA] shrink-0">
                  {item.source}:
                </span>
                <span className="text-[#F5F2EB]">{item.answer}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {baseline.length > 0 && (
        <ul className="divide-y divide-[#F5F2EB]/[0.08] text-[14px]">
          {baseline.map((b) => (
            <li key={b.id} className="flex items-baseline justify-between gap-3 py-2">
              <div className="min-w-0">
                <span className="font-medium text-[#F5F2EB]">{b.label}</span>
                <span className="text-[#C9C4BA]"> — {b.detail}</span>
              </div>
              <span
                className={`font-sans text-[12px] font-semibold uppercase tracking-wide shrink-0 ${
                  b.status === 'CLEAR'
                    ? 'text-[#F5F2EB]'
                    : b.status === 'VAGUE'
                      ? 'text-[#FF4D2A]'
                      : 'text-[#969188]'
                }`}
              >
                {b.status}
              </span>
            </li>
          ))}
        </ul>
      )}

      {openQs.length > 0 && (
        <div>
          <div className="font-sans text-[12px] font-semibold uppercase tracking-[0.1em] text-[#969188] mb-2">
            Open ({openQs.length})
          </div>
          <ul className="space-y-1.5 text-[14px] text-[#C9C4BA]">
            {openQs.map((q) => (
              <li key={q.id}>
                <span className="text-[#F5F2EB] font-medium">{q.topic}:</span> {q.question}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function IdeaChatPanel({
  idea,
  onSendMessage,
  onGenerateBrief,
  onBackToList,
  showBackButton = false,
  compact = false,
}) {
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [sending, setSending] = useState(false);
  const scrollContainerRef = useRef(null);
  const transcriptEndRef = useRef(null);
  const composerRef = useRef(null);
  const prevIdeaIdRef = useRef(null);
  const prevMsgCountRef = useRef(0);

  const liveModel = useMemo(() => {
    if (!idea) return null;
    return buildExplodedModel({
      rawText: idea.promptText,
      rawApiData: idea.rawApiData || null,
      wordAnswers: idea.wordAnswers || {},
      baselineAnswers: idea.baselineAnswers || {},
      selectedTypes: Array.isArray(idea.selectedTypes) ? idea.selectedTypes : null,
      customProjectType: idea.customProjectType || '',
      citations: idea.citations || {},
      replies: Array.isArray(idea.replies) ? idea.replies : [],
      clarityDiff: idea.clarityDiff || null,
    });
  }, [idea]);

  const nextOpenPart = useMemo(() => getNextOpenPart(liveModel), [liveModel]);
  const messages = useMemo(() => (Array.isArray(idea?.messages) ? idea.messages : []), [idea]);

  useEffect(() => {
    const ideaChanged = prevIdeaIdRef.current !== idea?.id;
    const msgAdded = !ideaChanged && messages.length > prevMsgCountRef.current;

    if (ideaChanged) {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
        requestAnimationFrame(() => {
          if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
        });
      }
      setDraft('');
    } else if (msgAdded) {
      transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }

    prevIdeaIdRef.current = idea?.id || null;
    prevMsgCountRef.current = messages.length;
  }, [idea?.id, messages.length]);

  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(48, Math.min(el.scrollHeight, 140))}px`;
  }, [draft]);

  if (!idea) return null;

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const clean = draft.trim();
    if (!clean || sending) return;
    setSending(true);
    setDraft('');
    try {
      await onSendMessage(idea.id, clean, { targetPartId: nextOpenPart?.id || null });
    } finally {
      setSending(false);
    }
  };

  const handleChipReply = async (chipText, partId) => {
    if (sending) return;
    setSending(true);
    try {
      await onSendMessage(idea.id, chipText, { targetPartId: partId || nextOpenPart?.id || null });
    } finally {
      setSending(false);
    }
  };

  const handleCopyBrief = async (markdown, msgId) => {
    const ok = await copyText(markdown);
    if (ok) {
      setCopiedId(msgId);
      setTimeout(() => setCopiedId((prev) => (prev === msgId ? null : prev)), 2000);
    }
  };

  const handleDownloadBrief = (markdown) => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clearscope-${idea.id}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const lastMessageId = messages[messages.length - 1]?.id || null;

  return (
    <section
      aria-label={`Chat for ${idea.title}`}
      data-testid="history-chat-panel"
      className={`flex min-w-0 flex-1 flex-col bg-transparent ${compact ? 'h-auto' : 'h-full'}`}
    >
      {/* Chat Header — Schibsted Grotesk + IBM Plex Mono numeric stats */}
      <header
        className={`shrink-0 border-b border-[#F5F2EB]/[0.13] bg-[#141417]/85 backdrop-blur-[10px] ${
          compact ? 'px-4 py-2.5' : 'px-4 py-4 sm:px-6'
        }`}
      >
        <div className="flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBackToList}
              aria-label="Back to previous ideas"
              className={`${
                showBackButton ? 'inline-flex' : 'md:hidden inline-flex'
              } items-center gap-1.5 rounded border border-[#F5F2EB]/[0.13] bg-[#1C1C21] px-3 py-1.5 min-h-[36px] text-[13px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] shrink-0`}
            >
              <ArrowLeft className="h-4 w-4 text-[#FF4D2A]" aria-hidden="true" />
              <span>Ideas</span>
            </button>

            <h1
              data-testid="chat-idea-title"
              className={`${
                compact ? 'text-[17px]' : 'text-[20px] sm:text-[23px] lg:text-[25px]'
              } font-semibold leading-snug tracking-[-0.02em] text-[#F5F2EB] truncate min-w-0`}
            >
              {idea.title}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onGenerateBrief(idea.id)}
              className="explode-hud-chip inline-flex items-center gap-1.5 rounded px-3 py-1.5 min-h-[36px] sm:px-3.5 sm:py-2 sm:min-h-[38px] text-[13px] sm:text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors whitespace-nowrap"
            >
              <FileText className="h-4 w-4 text-[#FF4D2A]" aria-hidden="true" />
              <span>Brief</span>
            </button>
            <Link
              to="/"
              state={{ openIdeaId: idea.id }}
              className="explode-hud-chip hidden sm:inline-flex items-center gap-1.5 rounded px-3 py-1.5 min-h-[36px] sm:px-3.5 sm:py-2 sm:min-h-[38px] text-[13px] sm:text-[14px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors whitespace-nowrap"
            >
              <span>Explode view</span>
              <ArrowUpRight className="h-4 w-4 text-[#FF4D2A]" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className={`${compact ? 'mt-1.5 text-[13px]' : 'mt-2 text-[14px]'} flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[#C9C4BA]`}>
          <span
            data-testid="chat-clarity-score"
            className={`font-medium ${idea.clarityScore >= 80 ? 'text-[#F5F2EB]' : 'text-[#FF4D2A]'}`}
          >
            <span className="font-mono-stitch tabular-nums">{idea.clarityScore}%</span> clarity
          </span>
          <span aria-hidden="true" className="text-[#969188]">·</span>
          <span>
            <span className="font-mono-stitch tabular-nums">{idea.counts?.vague ?? 0}</span> vague
          </span>
          <span aria-hidden="true" className="text-[#969188]">·</span>
          <span>
            <span className="font-mono-stitch tabular-nums">{idea.counts?.clear ?? 0}</span> clear
          </span>
          <span aria-hidden="true" className="text-[#969188]">·</span>
          <span>
            <span className="font-mono-stitch tabular-nums">{idea.counts?.missing ?? 0}</span> missing
          </span>
        </div>
      </header>

      {/* Scrollable Chat Transcript */}
      <div
        ref={scrollContainerRef}
        data-testid="chat-message-list"
        className={`flex-1 overflow-x-hidden space-y-5 ${
          compact
            ? 'min-h-[220px] overflow-y-visible px-4 py-4'
            : 'overflow-y-auto px-4 py-5 sm:px-6 sm:py-6'
        }`}
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const timeLabel = formatChatTimestamp(msg.createdAt);

          if (isUser) {
            return (
              <div
                key={msg.id}
                data-message-role="user"
                className="flex justify-end"
              >
                <div className="max-w-[88%] sm:max-w-[76%]">
                  <div className="rounded-md border border-[#FF4D2A]/45 bg-[#1F1714] px-4 py-3.5 text-left">
                    <p
                      className={
                        msg.kind === 'idea'
                          ? 'text-[16px] font-medium leading-relaxed text-[#F5F2EB] whitespace-pre-wrap break-words [overflow-wrap:anywhere]'
                          : 'text-[15px] sm:text-[16px] leading-relaxed text-[#F5F2EB] whitespace-pre-wrap break-words [overflow-wrap:anywhere]'
                      }
                    >
                      {msg.text}
                    </p>
                  </div>
                  {timeLabel && (
                    <div className="mt-1.5 text-right font-mono-stitch text-[12px] tabular-nums text-[#969188]">
                      {timeLabel}
                    </div>
                  )}
                </div>
              </div>
            );
          }

          const isLatestActiveQuestion =
            msg.kind === 'question' &&
            msg.id === lastMessageId &&
            Array.isArray(msg.meta?.chips) &&
            msg.meta.chips.length > 0;

          return (
            <div
              key={msg.id}
              data-message-role="assistant"
              className="flex items-start min-w-0"
            >
              <div className="min-w-0 max-w-[88%] sm:max-w-[82%]">
                <div className="rounded-md border border-[#F5F2EB]/[0.13] bg-[#141417] px-5 py-4 text-left">
                  <p className="text-[15px] sm:text-[16px] leading-relaxed text-[#F5F2EB] whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    {msg.text}
                  </p>

                  {/* Analysis Breakdown */}
                  {msg.kind === 'analysis' && msg.meta && (
                    <div className="mt-3.5 space-y-2 border-t border-[#F5F2EB]/[0.13] pt-3.5 text-[15px] leading-relaxed">
                      {Array.isArray(msg.meta.vagueWords) && msg.meta.vagueWords.length > 0 && (
                        <ul className="space-y-1.5">
                          {msg.meta.vagueWords.map((w) => (
                            <li key={w.id} className="text-[#C9C4BA]">
                              <span className="font-medium text-[#FF4D2A]">
                                “{w.label}”
                              </span>{' '}
                              — {w.reason}
                            </li>
                          ))}
                        </ul>
                      )}

                      {Array.isArray(msg.meta.missingAreas) && msg.meta.missingAreas.length > 0 && (
                        <p className="text-[15px] text-[#C9C4BA]">
                          <span className="font-medium text-[#F5F2EB]">Missing:</span>{' '}
                          {msg.meta.missingAreas.map((m) => m.label).join(' · ')}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Quick Reply Suggestion Buttons on Active Question */}
                  {isLatestActiveQuestion && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {msg.meta.chips.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          disabled={sending}
                          onClick={() => handleChipReply(chip, msg.meta.partId)}
                          className="rounded border border-[#F5F2EB]/[0.16] bg-[#1C1C21] px-4 py-2 min-h-[38px] font-sans text-[14px] font-medium text-[#F5F2EB] hover:border-[#FF4D2A] hover:text-[#FF4D2A] transition-colors disabled:opacity-50"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Structured Project Brief Card */}
                  {msg.kind === 'brief' && msg.meta && (
                    <BriefBubbleCard
                      meta={msg.meta}
                      msgId={msg.id}
                      copiedId={copiedId}
                      onCopy={handleCopyBrief}
                      onDownload={handleDownloadBrief}
                    />
                  )}
                </div>

                {timeLabel && (
                  <div className="mt-1.5 font-mono-stitch text-[12px] tabular-nums text-[#969188]">
                    {timeLabel}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={transcriptEndRef} />
      </div>

      {/* Chat Composer */}
      <footer
        className={`shrink-0 border-t border-[#F5F2EB]/[0.13] bg-[#141417]/88 backdrop-blur-[10px] ${
          compact ? 'px-4 py-3' : 'px-4 py-4 sm:px-6'
        }`}
      >
        <form onSubmit={handleSubmit} className="flex items-end gap-2.5 sm:gap-3">
          <label htmlFor="history-chat-input" className="sr-only">
            Message ClearScope about this idea
          </label>
          <textarea
            ref={composerRef}
            id="history-chat-input"
            rows={1}
            maxLength={4000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={
              nextOpenPart
                ? `Reply about ${nextOpenPart.label.toLowerCase()}...`
                : 'Write a message...'
            }
            className="flex-1 min-w-0 min-h-[48px] resize-none rounded border border-[#F5F2EB]/[0.13] bg-[#0C0C0E]/90 px-4 py-3 text-[15px] leading-snug text-[#F5F2EB] placeholder:text-[#969188] focus:border-[#FF4D2A] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="inline-flex h-12 items-center justify-center gap-2 rounded bg-[#FF4D2A] px-3.5 min-[380px]:px-5 font-sans text-[15px] font-semibold text-[#0C0C0E] hover:bg-[#FF6647] disabled:bg-[#232328] disabled:text-[#8A857C] disabled:cursor-not-allowed transition-colors shrink-0"
          >
            <span className="hidden min-[380px]:inline">Send</span>
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </footer>
    </section>
  );
}
