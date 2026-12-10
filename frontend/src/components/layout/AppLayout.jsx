import { useMemo, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Check, Copy, Download, GitBranch, Search, Share2 } from 'lucide-react';
import Sidebar from './Sidebar.jsx';
import TopBar from './TopBar.jsx';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { useScope } from '../../context/ScopeContext.jsx';

export default function AppLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();

  const {
    commandOpen,
    setCommandOpen,
    exportOpen,
    setExportOpen,
    questions,
    gaps,
    markdownSpec,
    activeProject,
    milestones,
    serverHealth,
    saveShareableDraft,
    toast,
    notify,
  } = useScope();

  const searchEntries = useMemo(() => {
    const routes = [
      { id: 'nav-home', title: 'Landing Page', kind: 'ROUTE', to: '/' },
      { id: 'nav-dash', title: 'Dashboard Overview', kind: 'ROUTE', to: '/dashboard' },
      { id: 'nav-intake', title: 'Requirement Intake & Clarification', kind: 'ROUTE', to: '/intake' },
      { id: 'nav-q', title: 'Clarifying Questions Queue', kind: 'ROUTE', to: '/questions' },
      { id: 'nav-gap', title: 'Scope Gap Radar & Risk Matrix', kind: 'ROUTE', to: '/gap-radar' },
      { id: 'nav-deliv', title: 'Deliverable Forge & Project Specs', kind: 'ROUTE', to: '/deliverables' },
      { id: 'nav-int', title: 'Integrations', kind: 'ROUTE', to: '/integrations' },
      { id: 'nav-set', title: 'Settings', kind: 'ROUTE', to: '/settings' },
    ];
    const qEntries = questions.map((q) => ({
      id: q.id,
      title: `${q.title}: ${q.prompt}`,
      kind: q.status === 'resolved' ? 'RESOLVED' : 'PENDING',
      to: '/intake',
    }));
    const gEntries = gaps.map((g) => ({
      id: g.id,
      title: g.title,
      kind: g.status === 'resolved' ? 'RESOLVED' : `${g.risk.toUpperCase()} RISK`,
      to: '/gap-radar',
    }));
    const q = query.trim().toLowerCase();
    const all = [...routes, ...qEntries, ...gEntries];
    return q
      ? all.filter((item) => item.title.toLowerCase().includes(q) || item.kind.toLowerCase().includes(q))
      : all.slice(0, 10);
  }, [query, questions, gaps]);

  const downloadMarkdown = () => {
    const blob = new Blob([markdownSpec], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clearscope_project_spec.md';
    a.click();
    URL.revokeObjectURL(url);
    notify('Downloaded clearscope_project_spec.md');
  };

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdownSpec);
      setCopied(true);
      notify('Markdown specification copied');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Copy failed. Use Download PRD instead.');
    }
  };

  const totalTasks = milestones.reduce((sum, m) => sum + m.tasks.length, 0);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#0B0D10] font-sans text-[#F3F4F6]">
      <Sidebar mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        <TopBar onOpenMobileNav={() => setMobileNavOpen(true)} />
        <main className="flex-1 overflow-y-auto scroll-pt-6 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      {/* Command Palette (⌘K) */}
      <Modal
        open={commandOpen}
        onClose={() => {
          setCommandOpen(false);
          setQuery('');
        }}
        title="Command Index"
        subtitle="Jump to any view, question, or scope gap"
      >
        <div className="border-b border-[#22262E] px-4 py-3">
          <div className="flex items-center gap-2 rounded-[4px] border border-[#22262E] bg-[#161A20] px-3 py-2 focus-within:border-[#323844]">
            <Search className="h-4 w-4 text-[#6B7280]" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter routes, questions, gaps..."
              className="w-full bg-transparent text-sm text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none"
            />
          </div>
        </div>
        <div className="max-h-80 overflow-y-auto divide-y divide-[#22262E]">
          {searchEntries.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-[#9CA3AF]">No matching entries.</div>
          ) : (
            searchEntries.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  navigate(item.to);
                  setCommandOpen(false);
                  setQuery('');
                }}
                className="flex w-full items-center justify-between gap-3 px-5 py-2.5 text-left text-sm transition-colors hover:bg-[#161A20]"
              >
                <span className="truncate text-[#F3F4F6]">{item.title}</span>
                <span className="shrink-0 font-mono text-[11px] text-[#6B7280]">{item.kind}</span>
              </button>
            ))
          )}
        </div>
      </Modal>

      {/* Export PRD & GitHub Sync Modal */}
      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export PRD & Sync Deliverables"
        subtitle={`${activeProject.repo} · ${totalTasks} tasks / ${milestones.length} milestones`}
        maxWidth="max-w-2xl"
      >
        <div className="p-5 space-y-4">
          <div className="rounded-[4px] border border-[#22262E] bg-[#161A20] p-4 max-h-64 overflow-y-auto">
            <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#9CA3AF]">
              <code>{markdownSpec}</code>
            </pre>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" size="sm" onClick={downloadMarkdown}>
                <Download className="h-3.5 w-3.5" />
                Download PRD (.md)
              </Button>
              <Button variant="secondary" size="sm" onClick={copyMarkdown}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Markdown'}
              </Button>
              {serverHealth.drafts && (
                <Button variant="secondary" size="sm" onClick={saveShareableDraft}>
                  <Share2 className="h-3.5 w-3.5" />
                  Save Draft
                </Button>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setExportOpen(false);
                navigate('/deliverables');
                notify(`Prepared ${totalTasks} issues for ${activeProject.repo}`);
              }}
            >
              <GitBranch className="h-3.5 w-3.5" />
              Open Deliverable Forge
            </Button>
          </div>
        </div>
      </Modal>

      {/* Quiet Monospaced Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-[4px] border border-[#323844] bg-[#111418] px-4 py-2 font-mono text-xs text-[#F3F4F6]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
