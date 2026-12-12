import { Link, useLocation } from 'react-router-dom';
import { PanelLeft, PanelLeftClose, Search, Share2 } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { useScope } from '../../context/ScopeContext.jsx';

function getShortcutLabel() {
  const platform =
    globalThis.navigator?.userAgentData?.platform ||
    globalThis.navigator?.platform ||
    globalThis.navigator?.userAgent ||
    '';
  return /mac/i.test(platform) && !/iphone|ipad|ipod/i.test(platform) ? '⌘K' : 'Ctrl+K';
}

export default function TopBar({ sidebarOpen, onToggleSidebar }) {
  const { pathname } = useLocation();
  const { requestTitle, analyzing, setCommandOpen, setExportOpen } = useScope();

  const isDeliverables = pathname.startsWith('/deliverables');
  const shortcut = getShortcutLabel();

  return (
    <header className="sticky top-0 z-30 h-16 shrink-0 border-b border-white/[0.08] bg-[#0A0A0A]/80 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Single floating-sidebar toggle + Front-page ClearScope brand lockup */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            aria-expanded={sidebarOpen}
            title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-white/[0.1] bg-[#141414]/85 text-[#A39E96] transition-colors hover:border-[#F07030]/60 hover:text-[#F5F5F5]"
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4 text-[#F07030]" />
            ) : (
              <PanelLeft className="h-4 w-4" />
            )}
          </button>

          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <span
              className="w-2.5 h-2.5 rounded-sm bg-[#F07030] inline-block shadow-[0_0_12px_rgba(240,112,48,0.65)]"
              aria-hidden="true"
            />
            <span className="font-headline text-[15px] font-semibold tracking-tight text-[#F5F5F5]">
              ClearScope
            </span>
          </Link>

          <span className="hidden xl:inline font-fragment text-[11px] text-[#757068] truncate ml-1">
            Every requirement traced to the words that started it.
          </span>
        </div>

        {/* Center: Glassy Quick Search */}
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="hidden md:flex w-full max-w-sm min-w-0 items-center justify-between gap-2 rounded-[8px] border border-white/[0.08] bg-[#141414]/80 px-3 py-1.5 text-left text-xs text-[#757068] backdrop-blur-md transition-colors hover:border-white/[0.18] hover:text-[#A39E96]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#757068]" />
            <span className="truncate">Search pages, questions, or baseline areas...</span>
          </span>
          <kbd className="inline-flex shrink-0 items-center rounded-[5px] border border-white/[0.1] bg-[#0A0A0A]/90 px-1.5 py-0.5 text-[11px] text-[#A39E96]">
            {shortcut}
          </kbd>
        </button>

        {/* Right: Active status + Export CTA */}
        <div className="flex items-center gap-3 shrink-0">
          {analyzing ? (
            <span className="hidden lg:inline text-xs text-[#F07030]">Reading request...</span>
          ) : (
            <span className="hidden lg:inline max-w-[180px] truncate text-xs text-[#A39E96]">
              {requestTitle}
            </span>
          )}

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Quick search"
            className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-[8px] border border-white/[0.1] bg-[#141414]/85 text-[#A39E96] hover:text-[#F5F5F5]"
          >
            <Search className="h-4 w-4" />
          </button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setExportOpen(true)}
            className="px-3.5 sm:px-4 py-2 text-xs sm:text-sm"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">{isDeliverables ? 'Share' : 'Export'}</span>
            <span className="hidden sm:inline">
              {isDeliverables ? 'Share Brief' : 'Export Brief'}
            </span>
          </Button>
        </div>
      </div>
    </header>
  );
}
