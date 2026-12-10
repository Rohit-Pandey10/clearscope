import { useLocation } from 'react-router-dom';
import { ChevronDown, Download, GitBranch, Globe, Menu, Search } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { useScope } from '../../context/ScopeContext.jsx';

export default function TopBar({ onOpenMobileNav }) {
  const { pathname } = useLocation();
  const {
    projects,
    activeProject,
    setActiveProjectId,
    analyzing,
    setCommandOpen,
    setExportOpen,
    notify,
  } = useScope();

  const isGapRadar = pathname.startsWith('/gap-radar');
  const isDeliverables = pathname.startsWith('/deliverables');

  const statusText = analyzing
    ? 'STATUS: ANALYZING'
    : isDeliverables
      ? 'STATUS: FINALIZED'
      : isGapRadar
        ? 'STATUS: AUDITED'
        : 'STATUS: READY';

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 sm:gap-3 border-b border-[#22262E] bg-[#0B0D10] px-3 sm:px-6">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-[#22262E] bg-[#111418] text-[#9CA3AF] hover:border-[#323844] hover:text-[#F3F4F6] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="flex w-full max-w-md min-w-0 items-center justify-between gap-2 rounded-[4px] border border-[#22262E] bg-[#111418] px-2.5 sm:px-3 py-1.5 text-left text-xs sm:text-sm text-[#6B7280] transition-colors hover:border-[#323844] hover:text-[#9CA3AF]"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
            <span className="truncate sm:hidden">Search...</span>
            <span className="hidden sm:inline truncate">
              {isDeliverables
                ? 'Search specifications, tasks, modules...'
                : isGapRadar
                  ? 'Search scope, requirements, gaps...'
                  : 'Search requirements, questions, specs...'}
            </span>
          </span>
          <kbd className="hidden sm:inline-flex shrink-0 items-center rounded-[2px] border border-[#22262E] bg-[#0B0D10] px-1.5 py-0.5 font-mono text-[11px] text-[#9CA3AF]">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <span className="hidden xl:inline font-mono text-xs text-[#6B7280]">{statusText}</span>

        <div className="relative hidden md:block">
          <Globe className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
          <select
            aria-label="Active project"
            value={activeProject.id}
            onChange={(e) => {
              setActiveProjectId(e.target.value);
              const next = projects.find((p) => p.id === e.target.value);
              if (next) notify(`Switched project to ${next.slug}`);
            }}
            className="appearance-none rounded-[4px] border border-[#22262E] bg-[#111418] py-1.5 pl-8 pr-7 text-xs font-medium text-[#F3F4F6] transition-colors hover:border-[#323844] focus:border-[#323844] focus:outline-none"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#111418] text-[#F3F4F6]">
                {p.slug}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
        </div>

        {isDeliverables ? (
          <Button
            variant="primary"
            size="sm"
            onClick={() => setExportOpen(true)}
            className="px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm"
          >
            <GitBranch className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">Sync</span>
            <span className="hidden sm:inline">Sync to GitHub Issues</span>
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            onClick={() => setExportOpen(true)}
            className="px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">Export</span>
            <span className="hidden sm:inline">Export PRD &amp; Code</span>
          </Button>
        )}
      </div>
    </header>
  );
}
