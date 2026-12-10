export const PROJECTS = [
  {
    id: 'clearscope-demo',
    slug: 'clearscope-eight.vercel.app',
    name: 'ClearScope Hackathon Build',
    repo: 'Rohit-Pandey10/clearscope',
    updatedAt: 'Dec 10, 2026',
  },
  {
    id: 'real-estate-portal',
    slug: 'estate-flow.vercel.app',
    name: 'Real Estate Lead Portal',
    repo: 'Rohit-Pandey10/estate-flow',
    updatedAt: 'Dec 08, 2026',
  },
];

export const INITIAL_BRIEF =
  'An application designed to gather requirements from creative/technical project briefs, ask intelligent follow-up questions to clarify requirements, identify missing information, and generate project outputs like PRDs, timelines, and competitive analysis.';

export const PLAYGROUND_DEFAULT_BRIEF =
  'Building a hackathon tool called ClearScope. It ingests messy project briefs, asks follow-up questions to resolve ambiguities, identifies missing requirements, and outputs a complete PRD, task list, and tech stack.';

export const INITIAL_QUESTIONS = [
  {
    id: 'q1',
    title: 'Q1: Authentication & Access',
    prompt: 'Will collaborators require GitHub OAuth or role-based access?',
    kind: 'text',
    status: 'resolved',
    answer: 'GitHub OAuth with basic team invites.',
    draftAnswer: 'GitHub OAuth with basic team invites.',
    resolvedBadge: 'Resolved: Added to Auth Scope',
    category: 'Auth Scope',
  },
  {
    id: 'q2',
    title: 'Q2: Output Formats',
    prompt: 'Should PRDs export to Markdown, PDF, or directly to GitHub Issues & Linear?',
    kind: 'text',
    status: 'pending',
    answer: '',
    draftAnswer: 'Export to Markdown and sync directly to GitHub Issues',
    resolvedBadge: 'Resolved: Added to Deliverables',
    category: 'Export Formats',
  },
  {
    id: 'q3',
    title: 'Q3: Security & Caching Alert',
    prompt: 'Rate-limiting and prompt token caching were not specified in the brief. Add Redis-based caching?',
    kind: 'choice',
    status: 'pending',
    answer: '',
    draftAnswer: '',
    recommendedLabel: 'Yes, Add Redis Caching (Recommended)',
    skipLabel: 'Skip for MVP',
    recommendedAnswer: 'Redis token-bucket rate limiting and prompt caching enabled.',
    skipAnswer: 'Deferred Redis caching for post-MVP milestone.',
    resolvedBadge: 'Resolved: Caching Scope Updated',
    category: 'Rate Limiting',
  },
];

export const INITIAL_GAPS = [
  {
    id: 'gap-rate-limit',
    title: 'API Rate Limiting & Abuse Prevention (Security)',
    risk: 'high',
    status: 'open',
    description:
      "The brief doesn't specify rate limits or API request throttling for LLM extraction endpoints. Risk: High token cost & abuse vulnerability.",
    actionLabel: 'Review Recommendation: Implement Redis Token Bucket Rate Limiter',
    resolvedText: 'Resolved: Express rate limiter + Redis token bucket middleware scoped.',
    recommendation: 'Add Redis rate-limiting middleware to backend API routes',
    axisKey: 'security',
  },
  {
    id: 'gap-export',
    title: 'Export Formats & Integrations (Data & Deliverables)',
    risk: 'medium',
    status: 'open',
    description:
      'Target export endpoints (GitHub Issues vs Linear vs Raw Markdown) require configuration.',
    actionLabel: 'Add to Scope',
    resolvedText: 'Resolved: Markdown download, GitHub Issues sync, and Linear export added.',
    recommendation: 'Define standard Markdown export schemas for GitHub Issue syncing',
    axisKey: 'deliverables',
  },
  {
    id: 'gap-caching',
    title: 'Prompt Token Caching & Fallback Guards (Performance)',
    risk: 'low',
    status: 'open',
    description:
      'Repeated brief analyses would benefit from deterministic token caching and provider failover.',
    actionLabel: 'Add to Scope',
    resolvedText: 'Resolved: Groq -> Gemini -> rules failover + response caching scoped.',
    recommendation: 'Specify token caching strategies for LLM extraction calls',
    axisKey: 'performance',
  },
  {
    id: 'gap-auth',
    title: 'Authentication & Multi-Tenancy (Access Control)',
    risk: 'resolved',
    status: 'resolved',
    description: 'GitHub OAuth confirmed with basic team invites.',
    resolvedText: 'Resolved: GitHub OAuth confirmed with basic team invites.',
    axisKey: 'security',
  },
  {
    id: 'gap-db',
    title: 'Database & State Persistence (Architecture)',
    risk: 'resolved',
    status: 'resolved',
    description: 'MongoDB 30-day TTL draft persistence + local session state confirmed.',
    resolvedText: 'Resolved: Draft persistence & schema validation confirmed.',
    axisKey: 'architecture',
  },
];

export const INITIAL_RECOMMENDATIONS = [
  {
    id: 'rec-1',
    gapId: 'gap-rate-limit',
    text: 'Add Redis rate-limiting middleware to backend API routes',
    priority: 'High',
    applied: false,
  },
  {
    id: 'rec-2',
    gapId: 'gap-caching',
    text: 'Specify token caching strategies for LLM extraction calls',
    priority: 'Medium',
    applied: false,
  },
  {
    id: 'rec-3',
    gapId: 'gap-export',
    text: 'Define standard Markdown export schemas for GitHub Issue syncing',
    priority: 'Low',
    applied: false,
  },
];

export const SPEC_SECTIONS = [
  { id: 'sec-1', title: 'Section 1', label: 'Executive Summary' },
  { id: 'sec-2', title: 'Section 2', label: 'Core Functional Requirements' },
  { id: 'sec-3', title: 'Section 3', label: 'Technical Architecture & Tech Stack' },
  { id: 'sec-4', title: 'Section 4', label: 'Data Models & API Contracts' },
  { id: 'sec-5', title: 'Section 5', label: 'Implementation Milestones & Timeline' },
  { id: 'sec-6', title: 'Section 6', label: 'Security, Rate-Limiting & Caching' },
  { id: 'sec-7', title: 'Section 7', label: 'Sizing & Resource Estimates' },
];

export const DEFAULT_MILESTONES = [
  {
    id: 'm1',
    title: 'Milestone 1: Authentication & Intake Module',
    window: 'Days 1–4',
    status: 'completed',
    tasks: [
      { id: 't1', title: 'Raw brief ingestion & 5,000 char sanitization', done: true, owner: 'Backend' },
      { id: 't2', title: 'GitHub OAuth & project workspace switcher', done: true, owner: 'Full-stack' },
      { id: 't3', title: 'Verbatim quote offset verifier & baseline slots', done: true, owner: 'Backend' },
    ],
  },
  {
    id: 'm2',
    title: 'Milestone 2: Socratic Clarifier Engine',
    window: 'Days 5–8',
    status: 'in_progress',
    tasks: [
      { id: 't4', title: 'Ranked clarifying question generator (Groq/Gemini)', done: true, owner: 'AI Engine' },
      { id: 't5', title: 'Interactive Q&A dialogue & clarity score telemetry', done: true, owner: 'Frontend' },
      { id: 't6', title: 'Inline quote-to-finding highlight synchronization', done: false, owner: 'Frontend' },
    ],
  },
  {
    id: 'm3',
    title: 'Milestone 3: Gap Analysis & Risk Radar',
    window: 'Days 9–12',
    status: 'pending',
    tasks: [
      { id: 't7', title: '5-axis Scope Completeness Radar matrix', done: true, owner: 'Frontend' },
      { id: 't8', title: 'Automated security & rate-limit gap flagging', done: false, owner: 'Backend' },
      { id: 't9', title: 'One-click actionable recommendation patching', done: false, owner: 'Full-stack' },
    ],
  },
  {
    id: 'm4',
    title: 'Milestone 4: Deliverables Forge & GitHub Sync',
    window: 'Days 13–16',
    status: 'pending',
    tasks: [
      { id: 't10', title: 'Markdown PRD generator & section navigator', done: true, owner: 'Frontend' },
      { id: 't11', title: 'GitHub Issues & Linear batch export payload', done: false, owner: 'Integrations' },
      { id: 't12', title: 'Print/PDF report styling & Vercel service deploy', done: false, owner: 'DevOps' },
    ],
  },
];

export const INTEGRATIONS_LIST = [
  {
    id: 'github',
    name: 'GitHub Issues & Repo Sync',
    description: 'Push finalized milestones and functional requirements directly as labeled issues.',
    target: 'Rohit-Pandey10/clearscope',
    connected: true,
    badge: 'Connected',
  },
  {
    id: 'linear',
    name: 'Linear Cycles & Projects',
    description: 'Sync scoped tasks, priority labels, and risk alerts into Linear teams.',
    target: 'ClearScope Engineering',
    connected: false,
    badge: 'Ready to Connect',
  },
  {
    id: 'markdown',
    name: 'Markdown & SOW Export',
    description: 'Download structured clearscope_project_spec.md and printable executive reports.',
    target: 'Local / Clipboard',
    connected: true,
    badge: 'Enabled',
  },
  {
    id: 'mongodb',
    name: 'MongoDB Draft Persistence',
    description: 'Store shareable 30-day TTL scope snapshots via /api/drafts.',
    target: 'Express API (/api/drafts)',
    connected: false,
    badge: 'Optional (ENV)',
  },
];

export function buildMarkdownSpec({
  projectName = 'ClearScope',
  brief,
  questions,
  gaps,
  analysisResult,
  milestones,
}) {
  const resolvedAnswers = questions
    .filter((q) => q.status === 'resolved' && q.answer)
    .map((q) => `- **${q.category || q.title}:** ${q.answer}`);

  const openGaps = gaps
    .filter((g) => g.status !== 'resolved')
    .map((g) => `- [${g.risk.toUpperCase()}] ${g.title}: ${g.description}`);

  const resolvedGaps = gaps
    .filter((g) => g.status === 'resolved')
    .map((g) => `- [RESOLVED] ${g.title}: ${g.resolvedText}`);

  const briefSections = analysisResult?.brief?.sections?.length
    ? analysisResult.brief.sections.map((s) => `- **${s.label}** (${s.status}): ${s.value}`)
    : [
        '- FR-1: Raw Brief Ingestion (markdown, plain text, verbatim verification)',
        '- FR-2: Socratic Questioning Dialog (interactive clarification thread)',
        '- FR-3: Scope Gap & Risk Audit (radar metric, missing scope flagger)',
        '- FR-4: Document Forge (Markdown, PRD, architecture, SOW export)',
        '- FR-5: External Sync (GitHub Issues & Linear API)',
      ];

  const milestoneLines = milestones.map(
    (m) => `- ${m.title} (${m.window}) — ${m.tasks.filter((t) => t.done).length}/${m.tasks.length} complete`
  );

  return `# Project Specification: ${projectName}

## 1. Executive Summary & Problem Statement
${brief}

## 2. Technical Stack & Architecture
- Frontend: React 18, Vite, Tailwind CSS, Lucide Icons, React Router
- Backend: Node.js Express API (/api/analyze, /api/drafts, /api/health), Helmet, Rate Limiter
- AI Engine: Groq -> Gemini -> Deterministic Rules Failover + Verbatim Quote Verifier
- Database: MongoDB (Optional 30-day TTL Drafts) + Client Session Persistence
- Deployment: Vercel Multi-Service Routing (Frontend + Backend API)

## 3. Core Functional Requirements
${briefSections.join('\n')}

## 4. Clarified Decisions & Stakeholder Answers
${resolvedAnswers.length ? resolvedAnswers.join('\n') : '- Pending initial stakeholder responses.'}

## 5. Implementation Milestones (${milestones.length} Phases)
${milestoneLines.join('\n')}

## 6. Security, Rate-Limiting & Gap Matrix
${[...resolvedGaps, ...openGaps].join('\n')}

## 7. Sizing & Resource Estimates
- Target Timeline: 2–3 Weeks (4 structured milestones)
- Scope Items Tracked: ${milestones.reduce((acc, m) => acc + m.tasks.length, 0)} tasks
- Audit Readiness: ${openGaps.length === 0 ? 'All identified gaps resolved' : `${openGaps.length} active gap(s) remaining`}
`;
}

export function mapAnalysisToWorkspace(result) {
  const mappedQuestions = (result.questions || []).map((q, idx) => ({
    id: q.id || `q-${idx + 1}`,
    title: `Q${idx + 1}: ${q.linkedTo?.key ? q.linkedTo.key.toUpperCase() : 'Requirement Clarification'}`,
    prompt: q.text,
    kind: 'text',
    status: 'pending',
    answer: '',
    draftAnswer: '',
    resolvedBadge: 'Resolved: Added to Scope',
    category: q.linkedTo?.key ? q.linkedTo.key : 'Clarification',
    linkedTo: q.linkedTo,
  }));

  const mappedGaps = (result.baseline || []).map((b) => {
    const isCovered = b.status === 'covered';
    const isUnclear = b.status === 'unclear';
    return {
      id: `gap-${b.key}`,
      title: `${b.label} (${b.key})`,
      risk: isCovered ? 'resolved' : isUnclear ? 'medium' : 'high',
      status: isCovered ? 'resolved' : 'open',
      description: isCovered
        ? `Confirmed from brief (${b.itemIds?.length || 1} verified item).`
        : isUnclear
          ? 'Mentioned with vague wording in the brief; requires concrete acceptance criteria.'
          : 'Not mentioned in the initial client message. Missing baseline requirement.',
      actionLabel: isUnclear ? 'Clarify & Add to Scope' : 'Add Baseline Requirement to Scope',
      resolvedText: `Resolved: ${b.label} confirmed in scope.`,
      recommendation: `Define ${b.label.toLowerCase()} explicitly before implementation`,
      axisKey:
        b.key === 'scope'
          ? 'functional'
          : b.key === 'acceptance'
            ? 'security'
            : b.key === 'timeline'
              ? 'performance'
              : b.key === 'content'
                ? 'deliverables'
                : 'architecture',
    };
  });

  const openGaps = mappedGaps.filter((g) => g.status !== 'resolved');
  const mappedRecs = openGaps.slice(0, 3).map((g, idx) => ({
    id: `rec-${idx + 1}`,
    gapId: g.id,
    text: g.recommendation,
    priority: g.risk === 'high' ? 'High' : g.risk === 'medium' ? 'Medium' : 'Low',
    applied: false,
  }));

  const checklistTasks = (result.checklist || []).map((c, idx) => ({
    id: c.id || `task-${idx + 1}`,
    title: c.text,
    done: c.kind !== 'open',
    owner: c.kind === 'open' ? 'Needs Client' : 'Engineering',
  }));

  const mappedMilestones = [
    {
      id: 'm-live-1',
      title: 'Milestone 1: Confirmed Deliverables & Setup',
      window: 'Week 1',
      status: 'in_progress',
      tasks: checklistTasks.filter((t) => t.done).length
        ? checklistTasks.filter((t) => t.done)
        : [{ id: 't-init', title: 'Initialize project architecture from brief', done: true, owner: 'Engineering' }],
    },
    {
      id: 'm-live-2',
      title: 'Milestone 2: Open Items & Client Sign-off',
      window: 'Week 2',
      status: 'pending',
      tasks: checklistTasks.filter((t) => !t.done).length
        ? checklistTasks.filter((t) => !t.done)
        : [{ id: 't-qa', title: 'Final review & production deployment', done: false, owner: 'QA' }],
    },
  ];

  return {
    mappedQuestions,
    mappedGaps,
    mappedRecs,
    mappedMilestones,
  };
}
