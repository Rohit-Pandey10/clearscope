import { NavLink } from 'react-router-dom';
import {
  AlertCircle,
  FileText,
  HelpCircle,
  Inbox,
  ListChecks,
  Settings,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useScope } from '../../context/ScopeContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { cn } from '../../lib/utils.js';

export default function Sidebar({ open, onClose }) {
  const { analysisResult, questions } = useScope();
  const { authenticated, user } = useAuth();
  const pendingQuestions = analysisResult
    ? questions.filter((q) => q.status !== 'resolved').length
    : 0;

  const navItems = [
    { to: '/dashboard', label: 'Overview', icon: Inbox },
    { to: '/intake', label: 'Analyse', icon: ListChecks },
    {
      to: '/questions',
      label: 'Questions',
      icon: HelpCircle,
      count: pendingQuestions,
    },
    { to: '/gap-radar', label: 'Baseline Coverage', icon: AlertCircle },
    { to: '/deliverables', label: 'Brief', icon: FileText },
    { to: '/integrations', label: 'Export & Sharing', icon: Share2 },
    { to: '/auth', label: authenticated ? 'Account' : 'Sign in', icon: ShieldCheck },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const handleItemClick = () => {
    if (window.innerWidth < 1024) onClose?.();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/65 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Floating Glass Sidebar */}
      <aside
        aria-label="Floating workspace sidebar"
        aria-hidden={!open}
        data-open={open ? 'true' : 'false'}
        className={cn(
          'workspace-glass fixed left-4 top-20 bottom-4 z-40 flex w-60 flex-col rounded-[14px] border border-white/[0.1] transition-[transform,opacity,visibility] duration-200 ease-out',
          open
            ? 'translate-x-0 opacity-100 visible pointer-events-auto'
            : '-translate-x-[calc(100%+2rem)] opacity-0 invisible pointer-events-none'
        )}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
          <span className="font-fragment text-[11px] uppercase tracking-wider text-[#A39E96]">
            Workspace
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Hide sidebar"
            className="rounded-[6px] p-1 text-[#A39E96] transition-colors hover:bg-white/[0.07] hover:text-[#F5F5F5]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 space-y-1 px-2.5 py-3 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={handleItemClick}
                className={({ isActive }) =>
                  cn(
                    'group flex items-center justify-between gap-2 rounded-[8px] px-3 py-2.5 text-sm font-medium transition-colors duration-150',
                    isActive
                      ? 'bg-[#F07030]/15 text-[#F5F5F5] border border-[#F07030]/40'
                      : 'text-[#A39E96] hover:bg-white/[0.05] hover:text-[#F5F5F5] border border-transparent'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0 transition-colors',
                          isActive ? 'text-[#F07030]' : 'text-[#757068] group-hover:text-[#A39E96]'
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.count !== undefined && item.count > 0 && (
                      <span className="font-fragment text-xs font-semibold text-[#F07030]">
                        {item.count}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Session footer */}
        <div className="border-t border-white/[0.08] px-4 py-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate text-[#F3EFE8]">
              {authenticated && user ? user.name || user.email : 'Guest mode'}
            </span>
            <span className="shrink-0 text-[11px] text-[#757068]">
              {authenticated ? 'Synced' : 'Browser only'}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
