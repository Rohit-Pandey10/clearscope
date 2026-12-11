import { useLocation } from 'react-router-dom';
import { Menu, Search, Share2 } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { useScope } from '../../context/ScopeContext.jsx';

export default function TopBar({ onOpenMobileNav }) {
  const { pathname } = useLocation();
  const { requestTitle, analyzing, setCommandOpen, setExportOpen } = useScope();

  const isDeliverables = pathname.startsWith('/deliverables');

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#2B2B2B] bg-[#0A0A0A] px-4 sm:px-6">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#2B2B2B] bg-[#131313] text-[#A39E96] hover:border-[#3D3D3D] hover:text-[#F3EFE8] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="flex w-full max-w-md min-w-0 items-center justify-between gap-2 rounded-[8px] border border-[#2B2B2B] bg-[#131313] px-3 py-2 text-left text-xs sm:text-sm text-[#757068] transition-colors hover:border-[#3D3D3D] hover:text-[#A39E96]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#757068]" />
            <span className="truncate sm:hidden">Search...</span>
            <span className="hidden sm:inline truncate">
              Search pages, questions, or baseline areas...
            </span>
          </span>
          <kbd className="hidden sm:inline-flex shrink-0 items-center rounded-[5px] border border-[#2B2B2B] bg-[#0A0A0A] px-1.5 py-0.5 text-[11px] text-[#A39E96]">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {analyzing ? (
          <span className="hidden md:inline text-xs text-[#FF6A1A]">Reading request...</span>
        ) : (
          <span className="hidden md:inline max-w-[220px] truncate text-xs text-[#A39E96]">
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
