import { Link, NavLink } from 'react-router-dom';
import {
  FileCode2,
  GitBranch,
  LayoutDashboard,
  MessageSquareMore,
  Plug,
  Radar,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo.jsx';
import { useScope } from '../../context/ScopeContext.jsx';
import { cn } from '../../lib/utils.js';

export default function Sidebar({ mobileOpen, onClose }) {
  const { questions, projects, activeProject, setActiveProjectId } = useScope();
  const displayQuestionBadge = questions.length;

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/intake', label: 'Requirement Intake', icon: SlidersHorizontal },
    {
      to: '/questions',
      label: 'Clarifying Questions',
      icon: MessageSquareMore,
      badge: displayQuestionBadge > 0 ? displayQuestionBadge : null,
    },
    { to: '/gap-radar', label: 'Scope Gap Radar', icon: Radar },
    { to: '/deliverables', label: 'Deliverables', icon: FileCode2 },
    { to: '/integrations', label: 'Integrations', icon: Plug },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const navContent = (
    <aside className="flex h-full w-64 flex-col border-r border-[#242A35] bg-[#0A0C10]">
      <div className="flex items-center justify-between border-b border-[#242A35] px-4 py-4">
        <Link to="/" onClick={onClose} className="min-w-0">
          <BrandLogo />
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded p-1 text-[#94A3B8] hover:bg-[#14171E] hover:text-[#F8FAFC] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="border-b border-[#242A35] px-3 py-2.5 md:hidden">
        <label htmlFor="mobile-project-select" className="block text-[11px] text-[#94A3B8] mb-1">
          Project
        </label>
        <select
          id="mobile-project-select"
          value={activeProject.id}
          onChange={(e) => setActiveProjectId(e.target.value)}
          className="w-full rounded-md border border-[#242A35] bg-[#14171E] px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:border-[#FF5500] focus:outline-none"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.slug}
            </option>
          ))}
        </select>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 space-y-1 px-2.5 py-4 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'group flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 border-l-2',
                  isActive
                    ? 'border-[#FF5500] bg-[#14171E] text-[#F8FAFC]'
                    : 'border-transparent text-[#94A3B8] hover:bg-[#14171E]/60 hover:text-[#F8FAFC]'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors',
                        isActive ? 'text-[#FF5500]' : 'text-[#94A3B8] group-hover:text-[#F8FAFC]'
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge !== null && (
                    <span className="rounded-full bg-[#FF5500]/10 px-1.5 py-0.5 text-xs font-medium tabular-nums text-[#FF5500]">
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-[#242A35] p-3">
        <a
          href="https://github.com/Rohit-Pandey10/clearscope"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2.5 rounded-md border border-[#242A35] bg-[#14171E] px-3 py-2 text-xs text-[#94A3B8] transition-colors hover:border-[#373E4D] hover:text-[#F8FAFC]"
        >
          <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
          <div className="min-w-0">
            <div className="text-[11px] text-[#94A3B8]">GitHub</div>
            <div className="truncate text-xs font-medium text-[#F8FAFC]">Rohit-Pandey10/clearscope</div>
          </div>
        </a>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{navContent}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={onClose} aria-hidden="true" />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
