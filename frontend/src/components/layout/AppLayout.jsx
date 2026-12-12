import { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Check, Copy, Download, FileText, Search, Share2 } from 'lucide-react';
import Sidebar from './Sidebar.jsx';
import TopBar from './TopBar.jsx';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { useScope } from '../../context/ScopeContext.jsx';

const PAGE_TITLES = [
  ['/dashboard', 'Overview — ClearScope'],
  ['/intake', 'Analyse Request — ClearScope'],
  ['/questions', 'Questions — ClearScope'],
  ['/gap-radar', 'Baseline Coverage — ClearScope'],
  ['/deliverables', 'Project Brief — ClearScope'],
  ['/integrations', 'Export & Sharing — ClearScope'],
  ['/auth', 'Sign in — ClearScope'],
  ['/settings', 'Settings — ClearScope'],
];

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false
  );
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setSidebarOpen(false);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const {
    analysisResult,
    commandOpen,
    setCommandOpen,
    exportOpen,
    setExportOpen,
    questions,
    gaps,
    markdownSpec,
    requestTitle,
    checklist,
    serverHealth,
    saveShareableDraft,
    toast,
    notify,
  } = useScope();

  useEffect(() => {
    const match = PAGE_TITLES.find(([prefix]) => pathname.startsWith(prefix));
    document.title = match ? match[1] : 'ClearScope';
  }, [pathname]);

  const searchEntries = useMemo(() => {
    const routes = [
      { id: 'nav-home', title: 'Home', kind: 'Page', to: '/' },
      { id: 'nav-dash', title: 'Overview', kind: 'Page', to: '/dashboard' },
      { id: 'nav-intake', title: 'Analyse Request', kind: 'Page', to: '/intake' },
      { id: 'nav-q', title: 'Questions to Clarify', kind: 'Page', to: '/questions' },
      { id: 'nav-gap', title: 'Baseline Coverage', kind: 'Page', to: '/gap-radar' },
      { id: 'nav-deliv', title: 'Project Brief', kind: 'Page', to: '/deliverables' },
      { id: 'nav-int', title: 'Export & Sharing', kind: 'Page', to: '/integrations' },
      { id: 'nav-auth', title: 'Sign in / Guest mode', kind: 'Page', to: '/auth' },
      { id: 'nav-set', title: 'Settings', kind: 'Page', to: '/settings' },
    ];
    const qEntries = analysisResult
      ? questions.map((q) => ({
          id: q.id,
          title: `${q.title}: ${q.prompt}`,
          kind: q.status === 'resolved' ? 'Answered' : 'Open',
          to: '/intake',
        }))
      : [];
    const gEntries = analysisResult
      ? gaps.map((g) => ({
          id: g.id,
          title: g.title,
          kind: g.status === 'resolved' ? 'Covered' : g.baselineStatus === 'unclear' ? 'Unclear' : 'Missing',
          to: '/gap-radar',
        }))
      : [];
    const q = query.trim().toLowerCase();
    const all = [...routes, ...qEntries, ...gEntries];
    return q
      ? all.filter((item) => item.title.toLowerCase().includes(q) || item.kind.toLowerCase().includes(q))
      : all.slice(0, 10);
  }, [query, questions, gaps, analysisResult]);

  const downloadMarkdown = () => {
    if (!markdownSpec) return;
    const blob = new Blob([markdownSpec], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clearscope_project_brief.md';
    a.click();
    URL.revokeObjectURL(url);
    notify('Downloaded project brief');
  };

  const copyMarkdown = async () => {
    if (!markdownSpec) return;
    try {
      await navigator.clipboard.writeText(markdownSpec);
      setCopied(true);
      notify('Brief copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Copy failed. Try downloading instead.');
    }
  };

  return (
    <div className="relative flex min-h-dvh w-full flex-col overflow-x-clip bg-[#0A0A0A] font-sans text-[#F5F5F5]">
      {/* Warm ambient glow */}
      <div
        className="fixed top-0 left-1/2 -translate-x-1/2 w-[780px] h-[540px] workspace-ambient-glow pointer-events-none z-0"
        aria-hidden="true"
      />

      <TopBar
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
      />

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main
        className={`relative z-10 flex-1 scroll-pt-6 p-4 sm:p-6 lg:py-8 lg:pr-8 transition-[padding] duration-200 ease-out ${
          sidebarOpen ? 'lg:pl-[280px]' : 'lg:pl-8'
        }`}
      >
        <Outlet />
      </main>

      {/* Quick Search (⌘K) */}
      <Modal
        open={commandOpen}
        onClose={() => {
          setCommandOpen(false);
          setQuery('');
        }}
        title="Quick Search"
        subtitle="Jump to any page, question, or baseline area"
      >
        <div className="border-b border-[#2B2B2B] px-4 py-3">
          <div className="flex items-center gap-2 rounded-[8px] border border-[#2B2B2B] bg-[#1C1C1C] px-3 py-2 focus-within:border-[#FF6A1A]">
            <Search className="h-4 w-4 text-[#757068]" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search pages, questions, baseline areas..."
              className="w-full bg-transparent text-sm text-[#F3EFE8] placeholder:text-[#757068] focus:outline-none"
            />
          </div>
        </div>
        <div className="max-h-80 overflow-y-auto divide-y divide-[#2B2B2B]">
          {searchEntries.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-[#A39E96]">No matching items found.</div>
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
                className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left text-sm transition-colors hover:bg-[#1C1C1C]"
              >
                <span className="min-w-0 truncate text-[#F3EFE8]">{item.title}</span>
                <span className="shrink-0 text-xs text-[#757068]">{item.kind}</span>
              </button>
            ))
          )}
        </div>
      </Modal>

      {/* Export Brief Modal */}
      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export Brief"
        subtitle={
          analysisResult
            ? `${requestTitle} · ${checklist.length} checklist items`
            : 'Analyse a request first'
        }
        maxWidth="max-w-2xl"
      >
        {!analysisResult ? (
          <div className="p-6 text-center space-y-4">
            <p className="text-sm text-[#A39E96]">
              Analyse a client request first to generate an exportable project brief.
            </p>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setExportOpen(false);
                navigate('/intake');
              }}
            >
              Analyse a request
            </Button>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <div className="rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C] p-4 max-h-64 overflow-y-auto">
              <pre className="whitespace-pre-wrap break-words text-xs leading-relaxed text-[#A39E96] font-sans">
                {markdownSpec}
              </pre>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary" size="sm" onClick={downloadMarkdown}>
                  <Download className="h-3.5 w-3.5" />
                  Download Brief
                </Button>
                <Button variant="secondary" size="sm" onClick={copyMarkdown}>
                  {copied ? <Check className="h-3.5 w-3.5 text-[#FF6A1A]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy Brief'}
                </Button>
                {serverHealth.drafts && (
                  <Button variant="secondary" size="sm" onClick={saveShareableDraft}>
                    <Share2 className="h-3.5 w-3.5" />
                    Copy Share Link
                  </Button>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setExportOpen(false);
                  navigate('/deliverables');
                }}
              >
                <FileText className="h-3.5 w-3.5" />
                Open Project Brief
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-[calc(100vw-2.5rem)] rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C] px-4 py-2.5 text-xs font-medium text-[#F3EFE8] shadow-lg break-words"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
