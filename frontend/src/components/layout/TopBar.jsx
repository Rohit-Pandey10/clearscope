import { useLocation } from 'react-router-dom';
import { ChevronDown, FolderOpen, Menu, Search, Share2 } from 'lucide-react';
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

  const isDeliverables = pathname.startsWith('/deliverables');

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#222831] bg-[#0B0E11] px-4 sm:px-6">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#222831] bg-[#12161B] text-[#9AA4B2] hover:border-[#303844] hover:text-[#F2F4F7] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="flex w-full max-w-md min-w-0 items-center justify-between gap-2 rounded-[8px] border border-[#222831] bg-[#12161B] px-3 py-2 text-left text-xs sm:text-sm text-[#6B7584] transition-colors hover:border-[#303844] hover:text-[#9AA4B2]"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#6B7584]" />
            <span className="truncate sm:hidden">Search...</span>
            <span className="hidden sm:inline truncate">
              Search requests, findings, or briefs...
            </span>
          </span>
          <kbd className="hidden sm:inline-flex shrink-0 items-center rounded-[5px] border border-[#222831] bg-[#0B0E11] px-1.5 py-0.5 text-[11px] text-[#9AA4B2]">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {analyzing && (
          <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-[#6EC4B4]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#6EC4B4] animate-pulse" />
            Reading request...
          </span>
        )}

        <div className="relative hidden md:block">
          <FolderOpen className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7584]" />
          <select
            aria-label="Active request"
            value={activeProject.id}
            onChange={(e) => {
              setActiveProjectId(e.target.value);
              const next = projects.find((p) => p.id === e.target.value);
              if (next) notify(`Switched to ${next.name}`);
            }}
            className="appearance-none rounded-[8px] border border-[#222831] bg-[#12161B] py-2 pl-8 pr-8 text-xs font-medium text-[#F2F4F7] transition-colors hover:border-[#303844] focus:border-[#6EC4B4] focus:outline-none"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#12161B] text-[#F2F4F7]">
                {p.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7584]" />
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setExportOpen(true)}
          className="px-3 sm:px-4 py-2 text-xs sm:text-sm"
        >
          <Share2 className="h-3.5 w-3.5 shrink-0" />
          <span className="sm:hidden">{isDeliverables ? 'Share' : 'Export'}</span>
          <span className="hidden sm:inline">
            {isDeliverables ? 'Share Report' : 'Export Brief'}
          </span>
        </Button>
      </div>
    </header>
  );
}
