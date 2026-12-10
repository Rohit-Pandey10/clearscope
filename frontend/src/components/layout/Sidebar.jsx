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

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/intake', label: 'Requirement Intake', icon: SlidersHorizontal },
    {
      to: '/questions',
      label: 'Clarifying Questions',
      icon: MessageSquareMore,
      count: questions.length,
    },
    { to: '/gap-radar', label: 'Scope Gap Radar', icon: Radar },
    { to: '/deliverables', label: 'Deliverables', icon: FileCode2 },
    { to: '/integrations', label: 'Integrations', icon: Plug },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const navContent = (
    <aside className="flex h-full w-64 flex-col border-r border-[#22262E] bg-[#111418]">
      <div className="flex h-14 items-center justify-between border-b border-[#22262E] px-4">
        <Link to="/" onClick={onClose} className="min-w-0">
          <BrandLogo />
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-[2px] p-1 text-[#9CA3AF] hover:bg-[#161A20] hover:text-[#F3F4F6] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="border-b border-[#22262E] px-3 py-2.5 md:hidden">
        <label htmlFor="mobile-project-select" className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[#6B7280] mb-1">
          Project
        </label>
        <select
          id="mobile-project-select"
          value={activeProject.id}
          onChange={(e) => setActiveProjectId(e.target.value)}
          className="w-full rounded-[4px] border border-[#22262E] bg-[#161A20] px-2.5 py-1.5 text-xs text-[#F3F4F6] focus:border-[#323844] focus:outline-none"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.slug}
            </option>
          ))}
        </select>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 space-y-0.5 px-2.5 py-3 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'group flex items-center justify-between gap-2 rounded-[4px] px-3 py-2 text-sm font-medium transition-colors duration-150 border-l-2',
                  isActive
                    ? 'border-[#F97316] bg-[#161A20] text-[#F3F4F6]'
                    : 'border-transparent text-[#9CA3AF] hover:bg-[#161A20]/60 hover:text-[#F3F4F6]'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors',
                        isActive ? 'text-[#F97316]' : 'text-[#6B7280] group-hover:text-[#9CA3AF]'
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && item.count > 0 && (
                    <span className="font-mono text-xs text-[#6B7280]">[{item.count}]</span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Single-source version & repository metadata */}
      <div className="border-t border-[#22262E] p-3">
        <a
          href="https://github.com/Rohit-Pandey10/clearscope"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2.5 rounded-[4px] border border-[#22262E] bg-[#0B0D10] px-3 py-2 text-xs text-[#9CA3AF] transition-colors hover:border-[#323844] hover:text-[#F3F4F6]"
        >
          <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
          <div className="min-w-0">
            <div className="font-mono text-[11px] text-[#6B7280]">v1.0.4 // REPO</div>
            <div className="truncate font-mono text-xs text-[#9CA3AF]">Rohit-Pandey10/clearscope</div>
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
          <div className="fixed inset-0 bg-black/80" onClick={onClose} aria-hidden="true" />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
