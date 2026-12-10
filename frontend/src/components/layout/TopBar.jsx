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

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 sm:gap-3 border-b border-[#242A35] bg-[#0A0C10] px-3 sm:px-6">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#242A35] bg-[#14171E] text-[#94A3B8] hover:border-[#373E4D] hover:text-[#F8FAFC] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="flex w-full max-w-md min-w-0 items-center justify-between gap-2 rounded-md border border-[#242A35] bg-[#14171E] px-2.5 sm:px-3 py-1.5 text-left text-xs sm:text-sm text-[#94A3B8] transition-colors hover:border-[#373E4D] focus:border-[#FF5500]"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#475569]" />
            <span className="truncate sm:hidden">Search...</span>
            <span className="hidden sm:inline truncate">
              {isDeliverables
                ? 'Search specifications, tasks, modules...'
                : isGapRadar
                  ? 'Search scope, requirements, gaps...'
                  : 'Search requirements, questions, specs...'}
            </span>
          </span>
          <kbd className="hidden sm:inline-flex shrink-0 items-center rounded border border-[#242A35] bg-[#0A0C10] px-1.5 py-0.5 font-mono text-[11px] text-[#94A3B8]">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="relative hidden md:block">
          <Globe className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <select
            aria-label="Active project"
            value={activeProject.id}
            onChange={(e) => {
              setActiveProjectId(e.target.value);
              const next = projects.find((p) => p.id === e.target.value);
              if (next) notify(`Switched project to ${next.slug}`);
            }}
            className="appearance-none rounded-md border border-[#242A35] bg-[#14171E] py-1.5 pl-8 pr-7 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-[#373E4D] focus:border-[#FF5500] focus:outline-none"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#14171E] text-[#F8FAFC]">
                {p.slug}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
        </div>

        <div className="hidden xl:inline-flex items-center gap-2 rounded-md border border-[#242A35] bg-[#14171E] px-2.5 py-1 text-xs font-medium text-[#94A3B8]">
          <span
            className={`h-2 w-2 rounded-full ${
              isDeliverables || isGapRadar ? 'bg-[#10B981]' : 'bg-[#FF5500]'
            }`}
          />
          <span className="text-[#F8FAFC]">
            {analyzing
              ? 'Running Engine…'
              : isDeliverables
                ? 'Spec Finalized'
                : isGapRadar
                  ? 'Scope Audited'
                  : 'Analyzing Scope'}
          </span>
        </div>

        <div
          title="Rohit Pandey"
          className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full border border-[#242A35] bg-[#14171E] text-xs font-semibold text-[#F8FAFC]"
        >
          RP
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
