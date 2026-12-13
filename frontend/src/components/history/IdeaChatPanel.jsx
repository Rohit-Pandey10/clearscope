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

function AssistantAvatar() {
  return (
    <div
      aria-hidden="true"
      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/15 bg-[#141414]/75"
    >
      <span className="h-2.5 w-2.5 rounded-sm bg-primary shadow-[0_0_8px_#F07030]" />
    </div>
  );
}

function BriefBubbleCard({ meta, onCopy, onDownload, copiedId, msgId }) {
  const clarified = Array.isArray(meta?.clarifiedAnswers) ? meta.clarifiedAnswers : [];
  const baseline = Array.isArray(meta?.baselineStatuses) ? meta.baselineStatuses : [];
  const openQs = Array.isArray(meta?.openQuestions) ? meta.openQuestions : [];

  return (
    <div className="mt-3 rounded-lg border border-white/15 bg-[#0D0D0D]/75 p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2.5">
        <div>
          <span className="font-mono-stitch text-[10px] uppercase tracking-[0.14em] text-primary block">
            Project Brief
          </span>
          <span className="font-mono-stitch text-[11px] tabular-nums text-on-surface-variant">
            {meta?.clarityScore ?? 0}% clarity
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onCopy(meta?.markdown || '', msgId)}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[12px] font-medium text-on-surface hover:border-primary/70 transition-colors whitespace-nowrap"
          >
            {copiedId === msgId ? (
              <>
                <Check className="h-3.5 w-3.5 text-on-success-container" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-on-surface-variant" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onDownload(meta?.markdown || '')}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1.5 text-[12px] font-semibold text-on-primary hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>.md</span>
          </button>
        </div>
      </div>

      {meta?.originalRequest && (
        <p className="text-[15px] font-medium leading-[22px] text-on-surface">
          “{meta.originalRequest}”
        </p>
      )}

      {clarified.length > 0 && (
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-on-success-container mb-1.5">
            Confirmed ({clarified.length})
          </div>
          <ul className="space-y-1.5 text-[13px]">
            {clarified.map((item) => (
              <li key={item.id} className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                <span className="text-[12px] font-medium text-on-surface-variant shrink-0">
                  {item.source}:
                </span>
                <span className="text-on-surface">{item.answer}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {baseline.length > 0 && (
        <ul className="divide-y divide-white/[0.07] text-[12.5px]">
          {baseline.map((b) => (
            <li key={b.id} className="flex items-baseline justify-between gap-3 py-1.5">
              <div className="min-w-0">
                <span className="font-medium text-on-surface">{b.label}</span>
                <span className="text-on-surface-variant"> — {b.detail}</span>
              </div>
              <span
                className={`font-mono-stitch text-[10px] uppercase shrink-0 ${
                  b.status === 'CLEAR'
                    ? 'text-on-success-container'
                    : b.status === 'VAGUE'
                      ? 'text-primary'
                      : 'text-on-surface-variant'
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
          <div className="font-mono-stitch text-[10px] uppercase tracking-[0.14em] text-on-surface-variant mb-1.5">
            Open ({openQs.length})
          </div>
          <ul className="space-y-1 text-[12.5px] text-on-surface-variant">
            {openQs.map((q) => (
              <li key={q.id}>
                <span className="text-on-surface font-medium">{q.topic}:</span> {q.question}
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
      wordAnswers: idea.wordAnswers || {},
      baselineAnswers: idea.baselineAnswers || {},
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
    el.style.height = `${Math.max(44, Math.min(el.scrollHeight, 132))}px`;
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
      className="flex h-full min-w-0 flex-1 flex-col bg-transparent"
    >
      {/* Clean Chat Header — unified Inter typography + mono numeric stats */}
      <header className="shrink-0 border-b border-white/10 bg-[#121212]/72 backdrop-blur-[10px] px-4 py-3.5 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBackToList}
              aria-label="Back to previous ideas"
              className="md:hidden inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[12px] font-medium text-on-surface hover:border-primary/70 shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Ideas</span>
            </button>

            <h2
              data-testid="chat-idea-title"
              className="text-[17px] sm:text-[18px] font-semibold leading-snug tracking-[-0.015em] text-on-surface truncate min-w-0"
            >
              {idea.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onGenerateBrief(idea.id)}
              className="explode-hud-chip inline-flex items-center gap-1.5 rounded-md px-2.5 sm:px-3 py-1.5 text-[12px] font-medium text-on-surface hover:border-primary/70 transition-colors whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Brief</span>
            </button>
            <Link
              to="/"
              state={{ openIdeaId: idea.id }}
              className="explode-hud-chip hidden sm:inline-flex items-center gap-1.5 rounded-md px-2.5 sm:px-3 py-1.5 text-[12px] font-medium text-on-surface-variant hover:text-on-surface hover:border-primary/70 transition-colors whitespace-nowrap"
            >
              <span>Explode view</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-stitch text-[11px] tabular-nums text-on-surface-variant">
          <span
            data-testid="chat-clarity-score"
            className={idea.clarityScore >= 80 ? 'text-on-success-container' : 'text-primary'}
          >
            {idea.clarityScore}% clarity
          </span>
          <span aria-hidden="true">·</span>
          <span>{idea.counts?.vague ?? 0} vague</span>
          <span aria-hidden="true">·</span>
          <span>{idea.counts?.clear ?? 0} clear</span>
          <span aria-hidden="true">·</span>
          <span>{idea.counts?.missing ?? 0} missing</span>
        </div>
      </header>

      {/* Scrollable Chat Transcript */}
      <div
        ref={scrollContainerRef}
        data-testid="chat-message-list"
        className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-6 sm:py-5 space-y-4"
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
                <div className="max-w-[88%] sm:max-w-[74%]">
                  <div className="rounded-2xl rounded-br-sm border border-primary/45 bg-[#24160F]/84 backdrop-blur-[10px] px-4 py-3 text-left shadow-[0_8px_24px_-12px_rgba(0,0,0,0.75)]">
                    <p
                      className={
                        msg.kind === 'idea'
                          ? 'text-[15px] font-medium leading-[23px] text-on-surface whitespace-pre-wrap break-words [overflow-wrap:anywhere]'
                          : 'text-[14px] leading-[22px] text-on-surface whitespace-pre-wrap break-words [overflow-wrap:anywhere]'
                      }
                    >
                      {msg.text}
                    </p>
                  </div>
                  {timeLabel && (
                    <div className="mt-1 text-right font-mono-stitch text-[10px] tabular-nums text-on-surface-variant/75">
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
              className="flex items-start gap-3 min-w-0"
            >
              <AssistantAvatar />
              <div className="min-w-0 max-w-[88%] sm:max-w-[80%]">
                <div className="rounded-2xl rounded-bl-sm border border-white/[0.14] bg-[#141414]/82 backdrop-blur-[10px] px-4 py-3.5 text-left shadow-[0_8px_24px_-12px_rgba(0,0,0,0.75)]">
                  <p className="text-[14px] leading-[22px] text-on-surface whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    {msg.text}
                  </p>

                  {/* Clean Analysis Breakdown — unified Inter */}
                  {msg.kind === 'analysis' && msg.meta && (
                    <div className="mt-3 space-y-2 border-t border-white/10 pt-3 text-[13px] leading-[20px]">
                      {Array.isArray(msg.meta.vagueWords) && msg.meta.vagueWords.length > 0 && (
                        <ul className="space-y-1">
                          {msg.meta.vagueWords.map((w) => (
                            <li key={w.id} className="text-on-surface-variant">
                              <span className="font-medium text-primary">
                                “{w.label}”
                              </span>{' '}
                              — {w.reason}
                            </li>
                          ))}
                        </ul>
                      )}

                      {Array.isArray(msg.meta.missingAreas) && msg.meta.missingAreas.length > 0 && (
                        <p className="text-[13px] text-on-surface-variant">
                          <span className="font-medium text-on-surface/85">Missing:</span>{' '}
                          {msg.meta.missingAreas.map((m) => m.label).join(' · ')}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Quick Reply Suggestion Buttons on Active Question */}
                  {isLatestActiveQuestion && (
                    <div className="mt-3.5 flex flex-wrap gap-2">
                      {msg.meta.chips.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          disabled={sending}
                          onClick={() => handleChipReply(chip, msg.meta.partId)}
                          className="rounded-md border border-white/15 bg-white/[0.04] px-3 py-1.5 text-[12.5px] font-medium text-on-surface hover:border-primary hover:text-primary transition-colors disabled:opacity-50"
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
                  <div className="mt-1 font-mono-stitch text-[10px] tabular-nums text-on-surface-variant/75">
                    {timeLabel}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={transcriptEndRef} />
      </div>

      {/* Minimal Chat Composer (no banner text above input) */}
      <footer className="shrink-0 border-t border-white/10 px-4 py-3.5 sm:px-6 bg-[#121212]/74 backdrop-blur-[10px]">
        <form onSubmit={handleSubmit} className="flex items-end gap-2.5">
          <label htmlFor="history-chat-input" className="sr-only">
            Message ClearScope about this idea
          </label>
          <textarea
            ref={composerRef}
            id="history-chat-input"
            rows={1}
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
            className="flex-1 resize-none rounded-lg border border-white/15 bg-[#0A0A0A]/65 px-3.5 py-2.5 text-[14px] leading-[22px] text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="inline-flex h-[44px] items-center justify-center gap-1.5 rounded-lg bg-primary px-4 font-label text-[13px] font-semibold text-on-primary hover:opacity-90 disabled:opacity-45 transition-opacity shrink-0 shadow-[0_8px_24px_-6px_rgba(240,112,48,0.55)]"
          >
            <span>Send</span>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </form>
      </footer>
    </section>
  );
}
