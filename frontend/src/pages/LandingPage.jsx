import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FileText,
  HelpCircle,
  Inbox,
  ListChecks,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { cn } from '../lib/utils.js';

// Real ClearScope sample briefs and exact backend outputs (never invented)
const SAMPLE_PREVIEWS = [
  {
    id: 'modern-website',
    title: 'Modern website quickly',
    snippet: 'Build a modern website quickly.',
    fullText: 'Build a modern website quickly.',
    status: 'Sample · 1/5 covered',
    statusColor: 'amber',
    segments: [
      { text: '“Build a ' },
      { text: 'modern', kind: 'unclear', hint: '"modern" has no concrete definition yet.' },
      { text: ' ' },
      { text: 'website', kind: 'confirmed', hint: 'Deliverable: website' },
      { text: ' ' },
      { text: 'quickly', kind: 'unclear', hint: '"quickly" has no concrete definition yet.' },
      { text: '.”' },
    ],
    confirmedCount: '1 item',
    confirmedValue: 'Website',
    confirmedSource: 'Source: “Build a modern website quickly.”',
    unclearCount: '2 items',
    unclearValue: 'Modern, Quickly',
    unclearSource: 'Source: “Build a modern website quickly.”',
    missingCount: '3 baseline areas',
    missingValue: 'Content & assets, Definition of done, Budget & constraints',
    missingSource: 'Not mentioned in message',
    questions: [
      'You mentioned “quickly” — what exact target date does the website need to be live by, and what is driving that date?',
      'For the website, who will write the copy and provide images, logo, and branding assets?',
    ],
  },
  {
    id: 'real-estate',
    title: 'Real estate landing page',
    snippet: 'Looking to create a professional landing page...',
    fullText:
      'Looking to create a professional landing page for real estate business (2 sub-brands) that contains my logo, links to social media and google reviews, some call-to-action button to contact me... quick turnaround.',
    status: 'Sample · 2/5 covered',
    statusColor: 'amber',
    segments: [
      { text: '“Looking to create a ' },
      { text: 'professional', kind: 'unclear', hint: '"professional" has no concrete definition yet.' },
      { text: ' ' },
      { text: 'landing page', kind: 'confirmed', hint: 'Deliverable: landing page' },
      { text: ' for real estate business (2 sub-brands) that contains ' },
      { text: 'my logo', kind: 'confirmed', hint: 'Content: my logo' },
      { text: ', links to social media and ' },
      { text: 'google reviews', kind: 'confirmed', hint: 'Feature: google reviews' },
      { text: ', some ' },
      { text: 'call-to-action', kind: 'confirmed', hint: 'Feature: call-to-action' },
      { text: ' button to contact me... ' },
      { text: 'quick turnaround', kind: 'unclear', hint: '"quick turnaround" has no concrete definition yet.' },
      { text: '.”' },
    ],
    confirmedCount: '4 items',
    confirmedValue: 'Landing page, My logo, Google reviews, Call-to-action',
    confirmedSource: 'Source: “...landing page... my logo... google reviews...”',
    unclearCount: '2 items',
    unclearValue: 'Professional, Quick turnaround',
    unclearSource: 'Source: “...professional... quick turnaround.”',
    missingCount: '2 baseline areas',
    missingValue: 'Definition of done, Budget & constraints',
    missingSource: 'Not mentioned in message',
    questions: [
      'You mentioned “quick turnaround” — what exact target date does the real estate landing page need to be live by, and what is driving that date?',
      'How will we both confirm the real estate landing page (with google reviews and call-to-action) is finished and accepted (for example, number of revision rounds and who signs off)?',
    ],
  },
  {
    id: 'hinglish-cafe',
    title: 'Hinglish cafe brief',
    snippet: 'Bhai mujhe ek simple sa website chahiye...',
    fullText:
      'Bhai mujhe ek simple sa website chahiye cafe ke liye, menu aur contact form ke saath. Budget Rs 15000 hai, jaldi chahiye.',
    status: 'Sample · 2/5 covered',
    statusColor: 'amber',
    segments: [
      { text: '“Bhai mujhe ek ' },
      { text: 'simple', kind: 'unclear', hint: '"simple" needs exact page & design expectations.' },
      { text: ' sa ' },
      { text: 'website', kind: 'confirmed', hint: 'Deliverable: website' },
      { text: ' chahiye cafe ke liye, ' },
      { text: 'menu', kind: 'confirmed', hint: 'Feature: menu' },
      { text: ' aur ' },
      { text: 'contact form', kind: 'confirmed', hint: 'Feature: contact form' },
      { text: ' ke saath. Budget ' },
      { text: 'Rs 15000', kind: 'confirmed', hint: 'Budget: Rs 15000' },
      { text: ' hai, ' },
      { text: 'jaldi', kind: 'unclear', hint: '"jaldi" has no concrete date yet.' },
      { text: ' chahiye.”' },
    ],
    confirmedCount: '4 items',
    confirmedValue: 'Website, Menu, Contact form, Rs 15000',
    confirmedSource: 'Source: “...website... menu aur contact form... Rs 15000”',
    unclearCount: '2 items',
    unclearValue: 'Simple, Jaldi',
    unclearSource: 'Source: “...simple sa website... jaldi chahiye.”',
    missingCount: '2 baseline areas',
    missingValue: 'Content & assets, Definition of done',
    missingSource: 'Not mentioned in message',
    questions: [
      'You mentioned “jaldi” — what exact target date does the cafe website need to be live by, and what is driving that date?',
      'For the cafe website (with menu and contact form), who will provide the menu items, pricing, photos, and logo?',
    ],
  },
  {
    id: 'mostly-clear',
    title: 'Online store (mostly clear)',
    snippet: 'We need an online store with checkout...',
    fullText:
      'We need an online store with checkout and a contact form, live by 20 December. Budget is $500 and we include 2 revision rounds. We will send the product photos and logo.',
    status: 'Sample · 5/5 covered',
    statusColor: 'emerald',
    segments: [
      { text: '“We need an ' },
      { text: 'online store', kind: 'confirmed', hint: 'Deliverable: online store' },
      { text: ' with ' },
      { text: 'checkout', kind: 'confirmed', hint: 'Feature: checkout' },
      { text: ' and a ' },
      { text: 'contact form', kind: 'confirmed', hint: 'Feature: contact form' },
      { text: ', live by ' },
      { text: '20 December', kind: 'confirmed', hint: 'Timing: 20 December' },
      { text: '. Budget is ' },
      { text: '$500', kind: 'confirmed', hint: 'Budget: $500' },
      { text: ' and we include ' },
      { text: '2 revision rounds', kind: 'confirmed', hint: 'Acceptance: 2 revision rounds' },
      { text: '. We will send the ' },
      { text: 'product photos and logo', kind: 'confirmed', hint: 'Content: product photos and logo' },
      { text: '.”' },
    ],
    confirmedCount: '7 items',
    confirmedValue: 'Online store, Checkout, 20 December, $500, 2 revision rounds, Photos & logo',
    confirmedSource: 'Source: All 5 baseline areas verified in message',
    unclearCount: '0 items',
    unclearValue: 'None',
    unclearSource: 'No vague wording detected',
    missingCount: '0 baseline areas',
    missingValue: 'All 5 baseline areas covered',
    missingSource: 'Ready to export brief',
    questions: ['No open baseline questions — ready to review and copy brief.'],
  },
];

function StatusBar({ kind }) {
  if (kind === 'covered') {
    return <span className="h-2.5 w-0.5 rounded-full bg-[#F3EFE8] shrink-0" aria-hidden="true" />;
  }
  return <span className="h-2.5 w-0.5 rounded-full bg-[#FF6A1A] shrink-0" aria-hidden="true" />;
}

export default function LandingPage() {
  const navigate = useNavigate();
  const { runLiveAnalysis, setBrief } = useScope();

  const [selectedId, setSelectedId] = useState(SAMPLE_PREVIEWS[0].id);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);

  useEffect(() => {
    document.title = 'ClearScope — Turn vague requests into clear decisions';
  }, []);

  const selected = SAMPLE_PREVIEWS.find((r) => r.id === selectedId) ?? SAMPLE_PREVIEWS[0];

  const handleAnalyseSample = async (sample = selected) => {
    setBrief(sample.fullText);
    navigate('/intake');
    await runLiveAnalysis(sample.fullText, sample.title);
  };

  return (
    <div className="min-h-dvh bg-[#0A0A0A] text-[#F3EFE8] flex flex-col">
      {/* Subtle top ambient glow */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(255,106,26,0.09),transparent_65%)]"
        aria-hidden="true"
      />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#2B2B2B] bg-[#0A0A0A]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="min-w-0">
            <BrandLogo />
          </Link>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-7 text-sm text-[#A39E96]">
            <a href="#preview" className="hover:text-[#F3EFE8] transition-colors">
              Samples
            </a>
            <a href="#how-it-works" className="hover:text-[#F3EFE8] transition-colors">
              How it works
            </a>
            <Link to="/intake" className="hover:text-[#F3EFE8] transition-colors">
              Analyse
            </Link>
            <Link to="/deliverables" className="hover:text-[#F3EFE8] transition-colors">
              Brief
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/dashboard"
              className="hidden sm:inline-flex items-center rounded-[8px] border border-[#2B2B2B] bg-[#131313] px-3.5 py-1.5 text-xs font-medium text-[#F3EFE8] transition-colors hover:border-[#3D3D3D] hover:bg-[#1C1C1C]"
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
            into <span className="text-[#FF6A1A]">clear</span> decisions.
          </h1>

          <p className="text-base sm:text-lg text-[#A39E96] text-center max-w-xl mt-4 leading-relaxed">
            Every requirement traced to the words that started it.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 w-full sm:w-auto">
            <Button
              variant="primary"
              size="lg"
              onClick={() => handleAnalyseSample(selected)}
              className="w-full sm:w-auto"
            >
              <span>Analyse a request</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="lg"
              onClick={() => setWalkthroughOpen(true)}
              className="w-full sm:w-auto text-[#F3EFE8]"
            >
              <Play className="h-3.5 w-3.5 fill-current text-[#A39E96]" />
              <span>See how it works</span>
            </Button>
          </div>

          {/* Real Sample Preview Workspace */}
          <section
            id="preview"
            aria-label="ClearScope Interactive Request Workspace Preview"
            className="mt-9 w-full rounded-[16px] border border-[#2B2B2B] bg-[#131313] shadow-[0_28px_80px_-24px_rgba(0,0,0,0.9)] overflow-hidden"
          >
            <div className="grid grid-cols-1 lg:grid-cols-[180px_265px_minmax(0,1fr)] min-h-[430px]">
              {/* Left Rail */}
              <div className="hidden lg:flex flex-col justify-between border-r border-[#2B2B2B] bg-[#0F0F0F] p-4">
                <div className="space-y-4">
                  <div className="px-1.5 pt-1">
                    <BrandLogo />
                  </div>
                  <div className="space-y-1 text-xs font-medium">
                    {[
                      { label: 'Overview', icon: Inbox, active: false, to: '/dashboard' },
                      { label: 'Analyse', icon: ListChecks, active: true, to: '/intake' },
                      { label: 'Coverage', icon: SlidersHorizontal, active: false, to: '/gap-radar' },
                      { label: 'Brief', icon: FileText, active: false, to: '/deliverables' },
                    ].map((nav) => {
                      const Icon = nav.icon;
                      return (
                        <Link
                          key={nav.label}
                          to={nav.to}
                          className={cn(
                            'flex items-center gap-2.5 rounded-[8px] px-2.5 py-2 transition-colors',
                            nav.active
                              ? 'bg-[#FF6A1A]/12 text-[#F3EFE8] border-l-2 border-[#FF6A1A]'
                              : 'text-[#A39E96] hover:bg-[#1C1C1C] hover:text-[#F3EFE8] border-l-2 border-transparent'
                          )}
                        >
                          <Icon
                            className={cn('h-3.5 w-3.5', nav.active ? 'text-[#FF6A1A]' : 'text-[#757068]')}
                          />
                          <span>{nav.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                <div className="px-2 pt-4 text-[11px] text-[#757068]">
                  4 sample requests
                </div>
              </div>

              {/* Middle Column: Real Sample Requests */}
              <div className="min-w-0 border-b lg:border-b-0 lg:border-r border-[#2B2B2B] bg-[#131313] flex flex-col">
                <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#2B2B2B]">
                  <span className="text-sm font-semibold text-[#F3EFE8]">Sample Requests</span>
                </div>

                <div className="divide-y divide-[#2B2B2B]/70">
                  {SAMPLE_PREVIEWS.map((req) => {
                    const isSelected = req.id === selected.id;
                    return (
                      <button
                        key={req.id}
                        type="button"
                        onClick={() => setSelectedId(req.id)}
                        className={cn(
                          'w-full px-4 py-3.5 text-left transition-colors',
                          isSelected
                            ? 'bg-[#FF6A1A]/[0.08] border-l-2 border-[#FF6A1A]'
                            : 'hover:bg-[#1C1C1C]/70 border-l-2 border-transparent'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="min-w-0 text-xs font-medium text-[#F3EFE8] leading-snug break-words">
                            {req.title}
                          </span>
                          <span className="inline-flex items-center gap-1 pt-0.5 shrink-0">
                            <StatusBar kind={req.statusColor === 'emerald' ? 'covered' : 'open'} />
                          </span>
                        </div>
                        <div className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#757068] break-words">
                          {req.fullText}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Selected Sample Analysis */}
              <div className="bg-[#161616] p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="min-w-0 text-base sm:text-lg font-semibold text-[#F3EFE8] break-words">
                      {selected.title}
                    </h2>
                    <span className="inline-flex shrink-0 items-center gap-2 text-xs font-medium text-[#A39E96]">
                      <StatusBar kind={selected.statusColor === 'emerald' ? 'covered' : 'open'} />
                      {selected.status}
                    </span>
                  </div>

                  {/* Original Client Message */}
                  <div className="rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C]/75 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#A39E96]">
                      <span className="flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5 text-[#757068]" />
                        <span>Original client message</span>
                      </span>
                      <span className="hidden sm:inline text-[11px] text-[#757068]">
                        <span className="mark-clear">Underlined</span> = clear · <span className="mark-vague">Orange</span> = vague
                      </span>
                    </div>
                    <p className="font-serif text-[16px] leading-[1.85] text-[#F3EFE8] break-words">
                      {selected.segments.map((seg, idx) =>
                        seg.kind ? (
                          <span
                            key={idx}
                            title={seg.hint}
                            className={cn(
                              'mark',
                              seg.kind === 'confirmed' ? 'mark-clear' : 'mark-vague'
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
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="min-w-0 rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C]/70 p-3.5 flex flex-col justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#F3EFE8]">
                          <span>Stated clearly</span>
                          <span className="font-normal text-[#757068]">{selected.confirmedCount}</span>
                        </div>
                        <div className="mt-2 text-sm font-medium text-[#F3EFE8] break-words">
                          {selected.confirmedValue}
                        </div>
                      </div>
                      <div className="text-[11px] text-[#757068] leading-snug break-words">
                        {selected.confirmedSource}
                      </div>
                    </div>

                    <div className="min-w-0 rounded-[10px] border border-[#2B2B2B] border-l-2 border-l-[#FF6A1A] bg-[#1C1C1C]/70 p-3.5 flex flex-col justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#FF6A1A]">
                          <span>Vague wording</span>
                          <span className="font-normal text-[#757068]">{selected.unclearCount}</span>
                        </div>
                        <div className="mt-2 text-sm font-medium text-[#F3EFE8] break-words">
                          {selected.unclearValue}
                        </div>
                      </div>
                      <div className="text-[11px] text-[#757068] leading-snug break-words">
                        {selected.unclearSource}
                      </div>
                    </div>

                    <div className="min-w-0 rounded-[10px] border border-[#2B2B2B] border-l-2 border-l-[#FF6A1A] bg-[#1C1C1C]/70 p-3.5 flex flex-col justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#A39E96]">
                          <span>Not mentioned</span>
                          <span className="font-normal text-[#757068]">{selected.missingCount}</span>
                        </div>
                        <div className="mt-2 text-sm font-medium text-[#F3EFE8] break-words">
                          {selected.missingValue}
                        </div>
                      </div>
                      <div className="text-[11px] text-[#757068] leading-snug break-words">
                        {selected.missingSource}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Questions to Clarify */}
                <div className="rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C]/60 p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#F3EFE8]">
                      <HelpCircle className="h-3.5 w-3.5 text-[#FF6A1A] shrink-0" />
                      <span>Questions to clarify</span>
                    </div>
                    <ol className="space-y-1.5 text-xs text-[#A39E96]">
                      {selected.questions.map((q, idx) => (
                        <li key={q} className="flex items-start gap-2.5">
                          <span className="shrink-0 font-semibold text-[#FF6A1A]">{idx + 1}.</span>
                          <span className="min-w-0 break-words">{q}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleAnalyseSample(selected)}
                    className="shrink-0 self-start sm:self-end"
                  >
                    <span>Analyse live</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          </section>

          {/* 3-Step Workflow Strip */}
          <section
            id="how-it-works"
            aria-label="How ClearScope works"
            className="mt-16 w-full grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            <div className="rounded-[12px] border border-[#2B2B2B] bg-[#131313] p-6 space-y-2.5">
              <div className="text-xs font-semibold text-[#FF6A1A]">Step 1</div>
              <h3 className="text-base font-semibold text-[#F3EFE8]">Paste any client message</h3>
              <p className="text-sm text-[#A39E96] leading-relaxed">
                Drop in an email, chat message, or rough note. ClearScope extracts only what was actually written.
              </p>
              <Link
                to="/intake"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF6A1A] hover:underline pt-1"
              >
                <span>Analyse a request</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="rounded-[12px] border border-[#2B2B2B] bg-[#131313] p-6 space-y-2.5">
              <div className="text-xs font-semibold text-[#FF6A1A]">Step 2</div>
              <h3 className="text-base font-semibold text-[#F3EFE8]">Check the 5 baseline areas</h3>
              <p className="text-sm text-[#A39E96] leading-relaxed">
                Every request is checked against scope, timeline, content ownership, definition of done, and budget.
              </p>
              <Link
                to="/gap-radar"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF6A1A] hover:underline pt-1"
              >
                <span>Check baseline coverage</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="rounded-[12px] border border-[#2B2B2B] bg-[#131313] p-6 space-y-2.5">
              <div className="text-xs font-semibold text-[#FF6A1A]">Step 3</div>
              <h3 className="text-base font-semibold text-[#F3EFE8]">Edit and copy your brief</h3>
              <p className="text-sm text-[#A39E96] leading-relaxed">
                Refine the tailored follow-up questions and edit brief fields directly, then copy or download a clean draft.
              </p>
              <Link
                to="/deliverables"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF6A1A] hover:underline pt-1"
              >
                <span>Open project brief</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#2B2B2B] px-4 sm:px-6 py-5">
        <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-3 text-xs text-[#757068]">
          <span>ClearScope — Every requirement traced to the words that started it.</span>
          <div className="flex items-center gap-4">
            <Link to="/intake" className="hover:text-[#F3EFE8]">
              Analyse a request
            </Link>
            <Link to="/dashboard" className="hover:text-[#F3EFE8]">
              Workspace
            </Link>
          </div>
        </div>
      </footer>

      <Modal
        open={walkthroughOpen}
        onClose={() => setWalkthroughOpen(false)}
        title="How ClearScope Works"
        subtitle="Never present an assumption as fact"
      >
        <div className="p-5 space-y-3 text-sm">
          <div className="rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C] p-4">
            <div className="font-semibold text-[#F3EFE8]">1. Verbatim quote tracing</div>
            <p className="mt-1 text-xs text-[#A39E96] leading-relaxed">
              Confirmed items link directly to exact character offsets in the client message. Vague phrases like “modern” or “quickly” are flagged instead of guessed.
            </p>
          </div>
          <div className="rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C] p-4">
            <div className="font-semibold text-[#F3EFE8]">2. Fixed 5-area baseline</div>
            <p className="mt-1 text-xs text-[#A39E96] leading-relaxed">
              Every message is checked for deliverable scope, timeline, content ownership, definition of done, and budget.
            </p>
          </div>
          <div className="rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C] p-4">
            <div className="font-semibold text-[#F3EFE8]">3. Tailored questions &amp; editable brief</div>
            <p className="mt-1 text-xs text-[#A39E96] leading-relaxed">
              Customize follow-up questions tailored to the request, copy them in one click, and edit brief fields directly before exporting.
            </p>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setWalkthroughOpen(false)}>
              Close
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setWalkthroughOpen(false);
                handleAnalyseSample(selected);
              }}
            >
              Analyse this sample
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
