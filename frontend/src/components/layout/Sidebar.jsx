import { Link, NavLink } from 'react-router-dom';
import {
  AlertCircle,
  FileText,
  HelpCircle,
  Inbox,
  ListChecks,
  Settings,
  Share2,
  X,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo.jsx';
import { useScope } from '../../context/ScopeContext.jsx';
import { cn } from '../../lib/utils.js';

export default function Sidebar({ mobileOpen, onClose }) {
  const { questions, serverHealth } = useScope();
  const pendingQuestions = questions.filter((q) => q.status !== 'resolved').length;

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
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const navContent = (
    <aside className="flex h-full w-60 flex-col border-r border-[#2B2B2B] bg-[#131313]">
      <div className="flex h-16 items-center justify-between border-b border-[#2B2B2B] px-4">
        <Link to="/" onClick={onClose} className="min-w-0">
          <BrandLogo />
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-[8px] p-1.5 text-[#A39E96] hover:bg-[#1C1C1C] hover:text-[#F3EFE8] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'group flex items-center justify-between gap-2 rounded-[8px] px-3 py-2.5 text-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'bg-[#FF6A1A]/12 text-[#F3EFE8] border-l-2 border-[#FF6A1A]'
                    : 'text-[#A39E96] hover:bg-[#1C1C1C] hover:text-[#F3EFE8] border-l-2 border-transparent'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors',
                        isActive ? 'text-[#FF6A1A]' : 'text-[#757068] group-hover:text-[#A39E96]'
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && item.count > 0 && (
                    <span className="text-xs font-semibold text-[#FF6A1A]">{item.count}</span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Consistent server status */}
      <div className="border-t border-[#2B2B2B] p-4">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'h-1.5 w-1.5 shrink-0 rounded-full',
              serverHealth.ok ? 'bg-[#FF6A1A]' : 'bg-[#757068]'
            )}
            aria-hidden="true"
          />
          <span className="text-xs text-[#A39E96]">
            {serverHealth.ok ? 'Backend online' : 'Backend offline'}
          </span>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{navContent}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
