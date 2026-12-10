import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FileText,
  HelpCircle,
  History,
  Inbox,
  ListChecks,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { cn } from '../lib/utils.js';

const PREVIEW_REQUESTS = [
  {
    id: 'northstar',
    title: 'Website redesign for Northstar Studio',
    snippet: 'We need a modern website...',
    fullText: 'We need a modern website that can launch quickly and help us get more customers.',
    status: 'Analyzed',
    statusColor: 'emerald',
    time: '2m ago',
    segments: [
      { text: '“We need a ' },
      { text: 'modern', kind: 'unclear', hint: 'Needs a visual style or reference' },
      { text: ' ' },
      { text: 'website', kind: 'confirmed', hint: 'Confirmed deliverable: website' },
      { text: ' that can launch ' },
      { text: 'quickly', kind: 'unclear', hint: 'Needs a specific launch date' },
      { text: ' and help us get ' },
      { text: 'more customers', kind: 'unclear', hint: 'Needs a clear goal or action' },
      { text: '.”' },
    ],
    confirmedCount: '1 item',
    confirmedValue: 'Website',
    confirmedSource: 'Source: “We need a modern website...”',
    unclearCount: '3 items',
    unclearValue: 'Modern, Quickly, More customers',
    unclearSource: 'Source: “We need a modern website...”',
    missingCount: '3 items',
    missingValue: 'Target audience, Page count, Launch date',
    missingSource: 'No source evidence yet',
    questions: [
      'Who is the primary audience?',
      'Which pages are required for launch?',
    ],
  },
  {
    id: 'fitness',
    title: 'Mobile app for fitness brand',
    snippet: 'Build a mobile app for our...',
    fullText: 'Build a simple mobile app for our fitness studio with class booking and trainer profiles by next month.',
    status: 'Pending',
    statusColor: 'amber',
    time: '12m ago',
    segments: [
      { text: '“Build a ' },
      { text: 'simple', kind: 'unclear', hint: 'Needs exact screen & feature scope' },
      { text: ' ' },
      { text: 'mobile app', kind: 'confirmed', hint: 'Confirmed deliverable: mobile app' },
      { text: ' for our fitness studio with ' },
      { text: 'class booking', kind: 'confirmed', hint: 'Confirmed feature: class booking' },
      { text: ' and trainer profiles by ' },
      { text: 'next month', kind: 'unclear', hint: 'Needs an exact calendar date' },
      { text: '.”' },
    ],
    confirmedCount: '2 items',
    confirmedValue: 'Mobile app, Class booking',
    confirmedSource: 'Source: “...mobile app... class booking...”',
    unclearCount: '2 items',
    unclearValue: 'Simple, Next month',
    unclearSource: 'Source: “Build a simple mobile app...”',
    missingCount: '2 items',
    missingValue: 'iOS / Android choice, Budget range',
    missingSource: 'No source evidence yet',
    questions: [
      'Do you need iOS, Android, or both at launch?',
      'What exact launch date are you aiming for?',
    ],
  },
  {
    id: 'stripe',
    title: 'API integration with Stripe',
    snippet: 'Integrate Stripe for payments...',
    fullText: 'Integrate Stripe for monthly subscriptions and customer invoices on our checkout page.',
    status: 'Queued',
    statusColor: 'slate',
    time: '1h ago',
    segments: [
      { text: '“Integrate ' },
      { text: 'Stripe', kind: 'confirmed', hint: 'Confirmed payment provider' },
      { text: ' for ' },
      { text: 'monthly subscriptions', kind: 'confirmed', hint: 'Confirmed billing model' },
      { text: ' and customer invoices on our checkout page.”' },
    ],
    confirmedCount: '3 items',
    confirmedValue: 'Stripe, Subscriptions, Invoices',
    confirmedSource: 'Source: “Integrate Stripe for monthly...”',
    unclearCount: '1 item',
    unclearValue: 'Plan tiers & trial rules',
    unclearSource: 'Source: “...monthly subscriptions...”',
    missingCount: '2 items',
    missingValue: 'Tax / currency support, Timeline',
    missingSource: 'No source evidence yet',
    questions: [
      'Which currencies and subscription tiers do you need?',
      'Should failed payments trigger automatic retries?',
    ],
  },
  {
    id: 'analytics',
    title: 'Dashboard analytics update',
    snippet: 'Add new analytics to the...',
    fullText: 'Add weekly team activity summaries and CSV export to our client dashboard.',
    status: 'Analyzed',
    statusColor: 'emerald',
    time: '2h ago',
    segments: [
      { text: '“Add ' },
      { text: 'weekly team activity', kind: 'confirmed', hint: 'Confirmed report view' },
      { text: ' summaries and ' },
      { text: 'CSV export', kind: 'confirmed', hint: 'Confirmed export format' },
      { text: ' to our client dashboard.”' },
    ],
    confirmedCount: '2 items',
    confirmedValue: 'Activity summaries, CSV export',
    confirmedSource: 'Source: “...activity summaries and CSV export...”',
    unclearCount: '1 item',
    unclearValue: 'Activity metrics to include',
    unclearSource: 'Source: “...team activity summaries...”',
    missingCount: '2 items',
    missingValue: 'User permissions, Delivery date',
    missingSource: 'No source evidence yet',
    questions: [
      'Which team metrics matter most in the weekly summary?',
      'Who should have permission to export CSV files?',
    ],
  },
  {
    id: 'security',
    title: 'Security audit for platform',
    snippet: 'Conduct a security audit...',
    fullText: 'Conduct a quick security check before our public launch next quarter.',
    status: 'Queued',
    statusColor: 'slate',
    time: '3h ago',
    segments: [
      { text: '“Conduct a ' },
      { text: 'quick', kind: 'unclear', hint: 'Needs clear scope & depth' },
      { text: ' ' },
      { text: 'security check', kind: 'confirmed', hint: 'Confirmed deliverable: security review' },
      { text: ' before our public launch ' },
      { text: 'next quarter', kind: 'unclear', hint: 'Needs exact target date' },
      { text: '.”' },
    ],
    confirmedCount: '1 item',
    confirmedValue: 'Security review',
    confirmedSource: 'Source: “Conduct a quick security check...”',
    unclearCount: '2 items',
    unclearValue: 'Quick, Next quarter',
    unclearSource: 'Source: “...quick security check... next quarter”',
    missingCount: '3 items',
    missingValue: 'Compliance standard, Staging access, Sign-off owner',
    missingSource: 'No source evidence yet',
    questions: [
      'Are there specific compliance rules (e.g. SOC 2 or GDPR) to check against?',
      'Who will sign off on fixes before launch?',
    ],
  },
];

function StatusDot({ color }) {
  const dotClass =
    color === 'emerald'
      ? 'bg-[#34D399]'
      : color === 'amber'
        ? 'bg-[#F59E0B]'
        : 'bg-[#6B7584]';
  return <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', dotClass)} aria-hidden="true" />;
}

export default function LandingPage() {
  const navigate = useNavigate();
  const { setBrief, runLiveAnalysis } = useScope();

  const [selectedId, setSelectedId] = useState(PREVIEW_REQUESTS[0].id);
  const [demoModalOpen, setDemoModalOpen] = useState(false);

  const selected = PREVIEW_REQUESTS.find((r) => r.id === selectedId) ?? PREVIEW_REQUESTS[0];

  const handleAnalyseRequest = async (textToLoad) => {
    const briefText = textToLoad || selected.fullText;
    setBrief(briefText);
    navigate('/intake');
    if (briefText.trim()) {
      await runLiveAnalysis(briefText);
    }
  };

  return (
    <div className="min-h-dvh bg-[#0B0E11] text-[#F2F4F7] flex flex-col">
      {/* Subtle top ambient glow matching reference */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(110,196,180,0.08),transparent_65%)]"
        aria-hidden="true"
      />

      {/* Clean SaaS Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#0B0E11]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="min-w-0">
            <BrandLogo />
          </Link>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-7 text-sm text-[#9AA4B2]">
            <a href="#preview" className="hover:text-[#F2F4F7] transition-colors">
              Product
            </a>
            <a href="#how-it-works" className="hover:text-[#F2F4F7] transition-colors">
              How it works
            </a>
            <Link to="/intake" className="hover:text-[#F2F4F7] transition-colors">
              Requests
            </Link>
            <Link to="/deliverables" className="hover:text-[#F2F4F7] transition-colors">
              Briefs
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/dashboard"
              className="hidden sm:inline-flex items-center rounded-[8px] border border-[#222831] bg-[#12161B] px-3.5 py-1.5 text-xs font-medium text-[#F2F4F7] transition-colors hover:border-[#303844] hover:bg-[#181D24]"
            >
              Open Workspace
            </Link>
            <Button variant="primary" size="sm" onClick={() => navigate('/intake')}>
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative flex-1 px-4 sm:px-6 pt-10 sm:pt-12 pb-20">
        <div className="mx-auto max-w-6xl flex flex-col items-center">
          <h1 className="text-[clamp(2.25rem,1.4rem+2.8vw,3.85rem)] font-bold tracking-[-0.03em] text-center max-w-3xl leading-[1.1]">
            Turn vague requests{' '}
            <br />
            into <span className="text-[#6EC4B4]">clear</span> decisions.
          </h1>

          <p className="text-base sm:text-lg text-[#9AA4B2] text-center max-w-xl mt-4 leading-relaxed">
            Every requirement traced to the words that started it.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 w-full sm:w-auto">
            <Button
              variant="primary"
              size="lg"
              onClick={() => handleAnalyseRequest(selected.fullText)}
              className="w-full sm:w-auto"
            >
              <span>Analyse a request</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="lg"
              onClick={() => setDemoModalOpen(true)}
              className="w-full sm:w-auto text-[#F2F4F7]"
            >
              <Play className="h-3.5 w-3.5 fill-current text-[#9AA4B2]" />
              <span>See how it works</span>
            </Button>
          </div>

          {/* Interactive 3-Pane Workspace Showcase (matching reference layout) */}
          <section
            id="preview"
            aria-label="ClearScope Interactive Request Workspace Preview"
            className="mt-9 w-full rounded-[16px] border border-[#222831] bg-[#12161B] shadow-[0_28px_80px_-24px_rgba(0,0,0,0.9)] overflow-hidden"
          >
            <div className="grid grid-cols-1 lg:grid-cols-[190px_275px_1fr] min-h-[440px]">
              {/* Left Rail */}
              <div className="hidden lg:flex flex-col justify-between border-r border-[#222831] bg-[#0F1317] p-4">
                <div className="space-y-4">
                  <div className="px-1.5 pt-1">
                    <BrandLogo />
                  </div>
                  <div className="space-y-1 text-xs font-medium">
                    {[
                      { label: 'Inbox', icon: Inbox, active: true, to: '/dashboard' },
                      { label: 'Requests', icon: ListChecks, active: false, to: '/intake' },
                      { label: 'Briefs', icon: FileText, active: false, to: '/deliverables' },
                      { label: 'History', icon: History, active: false, to: '/questions' },
                    ].map((nav) => {
                      const Icon = nav.icon;
                      return (
                        <Link
                          key={nav.label}
                          to={nav.to}
                          className={cn(
                            'flex items-center gap-2.5 rounded-[8px] px-2.5 py-2 transition-colors',
                            nav.active
                              ? 'bg-[#6EC4B4]/14 text-[#F2F4F7]'
                              : 'text-[#9AA4B2] hover:bg-[#181D24] hover:text-[#F2F4F7]'
                          )}
                        >
                          <Icon
                            className={cn('h-3.5 w-3.5', nav.active ? 'text-[#6EC4B4]' : 'text-[#6B7584]')}
                          />
                          <span>{nav.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                <div className="px-2 pt-4 flex items-start gap-2">
                  <span className="mt-1 h-2 w-2 rounded-full bg-[#34D399] shrink-0" aria-hidden="true" />
                  <div>
                    <div className="text-[11px] font-medium text-[#F2F4F7]">System Online</div>
                    <div className="text-[10px] text-[#6B7584]">All systems operational</div>
                  </div>
                </div>
              </div>

              {/* Middle Column: Requests List */}
              <div className="border-b lg:border-b-0 lg:border-r border-[#222831] bg-[#12161B] flex flex-col">
                <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#222831]">
                  <span className="text-sm font-semibold text-[#F2F4F7]">Requests</span>
                  <Search className="h-3.5 w-3.5 text-[#6B7584]" />
                </div>

                <div className="divide-y divide-[#222831]/70">
                  {PREVIEW_REQUESTS.map((req) => {
                    const isSelected = req.id === selected.id;
                    return (
                      <button
                        key={req.id}
                        type="button"
                        onClick={() => setSelectedId(req.id)}
                        className={cn(
                          'w-full px-4 py-3 text-left transition-colors',
                          isSelected
                            ? 'bg-[#6EC4B4]/[0.09] border-l-2 border-[#6EC4B4]'
                            : 'hover:bg-[#181D24]/70 border-l-2 border-transparent'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-medium text-[#F2F4F7] leading-snug">
                            {req.title}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#9AA4B2] shrink-0 pt-0.5">
                            <StatusDot color={req.statusColor} />
                            {req.status}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#6B7584]">
                          <span className="truncate">{req.snippet}</span>
                          <span className="shrink-0">{req.time}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Active Request Detail */}
              <div className="bg-[#14191F] p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
                <div className="space-y-4">
                  {/* Request Title Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base sm:text-lg font-semibold text-[#F2F4F7]">
                      {selected.title}
                    </h2>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#222831] bg-[#181D24] px-2.5 py-1 text-xs font-medium text-[#F2F4F7]">
                      <StatusDot color={selected.statusColor} />
                      {selected.status}
                    </span>
                  </div>

                  {/* Original Client Message */}
                  <div className="rounded-[10px] border border-[#222831] bg-[#181D24]/75 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[#9AA4B2]">
                      <FileText className="h-3.5 w-3.5 text-[#6B7584]" />
                      <span>Original client message</span>
                    </div>
                    <p className="text-sm sm:text-[15px] leading-relaxed text-[#F2F4F7]">
                      {selected.segments.map((seg, idx) =>
                        seg.kind ? (
                          <span
                            key={idx}
                            title={seg.hint}
                            className={cn(
                              'rounded-[5px] px-1.5 py-0.5 mx-0.5 inline-block leading-snug',
                              seg.kind === 'confirmed'
                                ? 'bg-[#34D399]/18 text-[#D1FAE5] border border-[#34D399]/30'
                                : 'bg-[#F59E0B]/18 text-[#FEF3C7] border border-[#F59E0B]/30'
                            )}
                          >
                            {seg.text}
                          </span>
                        ) : (
                          <span key={idx}>{seg.text}</span>
                        )
                      )}
                    </p>
                  </div>

                  {/* Findings */}
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#9AA4B2]">
                      <Sparkles className="h-3.5 w-3.5 text-[#6EC4B4]" />
                      <span>Findings</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-[10px] border border-[#222831] bg-[#181D24]/70 p-3.5 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#34D399]">
                            <StatusDot color="emerald" />
                            <span>CONFIRMED</span>
                            <span className="font-normal text-[#6B7584]">{selected.confirmedCount}</span>
                          </div>
                          <div className="mt-2 text-sm font-medium text-[#F2F4F7]">
                            {selected.confirmedValue}
                          </div>
                        </div>
                        <div className="text-[11px] text-[#6B7584] leading-snug">
                          {selected.confirmedSource}
                        </div>
                      </div>

                      <div className="rounded-[10px] border border-[#222831] bg-[#181D24]/70 p-3.5 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#F59E0B]">
                            <StatusDot color="amber" />
                            <span>UNCLEAR</span>
                            <span className="font-normal text-[#6B7584]">{selected.unclearCount}</span>
                          </div>
                          <div className="mt-2 text-sm font-medium text-[#F2F4F7]">
                            {selected.unclearValue}
                          </div>
                        </div>
                        <div className="text-[11px] text-[#6B7584] leading-snug">
                          {selected.unclearSource}
                        </div>
                      </div>

                      <div className="rounded-[10px] border border-[#222831] bg-[#181D24]/70 p-3.5 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#F87171]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#F87171]" aria-hidden="true" />
                            <span>MISSING</span>
                            <span className="font-normal text-[#6B7584]">{selected.missingCount}</span>
                          </div>
                          <div className="mt-2 text-sm font-medium text-[#F2F4F7]">
                            {selected.missingValue}
                          </div>
                        </div>
                        <div className="text-[11px] text-[#6B7584] leading-snug">
                          {selected.missingSource}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Questions to Clarify */}
                <div className="rounded-[10px] border border-[#222831] bg-[#181D24]/60 p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#F2F4F7]">
                      <HelpCircle className="h-3.5 w-3.5 text-[#6EC4B4]" />
                      <span>Questions to clarify</span>
                    </div>
                    <ul className="space-y-1 text-xs text-[#9AA4B2]">
                      {selected.questions.map((q) => (
                        <li key={q} className="flex items-center gap-2">
                          <ArrowRight className="h-3 w-3 text-[#6B7584] shrink-0" />
                          <span>{q}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleAnalyseRequest(selected.fullText)}
                    className="shrink-0 self-start sm:self-end"
                  >
                    <span>View full report</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          </section>

          {/* Simple, Friendly 3-Step Workflow Strip */}
          <section
            id="how-it-works"
            aria-label="How ClearScope works"
            className="mt-16 w-full grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            <div className="rounded-[12px] border border-[#222831] bg-[#12161B] p-6 space-y-2.5">
              <div className="text-xs font-semibold text-[#6EC4B4]">Step 1</div>
              <h3 className="text-base font-semibold text-[#F2F4F7]">Paste any client message</h3>
              <p className="text-sm text-[#9AA4B2] leading-relaxed">
                Drop in an email, chat message, or rough project note. ClearScope reads it without adding guesswork.
              </p>
              <Link
                to="/intake"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6EC4B4] hover:underline pt-1"
              >
                <span>Analyse a request</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="rounded-[12px] border border-[#222831] bg-[#12161B] p-6 space-y-2.5">
              <div className="text-xs font-semibold text-[#6EC4B4]">Step 2</div>
              <h3 className="text-base font-semibold text-[#F2F4F7]">Spot vague or missing details</h3>
              <p className="text-sm text-[#9AA4B2] leading-relaxed">
                See what is confirmed, what wording needs clarifying, and which important details were left out.
              </p>
              <Link
                to="/gap-radar"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6EC4B4] hover:underline pt-1"
              >
                <span>Review missing details</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="rounded-[12px] border border-[#222831] bg-[#12161B] p-6 space-y-2.5">
              <div className="text-xs font-semibold text-[#6EC4B4]">Step 3</div>
              <h3 className="text-base font-semibold text-[#F2F4F7]">Share a clear decision brief</h3>
              <p className="text-sm text-[#9AA4B2] leading-relaxed">
                Answer quick follow-up questions and export a clean summary your client and team both agree on.
              </p>
              <Link
                to="/deliverables"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6EC4B4] hover:underline pt-1"
              >
                <span>Browse briefs</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#222831] px-4 sm:px-6 py-5">
        <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B7584]">
          <span>ClearScope — Every requirement traced to the words that started it.</span>
          <div className="flex items-center gap-4">
            <Link to="/intake" className="hover:text-[#F2F4F7]">
              Analyse a request
            </Link>
            <Link to="/dashboard" className="hover:text-[#F2F4F7]">
              Workspace
            </Link>
          </div>
        </div>
      </footer>

      <Modal
        open={demoModalOpen}
        onClose={() => setDemoModalOpen(false)}
        title="How ClearScope Works"
        subtitle="From a messy client message to a clear plan in three calm steps"
      >
        <div className="p-5 space-y-3 text-sm">
          <div className="rounded-[10px] border border-[#222831] bg-[#181D24] p-4">
            <div className="font-semibold text-[#F2F4F7]">1. Trace every word</div>
            <p className="mt-1 text-xs text-[#9AA4B2] leading-relaxed">
              ClearScope highlights confirmed deliverables in green and vague phrases (like “modern” or “quickly”) in amber—never inventing details that weren’t said.
            </p>
          </div>
          <div className="rounded-[10px] border border-[#222831] bg-[#181D24] p-4">
            <div className="font-semibold text-[#F2F4F7]">2. Ask only what’s missing</div>
            <p className="mt-1 text-xs text-[#9AA4B2] leading-relaxed">
              Get a short, prioritized list of plain-English questions for your client about deadlines, budget, audience, and sign-off.
            </p>
          </div>
          <div className="rounded-[10px] border border-[#222831] bg-[#181D24] p-4">
            <div className="font-semibold text-[#F2F4F7]">3. Share a single clear brief</div>
            <p className="mt-1 text-xs text-[#9AA4B2] leading-relaxed">
              Turn answered questions into a clean project brief and checklist you can copy, download, or share with your team.
            </p>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setDemoModalOpen(false)}>
              Close
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setDemoModalOpen(false);
                handleAnalyseRequest(selected.fullText);
              }}
            >
              Try with this request
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
