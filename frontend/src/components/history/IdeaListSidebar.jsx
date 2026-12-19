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
  compact = false,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  return (
    <aside
      aria-label="Previous ideas"
      className={`flex w-full flex-col min-w-0 bg-transparent ${
        compact ? 'h-auto' : 'h-full md:w-[260px] lg:w-[320px] xl:w-[340px] md:shrink-0'
      }`}
    >
      {/* Sidebar Header */}
      <div
        className={`shrink-0 border-b border-[#F5F2EB]/[0.13] ${
          compact ? 'px-4 py-3' : 'px-4 pt-4 pb-3.5 sm:px-5'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-[16px] sm:text-[17px] font-semibold tracking-[-0.01em] text-[#F5F2EB]">
            Previous Ideas
          </h2>
          <span className="font-mono-stitch text-[13px] tabular-nums text-[#969188]">
            {totalCount}
          </span>
        </div>

        {/* Search Input */}
        <div className="relative mb-3">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#969188]"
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
            className="w-full rounded border border-[#F5F2EB]/[0.13] bg-[#0C0C0E]/85 py-2.5 pl-9 pr-8 text-[14px] text-[#F5F2EB] placeholder:text-[#969188] focus:border-[#FF4D2A] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#969188] hover:text-[#F5F2EB]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Interactive Segmented Filter */}
        <div
          role="group"
          aria-label="Filter ideas by clarity"
          className="grid grid-cols-3 gap-1 rounded bg-[#1C1C21]/70 p-1 border border-[#F5F2EB]/[0.13]"
        >
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => onFilterChange(f.id)}
                className={`rounded px-2.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#F5F2EB]/[0.14] text-[#F5F2EB]'
                    : 'text-[#C9C4BA] hover:text-[#F5F2EB]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ideas Scroll List */}
      <div
        className={`flex-1 overflow-x-hidden px-3 py-3 space-y-1.5 ${
          compact ? 'overflow-y-visible' : 'overflow-y-auto'
        }`}
        data-testid="history-idea-list"
      >
        {loading ? (
          <div className="space-y-2 p-2" aria-label="Loading previous ideas">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-[82px] rounded-md border border-[#F5F2EB]/[0.13] bg-[#1C1C21]/60"
              />
            ))}
          </div>
        ) : ideas.length === 0 ? (
          <div className="px-4 py-10 text-left">
            <p className="text-[15px] font-medium text-[#F5F2EB]">
              {totalCount === 0 ? 'Nothing here yet.' : 'No matching ideas.'}
            </p>
            <p className="mt-1 text-[14px] text-[#C9C4BA]">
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
                className={`group relative rounded-md border transition-colors ${
                  isSelected
                    ? 'border-[#FF4D2A]/60 bg-[#1C1C21]'
                    : 'border-transparent hover:border-[#F5F2EB]/[0.20] hover:bg-[#1C1C21]/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteId(null);
                    onSelectIdea(idea.id);
                  }}
                  aria-current={isSelected ? 'true' : undefined}
                  className="w-full rounded-md px-3.5 py-3 pr-10 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2A]"
                >
                  <div className="text-[15px] font-medium leading-[21px] text-[#F5F2EB] line-clamp-2 break-words">
                    {idea.title}
                  </div>
                  {showSubtitle && (
                    <p className="mt-1 text-[13px] leading-[19px] text-[#C9C4BA] line-clamp-1 break-words">
                      {idea.promptText}
                    </p>
                  )}
                  <div className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[#C9C4BA]">
                    <span
                      className={`font-mono-stitch tabular-nums ${
                        idea.clarityScore >= 80 ? 'text-[#F5F2EB]' : 'text-[#FF4D2A]'
                      }`}
                    >
                      {idea.clarityScore}%
                    </span>
                    <span aria-hidden="true" className="text-[#969188]">·</span>
                    <span className="font-mono-stitch tabular-nums text-[12px] text-[#C9C4BA]">
                      {msgCount} {msgCount === 1 ? 'msg' : 'msgs'}
                    </span>
                    {relTime && (
                      <>
                        <span aria-hidden="true" className="text-[#969188]">·</span>
                        <span className="font-mono-stitch tabular-nums text-[12px] text-[#969188]">
                          {relTime}
                        </span>
                      </>
                    )}
                  </div>
                </button>

                {/* Inline Delete Affordance */}
                {isConfirmingDelete ? (
                  <div className="flex items-center justify-between gap-2 border-t border-[#F5F2EB]/[0.13] px-3.5 py-2.5 bg-[#141417] rounded-b-md">
                    <span className="text-[13px] text-[#C9C4BA]">
                      Delete idea?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded px-2.5 py-1 text-[13px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB]"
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
                        className="rounded bg-[#FF4D2A] px-3 py-1 text-[13px] font-semibold text-[#0C0C0E] hover:bg-[#FF6647]"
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
                    className="absolute right-2.5 top-2.5 rounded p-1.5 text-[#969188] opacity-80 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 hover:bg-[#F5F2EB]/10 hover:text-[#FF4D2A] focus:opacity-100 transition-opacity"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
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
