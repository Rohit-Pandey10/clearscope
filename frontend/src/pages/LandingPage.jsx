import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileCode2,
  GitBranch,
  Layers,
  MessageSquareMore,
  Play,
  Radar,
} from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo.jsx';
import { Button } from '../components/ui/Button.jsx';
import { ClarityRing } from '../components/ui/ClarityRing.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { PLAYGROUND_DEFAULT_BRIEF } from '../data/defaultScope.js';
import { useScope } from '../context/ScopeContext.jsx';
import { cn } from '../lib/utils.js';

export default function LandingPage() {
  const navigate = useNavigate();
  const { setBrief, runLiveAnalysis } = useScope();

  const [playgroundBrief, setPlaygroundBrief] = useState(PLAYGROUND_DEFAULT_BRIEF);
  const [playgroundTab, setPlaygroundTab] = useState('prd');
  const [resolvedFlags, setResolvedFlags] = useState({ q1: true, q2: true, q3: true });
  const [demoModalOpen, setDemoModalOpen] = useState(false);

  const resolvedCount = Object.values(resolvedFlags).filter(Boolean).length;
  const scorePct = 42 + resolvedCount * 15 + (resolvedCount === 3 ? 1 : 0);

  const toggleFlag = (key) => {
    setResolvedFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleLaunchWithBrief = async () => {
    setBrief(playgroundBrief);
    navigate('/intake');
    if (playgroundBrief.trim() && playgroundBrief !== PLAYGROUND_DEFAULT_BRIEF) {
      await runLiveAnalysis(playgroundBrief);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0C10] text-[#F8FAFC] flex flex-col">
      {/* Public Top Navigation */}
      <header className="border-b border-[#242A35]/80 bg-[#0A0C10]/90 backdrop-blur sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="min-w-0">
            <BrandLogo subtitle="v1.0.4 • Rohit-Pandey10/clearscope" hideSubtitleOnMobile />
          </Link>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-6 text-sm text-[#94A3B8]">
            <a href="#features" className="hover:text-[#F8FAFC] transition-colors">
              Features
            </a>
            <Link to="/intake" className="hover:text-[#F8FAFC] transition-colors">
              Socratic Clarifier
            </Link>
            <Link to="/gap-radar" className="hover:text-[#F8FAFC] transition-colors">
              Gap Radar
            </Link>
            <Link to="/deliverables" className="hover:text-[#F8FAFC] transition-colors">
              Deliverables
            </Link>
            <Link to="/dashboard" className="hover:text-[#F8FAFC] transition-colors">
              Docs
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href="https://github.com/Rohit-Pandey10/clearscope"
              target="_blank"
              rel="noreferrer"
              aria-label="ClearScope GitHub Repository"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#242A35] bg-[#14171E] text-[#94A3B8] hover:border-[#373E4D] hover:text-[#F8FAFC]"
            >
              <GitBranch className="h-4 w-4" />
            </a>
            <Link
              to="/dashboard"
              className="hidden sm:inline-flex text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] px-2 py-1"
            >
              Sign In
            </Link>
            <Button variant="primary" size="sm" onClick={() => navigate('/intake')}>
              <span>Launch App</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero + Interactive Playground */}
      <main className="flex-1 px-4 sm:px-6 pt-10 sm:pt-14 pb-20">
        <div className="mx-auto max-w-6xl flex flex-col items-center">
          <p className="text-xs font-medium text-[#94A3B8] text-center">
            Hackathon Build v1.0.4 • clearscope-eight.vercel.app
          </p>

          <h1 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-center max-w-4xl leading-tight">
            Bring <span className="text-[#FF5500]">clarity</span> to chaotic briefs before you write code.
          </h1>

          <p className="text-base sm:text-lg text-[#94A3B8] text-center max-w-3xl mt-4 leading-relaxed">
            ClearScope analyzes vague project briefs, asks targeted clarifying questions to surface ambiguities,
            detects hidden scope gaps, and generates production-ready specs, tasks, and roadmaps.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleLaunchWithBrief}
              className="w-full sm:w-auto bg-[#FF5500] hover:bg-[#E04B00] text-[#F8FAFC] font-semibold px-6 py-3 rounded-md transition-all text-sm inline-flex items-center justify-center gap-2"
            >
              <span>Try ClearScope Free</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDemoModalOpen(true)}
              className="w-full sm:w-auto border border-[#242A35] hover:border-[#373E4D] bg-[#14171E] text-[#F8FAFC] font-semibold px-6 py-3 rounded-md flex items-center justify-center gap-2 text-sm transition-colors"
            >
              <Play className="h-4 w-4 text-[#94A3B8]" />
              <span>Watch 1-Min Demo</span>
            </button>
          </div>

          {/* Interactive Scoping Playground Widget */}
          <section
            aria-label="ClearScope Interactive Scoping Playground"
            className="bg-[#14171E] border border-[#242A35] rounded-xl shadow-2xl mt-12 w-full max-w-5xl mx-auto overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242A35] bg-[#0A0C10]/70 px-4 py-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]/80" />
                </div>
                <span className="truncate text-xs font-medium text-[#94A3B8]">
                  ClearScope Interactive Scoping Playground
                </span>
              </div>
              <button
                type="button"
                onClick={handleLaunchWithBrief}
                className="text-xs font-medium text-[#FF5500] hover:text-[#E04B00] inline-flex items-center gap-1 shrink-0"
              >
                <span>Open in Workspace</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 p-4 sm:p-5">
              {/* Column 1: Brief Input */}
              <div className="flex flex-col gap-2 min-w-0">
                <label htmlFor="playground-brief" className="text-xs font-medium text-[#94A3B8]">
                  Paste your project brief or raw idea:
                </label>
                <textarea
                  id="playground-brief"
                  value={playgroundBrief}
                  onChange={(e) => setPlaygroundBrief(e.target.value)}
                  rows={9}
                  className="flex-1 w-full resize-none rounded-lg border border-[#242A35] bg-[#0A0C10] p-3.5 text-sm leading-relaxed text-[#F8FAFC] placeholder:text-[#475569] focus:border-[#FF5500] focus:outline-none"
                />
                <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                  <span>Editable brief</span>
                  <span className="tabular-nums">{playgroundBrief.length} chars</span>
                </div>
              </div>

              {/* Column 2: Clarification & Score */}
              <div className="flex flex-col gap-3 rounded-lg border border-[#242A35] bg-[#0A0C10]/60 p-3.5 min-w-0">
                <div className="flex items-center gap-3 border-b border-[#242A35] pb-3">
                  <ClarityRing value={scorePct} size={50} strokeWidth={4.5} />
                  <div className="min-w-0">
                    <div className="text-xs text-[#94A3B8]">Scope Clarity Score</div>
                    <div className="text-sm font-semibold text-[#F8FAFC] tabular-nums">
                      42% → <span className="text-[#FF5500]">{scorePct}%</span>
                    </div>
                    <div className="text-xs text-[#94A3B8]">
                      {resolvedCount} of 3 ambiguities resolved
                    </div>
                  </div>
                </div>

                <div className="text-xs font-semibold text-[#F8FAFC]">Follow-up Questions (3)</div>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => toggleFlag('q1')}
                    className="w-full text-left rounded-md border border-[#242A35] bg-[#14171E] p-2.5 transition-colors hover:border-[#373E4D]"
                  >
                    <div className="text-xs font-medium text-[#F8FAFC]">Q1: Authentication &amp; Scope</div>
                    <div className="mt-0.5 text-xs text-[#94A3B8]">
                      Will collaborators use GitHub OAuth?
                    </div>
                    <div
                      className={cn(
                        'mt-1.5 text-xs font-medium',
                        resolvedFlags.q1 ? 'text-[#10B981]' : 'text-[#94A3B8]'
                      )}
                    >
                      {resolvedFlags.q1 ? '✓ GitHub OAuth confirmed' : 'Click to confirm GitHub OAuth'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleFlag('q2')}
                    className="w-full text-left rounded-md border border-[#242A35] bg-[#14171E] p-2.5 transition-colors hover:border-[#373E4D]"
                  >
                    <div className="text-xs font-medium text-[#F8FAFC]">Q2: Output Formats</div>
                    <div className="mt-0.5 text-xs text-[#94A3B8]">
                      Export PRDs to Markdown or GitHub Issues?
                    </div>
                    <div
                      className={cn(
                        'mt-1.5 text-xs font-medium',
                        resolvedFlags.q2 ? 'text-[#D97706]' : 'text-[#94A3B8]'
                      )}
                    >
                      {resolvedFlags.q2 ? 'Selected: Markdown & GitHub Issues' : 'Click to select export'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleFlag('q3')}
                    className="w-full text-left rounded-md border border-[#242A35] bg-[#14171E] p-2.5 transition-colors hover:border-[#373E4D]"
                  >
                    <div className="text-xs font-medium text-[#F8FAFC]">Q3: Security &amp; Caching</div>
                    <div className="mt-0.5 text-xs text-[#94A3B8]">
                      Caching &amp; rate limiting not defined. Add Redis?
                    </div>
                    <div
                      className={cn(
                        'mt-1.5 text-xs font-medium',
                        resolvedFlags.q3 ? 'text-[#10B981]' : 'text-[#FF5500]'
                      )}
                    >
                      {resolvedFlags.q3 ? '✓ Redis caching added' : 'Missing: Click to add Redis'}
                    </div>
                  </button>
                </div>
              </div>

              {/* Column 3: Live Spec Preview */}
              <div className="flex flex-col gap-2.5 rounded-lg border border-[#242A35] bg-[#0A0C10]/60 p-3.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'prd', label: 'PRD & Spec' },
                    { id: 'milestones', label: 'Milestones' },
                    { id: 'stack', label: 'Tech Stack' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPlaygroundTab(tab.id)}
                      className={cn(
                        'rounded px-2.5 py-1 text-xs font-medium transition-colors',
                        playgroundTab === tab.id
                          ? 'bg-[#FF5500] text-[#F8FAFC]'
                          : 'bg-[#14171E] text-[#94A3B8] border border-[#242A35] hover:text-[#F8FAFC]'
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 rounded-md border border-[#242A35] bg-[#0A0C10] p-3 font-mono text-xs leading-relaxed text-[#94A3B8] overflow-x-auto">
                  <div className="mb-2 flex items-center justify-between border-b border-[#242A35] pb-1.5 text-xs text-[#F8FAFC]">
                    <span>clearscope_spec_v1.md</span>
                    <FileCode2 className="h-3.5 w-3.5 text-[#FF5500] shrink-0" />
                  </div>
                  {playgroundTab === 'prd' && (
                    <div className="space-y-2">
                      <div className="text-[#F8FAFC] font-semibold"># Project Spec: ClearScope</div>
                      <div>## 1. Scope Overview</div>
                      <div className="text-[#475569] line-clamp-2">{playgroundBrief}</div>
                      <div>## 2. Clarified Requirements</div>
                      <div>{resolvedFlags.q1 ? '- Auth: GitHub OAuth' : '- Auth: Pending'}</div>
                      <div>{resolvedFlags.q2 ? '- Export: Markdown + GitHub' : '- Export: Pending'}</div>
                      <div>## 3. Tech Stack</div>
                      <div>- React + Tailwind + Express</div>
                      <div>- Groq / Gemini / Rules</div>
                    </div>
                  )}
                  {playgroundTab === 'milestones' && (
                    <div className="space-y-2">
                      <div className="text-[#F8FAFC] font-semibold">## Delivery Milestones</div>
                      <div>- M1: Brief Intake &amp; Quote Verifier (D1-4)</div>
                      <div>- M2: Socratic Question Thread (D5-8)</div>
                      <div>- M3: Scope Gap Radar Matrix (D9-12)</div>
                      <div>- M4: Deliverable Forge &amp; Sync (D13-16)</div>
                    </div>
                  )}
                  {playgroundTab === 'stack' && (
                    <div className="space-y-2">
                      <div className="text-[#F8FAFC] font-semibold">## Architecture &amp; Guardrails</div>
                      <div>- UI: React 18 + Tailwind CSS</div>
                      <div>- API: Node Express + Rate Limiter</div>
                      <div>- Extractor: Groq -&gt; Gemini -&gt; Rules</div>
                      <div>- Caching: {resolvedFlags.q3 ? 'Redis Enabled' : 'Unassigned'}</div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[#242A35] pt-2.5 text-xs">
                  <span className="text-[#94A3B8]">
                    Scope Gaps Resolved: <strong className="text-[#F8FAFC] tabular-nums">{resolvedCount}/3</strong>
                  </span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                </div>
              </div>
            </div>
          </section>

          {/* Bento Features Row */}
          <section
            id="features"
            aria-label="Core ClearScope capabilities"
            className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8 w-full max-w-5xl mx-auto"
          >
            <Link
              to="/intake"
              className="group rounded-xl border border-[#242A35] bg-[#14171E] p-5 transition-colors hover:border-[#373E4D]"
            >
              <div className="rounded-lg border border-[#242A35] bg-[#0A0C10] p-3 space-y-2">
                <div className="rounded border border-[#242A35] bg-[#14171E] px-2.5 py-1.5 text-xs text-[#94A3B8]">
                  Q1: Authentication &amp; Scope — GitHub OAuth?
                </div>
                <div className="rounded border border-[#FF5500]/30 bg-[#FF5500]/5 px-2.5 py-1.5 text-xs text-[#F8FAFC]">
                  Q2: Export PRDs to Markdown &amp; Issues
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#F8FAFC]">Targeted Follow-ups</h2>
                <MessageSquareMore className="h-4 w-4 text-[#FF5500]" />
              </div>
              <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
                Surface vague terms and missing assumptions with ranked Socratic questions before sprint kickoff.
              </p>
            </Link>

            <Link
              to="/gap-radar"
              className="group rounded-xl border border-[#242A35] bg-[#14171E] p-5 transition-colors hover:border-[#373E4D]"
            >
              <div className="flex h-24 items-center justify-center rounded-lg border border-[#242A35] bg-[#0A0C10] p-3">
                <svg viewBox="0 0 160 90" className="h-20 w-36" aria-hidden="true">
                  <polygon points="80,10 120,35 106,75 54,75 40,35" fill="none" stroke="#242A35" strokeWidth="1" />
                  <polygon points="80,22 106,39 97,65 63,65 54,39" fill="none" stroke="#242A35" strokeWidth="1" />
                  <polygon
                    points="80,14 112,38 103,70 59,66 47,36"
                    fill="rgba(255, 85, 0, 0.2)"
                    stroke="#FF5500"
                    strokeWidth="1.5"
                  />
                </svg>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#F8FAFC]">Scope Gap Detection</h2>
                <Radar className="h-4 w-4 text-[#FF5500]" />
              </div>
              <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
                Score completeness across functional scope, security, architecture, deliverables, and caching.
              </p>
            </Link>

            <Link
              to="/deliverables"
              className="group rounded-xl border border-[#242A35] bg-[#14171E] p-5 transition-colors hover:border-[#373E4D]"
            >
              <div className="flex h-24 items-center justify-center gap-3 rounded-lg border border-[#242A35] bg-[#0A0C10] p-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#242A35] bg-[#14171E] text-[#F8FAFC]">
                  <GitBranch className="h-4 w-4" />
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#242A35] bg-[#14171E] text-[#FF5500]">
                  <Layers className="h-4 w-4" />
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#242A35] bg-[#14171E] font-mono text-xs font-semibold text-[#F8FAFC]">
                  .md
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#F8FAFC]">Export &amp; Sync</h2>
                <FileCode2 className="h-4 w-4 text-[#10B981]" />
              </div>
              <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
                Generate downloadable Markdown PRDs, milestone checklists, and issue payloads for GitHub &amp; Linear.
              </p>
            </Link>
          </section>
        </div>
      </main>

      <Modal
        open={demoModalOpen}
        onClose={() => setDemoModalOpen(false)}
        title="ClearScope 1-Minute Workflow"
        subtitle="From chaotic client brief to verified specification in 3 steps"
      >
        <div className="p-5 space-y-3 text-sm">
          <div className="rounded-lg border border-[#242A35] bg-[#0A0C10] p-3.5">
            <div className="font-semibold text-[#F8FAFC]">1. Requirement Intake &amp; Verbatim Verification</div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Paste any brief or client message. ClearScope extracts confirmed facts vs. vague words without inventing details, then asks ranked follow-up questions.
            </p>
          </div>
          <div className="rounded-lg border border-[#242A35] bg-[#0A0C10] p-3.5">
            <div className="font-semibold text-[#F8FAFC]">2. Scope Gap Radar &amp; Risk Matrix</div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Audit missing security, rate-limiting, export, and architecture controls on a 5-axis completeness radar and resolve risks with one click.
            </p>
          </div>
          <div className="rounded-lg border border-[#242A35] bg-[#0A0C10] p-3.5">
            <div className="font-semibold text-[#F8FAFC]">3. Deliverable Forge</div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Export clean Markdown PRDs, milestone breakdowns, SOW timelines, and GitHub Issues ready for engineering execution.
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
                navigate('/intake');
              }}
            >
              Launch Workspace
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
