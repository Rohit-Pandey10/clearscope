import { Link, useLocation } from 'react-router-dom';
import { LogIn, PanelLeft, PanelLeftClose, Search, Share2 } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { useScope } from '../../context/ScopeContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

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
  const { analysisResult, requestTitle, analyzing, setCommandOpen, setExportOpen } = useScope();
  const { authenticated, user } = useAuth();

  const isDeliverables = pathname.startsWith('/deliverables');
  const isAuthPage = pathname.startsWith('/auth');
  const shortcut = getShortcutLabel();
  const displayName = user?.name ? user.name.split(' ')[0] : user?.email?.split('@')[0] || 'Account';

  return (
    <header className="sticky top-0 z-30 h-16 shrink-0 border-b border-white/[0.08] bg-[#0A0A0A]/80 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6">
        {/* Left: Single floating-sidebar toggle + Front-page ClearScope brand lockup */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            aria-expanded={sidebarOpen}
            title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            className="inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-[8px] border border-white/[0.1] bg-[#141414]/85 text-[#A39E96] transition-colors hover:border-[#F07030]/60 hover:text-[#F5F5F5]"
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4 text-[#F07030]" />
            ) : (
              <PanelLeft className="h-4 w-4" />
            )}
          </button>

          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 shrink-0 group">
            <span
              className="w-2.5 h-2.5 rounded-sm bg-[#F07030] inline-block shadow-[0_0_12px_rgba(240,112,48,0.65)]"
              aria-hidden="true"
            />
            <span className="font-headline text-[14px] sm:text-[15px] font-semibold tracking-tight text-[#F5F5F5]">
              ClearScope
            </span>
          </Link>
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

        {/* Right: Active status + Auth CTA + Export CTA */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {analyzing ? (
            <span className="hidden lg:inline text-xs text-[#F07030]">Reading request...</span>
          ) : analysisResult && requestTitle ? (
            <span className="hidden xl:inline max-w-[160px] truncate text-xs text-[#A39E96]">
              {requestTitle}
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Quick search"
            className="inline-flex md:hidden h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-[8px] border border-white/[0.1] bg-[#141414]/85 text-[#A39E96] hover:text-[#F5F5F5]"
          >
            <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          <Link
            to="/auth"
            data-testid="topbar-auth-btn"
            className={`liquid-glass-btn inline-flex h-8 sm:h-9 items-center gap-1.5 sm:gap-2 rounded-full px-2.5 sm:px-3.5 text-xs font-medium whitespace-nowrap ${
              isAuthPage
                ? 'border-[#F07030]/60 text-[#F5F5F5]'
                : 'text-[#F3EFE8] hover:text-[#F5F5F5]'
            }`}
          >
            {authenticated && user ? (
              <>
                {user.picture ? (
                  <img
                    src={user.picture}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 rounded-full object-cover border border-white/20"
                  />
                ) : (
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.12] text-[11px] font-semibold text-[#F5F5F5]">
                    {displayName.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[96px] truncate">{displayName}</span>
              </>
            ) : (
              <>
                <LogIn className="h-3.5 w-3.5 shrink-0 text-[#F07030]" />
                <span>Sign in</span>
              </>
            )}
          </Link>

          <Button
            variant="primary"
            size="sm"
            disabled={!analysisResult}
            onClick={() => setExportOpen(true)}
            className="h-8 sm:h-9 px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm"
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
