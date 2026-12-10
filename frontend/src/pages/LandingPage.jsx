import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, GitBranch, Play } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo.jsx';
import { Button } from '../components/ui/Button.jsx';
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

  const playgroundSnippet =
    playgroundTab === 'prd'
      ? `# Project Spec: ClearScope

## 1. Scope Overview
${playgroundBrief.slice(0, 110)}${playgroundBrief.length > 110 ? '...' : ''}

## 2. Clarified Requirements
- Auth: ${resolvedFlags.q1 ? 'GitHub OAuth' : 'Pending'}
- Export: ${resolvedFlags.q2 ? 'Markdown & GitHub Issues' : 'Pending'}

## 3. Tech Stack
- React + Tailwind + Express
- Groq / Gemini / Rules`
      : playgroundTab === 'milestones'
        ? `## Delivery Milestones
- M1: Brief Intake & Quote Verifier (Days 1-4)
- M2: Socratic Question Thread (Days 5-8)
- M3: Scope Gap Radar Matrix (Days 9-12)
- M4: Deliverable Forge & Sync (Days 13-16)`
        : `## Architecture & Guardrails
- UI: React 18 + Tailwind CSS
- API: Node Express + Rate Limiter
- Extractor: Groq -> Gemini -> Rules
- Caching: ${resolvedFlags.q3 ? 'Redis Enabled' : 'Unassigned'}`;

  return (
    <div className="min-h-dvh bg-[#0B0D10] text-[#F3F4F6] flex flex-col">
      {/* Public Top Navigation */}
      <header className="border-b border-[#22262E] bg-[#0B0D10] sticky top-0 z-30">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="min-w-0">
            <BrandLogo />
          </Link>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-6 text-sm text-[#9CA3AF]">
            <a href="#capabilities" className="hover:text-[#F3F4F6] transition-colors">
              Capabilities
            </a>
            <Link to="/intake" className="hover:text-[#F3F4F6] transition-colors">
              Intake
            </Link>
            <Link to="/gap-radar" className="hover:text-[#F3F4F6] transition-colors">
              Gap Radar
            </Link>
            <Link to="/deliverables" className="hover:text-[#F3F4F6] transition-colors">
              Deliverables
            </Link>
            <Link to="/dashboard" className="hover:text-[#F3F4F6] transition-colors">
              Workspace
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href="https://github.com/Rohit-Pandey10/clearscope"
              target="_blank"
              rel="noreferrer"
              aria-label="ClearScope GitHub Repository"
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#22262E] bg-[#111418] text-[#9CA3AF] hover:border-[#323844] hover:text-[#F3F4F6]"
            >
              <GitBranch className="h-4 w-4" />
            </a>
            <Button variant="primary" size="sm" onClick={() => navigate('/intake')}>
              <span>Launch App</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero + Interactive Playground */}
      <main className="flex-1 px-4 sm:px-6 pt-12 sm:pt-16 pb-16">
        <div className="mx-auto max-w-5xl flex flex-col items-center">
          <h1 className="text-[clamp(2.25rem,1.5rem+2.5vw,3.75rem)] font-semibold tracking-[-0.025em] text-center max-w-4xl leading-[1.12]">
            Bring <span className="text-[#F97316]">clarity</span> to chaotic briefs before you write code.
          </h1>

          <p className="text-base sm:text-lg text-[#9CA3AF] text-center max-w-2xl mt-4 leading-relaxed">
            ClearScope analyzes vague project briefs, surfaces missing requirements with targeted questions,
            and compiles verified Markdown specifications.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 w-full sm:w-auto">
            <Button
              variant="primary"
              size="lg"
              onClick={handleLaunchWithBrief}
              className="w-full sm:w-auto"
            >
              <span>Try ClearScope Free</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => setDemoModalOpen(true)}
              className="w-full sm:w-auto"
            >
              <Play className="h-4 w-4 text-[#9CA3AF]" />
              <span>Watch 1-Min Demo</span>
            </Button>
          </div>

          {/* Interactive Scoping Playground Instrument */}
          <section
            aria-label="ClearScope Interactive Scoping Playground"
            className="mt-12 w-full rounded-[4px] border border-[#22262E] bg-[#111418] overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#22262E] px-4 py-2.5">
              <span className="section-header">00 // INTERACTIVE SCOPING PLAYGROUND</span>
              <button
                type="button"
                onClick={handleLaunchWithBrief}
                className="font-mono text-xs text-[#F97316] hover:text-[#EA580C] inline-flex items-center gap-1 shrink-0"
              >
                <span>OPEN WORKSPACE</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[#22262E]">
              {/* Column 1: Brief Input */}
              <div className="flex flex-col gap-2.5 p-4 min-w-0">
                <div className="flex items-center justify-between">
                  <label htmlFor="playground-brief" className="section-header">
                    01 // BRIEF INPUT
                  </label>
                  <span className="font-mono text-[11px] text-[#6B7280]">{playgroundBrief.length} CHARS</span>
                </div>
                <textarea
                  id="playground-brief"
                  value={playgroundBrief}
                  onChange={(e) => setPlaygroundBrief(e.target.value)}
                  rows={9}
                  className="flex-1 w-full resize-none rounded-[4px] border border-[#22262E] bg-[#161A20] p-3 text-[15px] leading-[1.6] text-[#F3F4F6] placeholder:text-[#6B7280] focus:border-[#323844] focus:outline-none"
                />
              </div>

              {/* Column 2: Clarity & Follow-up Questions */}
              <div className="flex flex-col p-4 min-w-0">
                <div className="flex items-baseline justify-between border-b border-[#22262E] pb-3">
                  <div>
                    <div className="section-header">02 // CLARITY SCORE</div>
                    <div className="mt-1 text-[32px] leading-none font-semibold tabular-nums text-[#F3F4F6]">
                      {scorePct}%
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px] text-[#6B7280] space-y-0.5">
                    <div>BASELINE: 42%</div>
                    <div>RESOLVED: {resolvedCount} / 3</div>
                  </div>
                </div>

                <div className="divide-y divide-[#22262E]">
                  <button
                    type="button"
                    onClick={() => toggleFlag('q1')}
                    className="w-full py-3 text-left transition-colors hover:bg-[#161A20]/60 px-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F3F4F6]">Q1: Auth &amp; Scope</span>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {resolvedFlags.q1 ? 'RESOLVED' : 'PENDING'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#9CA3AF]">
                      {resolvedFlags.q1 ? 'GitHub OAuth confirmed' : 'Click to confirm GitHub OAuth'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleFlag('q2')}
                    className="w-full py-3 text-left transition-colors hover:bg-[#161A20]/60 px-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F3F4F6]">Q2: Output Formats</span>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {resolvedFlags.q2 ? 'SELECTED' : 'PENDING'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#9CA3AF]">
                      {resolvedFlags.q2 ? 'Markdown & GitHub Issues' : 'Click to select export target'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleFlag('q3')}
                    className="w-full py-3 text-left transition-colors hover:bg-[#161A20]/60 px-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F3F4F6]">Q3: Rate Limiting</span>
                      <span
                        className={cn(
                          'font-mono text-[11px]',
                          resolvedFlags.q3 ? 'text-[#6B7280]' : 'text-[#F3F4F6]'
                        )}
                      >
                        {resolvedFlags.q3 ? 'ADDED' : 'MISSING'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#9CA3AF]">
                      {resolvedFlags.q3 ? 'Redis token-bucket caching added' : 'Click to add Redis caching'}
                    </div>
                  </button>
                </div>
              </div>

              {/* Column 3: Live Spec Preview */}
              <div className="flex flex-col gap-2.5 p-4 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="section-header whitespace-nowrap">03 // SPEC</span>
                  <div className="flex items-center gap-1">
                    {[
                      { id: 'prd', label: 'PRD' },
                      { id: 'milestones', label: 'MILESTONES' },
                      { id: 'stack', label: 'STACK' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPlaygroundTab(tab.id)}
                        className={cn(
                          'rounded-[2px] px-2 py-0.5 font-mono text-[11px] transition-colors',
                          playgroundTab === tab.id
                            ? 'bg-[#161A20] text-[#F3F4F6] border border-[#323844]'
                            : 'text-[#6B7280] hover:text-[#9CA3AF]'
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 rounded-[4px] border border-[#22262E] bg-[#161A20] p-3 overflow-x-auto">
                  <div className="mb-2 border-b border-[#22262E] pb-1.5 font-mono text-[11px] text-[#6B7280]">
                    clearscope_spec_v1.md
                  </div>
                  <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#9CA3AF]">
                    <code>{playgroundSnippet}</code>
                  </pre>
                </div>

                <div className="flex items-center justify-between font-mono text-[11px] text-[#6B7280]">
                  <span>GAPS RESOLVED: {resolvedCount}/3</span>
                  <span>FORMAT: MARKDOWN</span>
                </div>
              </div>
            </div>
          </section>

          {/* Grounded 3-Column Workflow Strip */}
          <section
            id="capabilities"
            aria-label="ClearScope workflow stages"
            className="mt-14 w-full border-t border-[#22262E] pt-10 grid grid-cols-1 md:grid-cols-3 gap-8"
          >
            <div className="space-y-2">
              <div className="section-header">01 // TARGETED FOLLOW-UPS</div>
              <p className="text-sm text-[#9CA3AF] leading-relaxed">
                Separates verbatim client facts from vague wording, then ranks the exact questions needed to close ambiguities.
              </p>
              <Link
                to="/intake"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#F97316] hover:underline pt-1"
              >
                <span>OPEN INTAKE</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-2">
              <div className="section-header">02 // SCOPE GAP DETECTION</div>
              <p className="text-sm text-[#9CA3AF] leading-relaxed">
                Audits functional scope, authentication, caching, architecture, and deliverables before engineering estimates drift.
              </p>
              <Link
                to="/gap-radar"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#F97316] hover:underline pt-1"
              >
                <span>OPEN GAP RADAR</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-2">
              <div className="section-header">03 // DELIVERABLE FORGE</div>
              <p className="text-sm text-[#9CA3AF] leading-relaxed">
                Compiles clarified answers into downloadable Markdown PRDs, milestone checklists, and GitHub Issue batches.
              </p>
              <Link
                to="/deliverables"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#F97316] hover:underline pt-1"
              >
                <span>OPEN DELIVERABLES</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#22262E] px-4 sm:px-6 py-4">
        <div className="mx-auto max-w-5xl flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#6B7280]">
          <span>CLEARSCOPE v1.0.4</span>
          <a
            href="https://github.com/Rohit-Pandey10/clearscope"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#9CA3AF]"
          >
            Rohit-Pandey10/clearscope
          </a>
        </div>
      </footer>

      <Modal
        open={demoModalOpen}
        onClose={() => setDemoModalOpen(false)}
        title="ClearScope Workflow"
        subtitle="Brief intake to verified Markdown specification in 3 steps"
      >
        <div className="p-5 space-y-3 text-sm">
          <div className="rounded-[4px] border border-[#22262E] bg-[#161A20] p-3.5">
            <div className="section-header">01 // REQUIREMENT INTAKE</div>
            <p className="mt-1.5 text-xs text-[#9CA3AF]">
              Paste any brief or client message. ClearScope extracts confirmed facts vs. vague words without inventing details, then asks ranked follow-up questions.
            </p>
          </div>
          <div className="rounded-[4px] border border-[#22262E] bg-[#161A20] p-3.5">
            <div className="section-header">02 // SCOPE GAP RADAR</div>
            <p className="mt-1.5 text-xs text-[#9CA3AF]">
              Audit missing security, rate-limiting, export, and architecture controls on a 5-axis completeness radar and resolve risks with one click.
            </p>
          </div>
          <div className="rounded-[4px] border border-[#22262E] bg-[#161A20] p-3.5">
            <div className="section-header">03 // DELIVERABLE FORGE</div>
            <p className="mt-1.5 text-xs text-[#9CA3AF]">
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
