import { useState } from 'react';
import { Search, Trash2, X } from 'lucide-react';
import { formatRelativeTime } from '../../lib/ideaHistory.js';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'in_progress', label: 'Open' },
  { id: 'ready', label: 'Clear' },
];

function isDistinctPrompt(title, promptText) {
  const t = String(title || '').replace(/\.{3}$/, '').trim().toLowerCase();
  const p = String(promptText || '').trim().toLowerCase();
  if (!t || !p) return false;
  return !p.startsWith(t);
}

export function IdeaListSidebar({
  ideas,
  totalCount,
  selectedId,
  searchQuery,
  onSearchChange,
  filter,
  onFilterChange,
  onSelectIdea,
  onDeleteIdea,
  loading,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  return (
    <aside
      aria-label="Previous ideas"
      className="flex h-full w-full flex-col md:w-[272px] lg:w-[316px] md:shrink-0 min-w-0 bg-transparent"
    >
      {/* Sidebar Header */}
      <div className="shrink-0 border-b border-white/10 px-4 pt-4 pb-3.5 sm:px-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h1 className="text-[13px] font-semibold tracking-[-0.01em] text-on-surface">
            Previous Ideas
          </h1>
          <span className="font-mono-stitch text-[11px] tabular-nums text-on-surface-variant">
            {totalCount}
          </span>
        </div>

        {/* Search Input */}
        <div className="relative mb-2.5">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <label htmlFor="history-search-input" className="sr-only">
            Search previous ideas
          </label>
          <input
            id="history-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search ideas..."
            className="w-full rounded-md border border-white/15 bg-[#0A0A0A]/55 py-2 pl-9 pr-8 text-[13px] text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-on-surface-variant hover:text-on-surface"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Interactive Segmented Filter */}
        <div
          role="group"
          aria-label="Filter ideas by clarity"
          className="grid grid-cols-3 gap-1 rounded-md bg-white/[0.04] p-1 border border-white/10"
        >
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => onFilterChange(f.id)}
                className={`rounded px-2.5 py-1 text-[12px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white/[0.12] text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ideas Scroll List */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-2.5 space-y-1.5" data-testid="history-idea-list">
        {loading ? (
          <div className="space-y-2 p-2" aria-label="Loading previous ideas">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-[78px] rounded-lg border border-white/10 bg-white/[0.03] animate-pulse"
              />
            ))}
          </div>
        ) : ideas.length === 0 ? (
          <div className="px-4 py-10 text-left">
            <p className="text-[14px] font-medium text-on-surface">
              {totalCount === 0 ? 'Nothing here yet.' : 'No matching ideas.'}
            </p>
            <p className="mt-1 text-[13px] text-on-surface-variant">
              {totalCount === 0
                ? 'Analysed prompts appear here.'
                : 'Try another keyword or filter.'}
            </p>
          </div>
        ) : (
          ideas.map((idea) => {
            const isSelected = idea.id === selectedId;
            const isConfirmingDelete = confirmDeleteId === idea.id;
            const msgCount = Array.isArray(idea.messages) ? idea.messages.length : 0;
            const relTime = formatRelativeTime(idea.updatedAt || idea.createdAt);
            const showSubtitle = isDistinctPrompt(idea.title, idea.promptText);

            return (
              <div
                key={idea.id}
                data-testid={`history-idea-row-${idea.id}`}
                className={`group relative rounded-lg border transition-colors ${
                  isSelected
                    ? 'border-primary/50 bg-white/[0.07]'
                    : 'border-transparent hover:border-white/15 hover:bg-white/[0.04]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteId(null);
                    onSelectIdea(idea.id);
                  }}
                  aria-current={isSelected ? 'true' : undefined}
                  className="w-full rounded-lg px-3.5 py-3 pr-10 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <div className="text-[14px] font-medium leading-[20px] text-on-surface line-clamp-2 break-words">
                    {idea.title}
                  </div>
                  {showSubtitle && (
                    <p className="mt-1 text-[12.5px] leading-[18px] text-on-surface-variant line-clamp-1 break-words">
                      {idea.promptText}
                    </p>
                  )}
                  <div className="mt-1.5 flex items-center gap-1.5 font-mono-stitch text-[11px] tabular-nums text-on-surface-variant">
                    <span className={idea.clarityScore >= 80 ? 'text-on-success-container' : 'text-primary'}>
                      {idea.clarityScore}%
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {msgCount} {msgCount === 1 ? 'msg' : 'msgs'}
                    </span>
                    {relTime && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{relTime}</span>
                      </>
                    )}
                  </div>
                </button>

                {/* Inline Delete Affordance */}
                {isConfirmingDelete ? (
                  <div className="flex items-center justify-between gap-2 border-t border-white/10 px-3.5 py-2 bg-[#141414]/85 rounded-b-lg">
                    <span className="text-[12px] text-on-surface-variant">
                      Delete idea?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded px-2 py-1 text-[12px] text-on-surface-variant hover:text-on-surface"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDeleteIdea(idea.id);
                        }}
                        aria-label={`Confirm delete '${idea.title}'`}
                        className="rounded bg-primary px-2.5 py-1 text-[12px] font-semibold text-on-primary hover:opacity-90"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={`Delete '${idea.title}'`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDeleteId(idea.id);
                    }}
                    className="absolute right-2.5 top-2.5 rounded p-1.5 text-on-surface-variant/70 opacity-75 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 hover:bg-white/[0.08] hover:text-primary focus:opacity-100 transition-opacity"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
