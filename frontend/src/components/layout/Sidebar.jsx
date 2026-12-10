import { Link, NavLink } from 'react-router-dom';
import {
  AlertCircle,
  FileText,
  HelpCircle,
  Inbox,
  ListChecks,
  Plug,
  Settings,
  X,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo.jsx';
import { useScope } from '../../context/ScopeContext.jsx';
import { cn } from '../../lib/utils.js';

export default function Sidebar({ mobileOpen, onClose }) {
  const { questions, projects, activeProject, setActiveProjectId, serverHealth } = useScope();
  const pendingQuestions = questions.filter((q) => q.status !== 'resolved').length;

  const navItems = [
    { to: '/dashboard', label: 'Inbox', icon: Inbox },
    { to: '/intake', label: 'Requests', icon: ListChecks },
    {
      to: '/questions',
      label: 'Questions',
      icon: HelpCircle,
      count: pendingQuestions,
    },
    { to: '/gap-radar', label: 'Missing Details', icon: AlertCircle },
    { to: '/deliverables', label: 'Briefs', icon: FileText },
    { to: '/integrations', label: 'Connections', icon: Plug },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const navContent = (
    <aside className="flex h-full w-64 flex-col border-r border-[#222831] bg-[#12161B]">
      <div className="flex h-16 items-center justify-between border-b border-[#222831] px-4">
        <Link to="/" onClick={onClose} className="min-w-0">
          <BrandLogo />
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-[8px] p-1.5 text-[#9AA4B2] hover:bg-[#181D24] hover:text-[#F2F4F7] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="border-b border-[#222831] px-3.5 py-3 md:hidden">
        <label htmlFor="mobile-project-select" className="block text-xs font-medium text-[#9AA4B2] mb-1.5">
          Client Request
        </label>
        <select
          id="mobile-project-select"
          value={activeProject.id}
          onChange={(e) => setActiveProjectId(e.target.value)}
          className="w-full rounded-[8px] border border-[#222831] bg-[#181D24] px-3 py-2 text-xs text-[#F2F4F7] focus:border-[#6EC4B4] focus:outline-none"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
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
                    ? 'bg-[#6EC4B4]/12 text-[#F2F4F7]'
                    : 'text-[#9AA4B2] hover:bg-[#181D24] hover:text-[#F2F4F7]'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors',
                        isActive ? 'text-[#6EC4B4]' : 'text-[#6B7584] group-hover:text-[#9AA4B2]'
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && item.count > 0 && (
                    <span className="rounded-full bg-[#181D24] border border-[#222831] px-2 py-0.5 text-[11px] font-medium text-[#9AA4B2]">
                      {item.count}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Quiet System Status matching reference */}
      <div className="border-t border-[#222831] p-4">
        <div className="flex items-start gap-2.5">
          <span
            className={cn(
              'mt-1.5 h-2 w-2 shrink-0 rounded-full',
              serverHealth.ok ? 'bg-[#34D399]' : 'bg-[#6EC4B4]'
            )}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#F2F4F7]">
              {serverHealth.ok ? 'System Online' : 'Workspace Ready'}
            </div>
            <div className="mt-0.5 text-[11px] text-[#6B7584]">
              {serverHealth.ok ? 'All systems operational' : 'Interactive demo ready'}
            </div>
          </div>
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
