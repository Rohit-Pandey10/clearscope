import { useLocation } from 'react-router-dom';
import { Menu, Search, Share2 } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { useScope } from '../../context/ScopeContext.jsx';

export default function TopBar({ onOpenMobileNav }) {
  const { pathname } = useLocation();
  const { requestTitle, analyzing, setCommandOpen, setExportOpen } = useScope();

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
              Search pages, questions, or baseline areas...
            </span>
          </span>
          <kbd className="hidden sm:inline-flex shrink-0 items-center rounded-[5px] border border-[#222831] bg-[#0B0E11] px-1.5 py-0.5 text-[11px] text-[#9AA4B2]">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {analyzing ? (
          <span className="hidden md:inline text-xs text-[#9AA4B2]">Reading request...</span>
        ) : (
          <span className="hidden md:inline max-w-[220px] truncate text-xs text-[#9AA4B2]">
            {requestTitle}
          </span>
        )}

        <Button
          variant="primary"
          size="sm"
          onClick={() => setExportOpen(true)}
          className="px-3 sm:px-4 py-2 text-xs sm:text-sm"
        >
          <Share2 className="h-3.5 w-3.5 shrink-0" />
          <span className="sm:hidden">{isDeliverables ? 'Share' : 'Export'}</span>
          <span className="hidden sm:inline">
            {isDeliverables ? 'Share Brief' : 'Export Brief'}
          </span>
        </Button>
      </div>
    </header>
  );
}
