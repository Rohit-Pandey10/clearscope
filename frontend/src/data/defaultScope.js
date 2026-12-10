export const PROJECTS = [
  {
    id: 'northstar-studio',
    slug: 'northstar-studio',
    name: 'Northstar Studio — Website Redesign',
    repo: 'Northstar Studio',
    updatedAt: 'Dec 10, 2026',
  },
  {
    id: 'real-estate-portal',
    slug: 'estate-flow',
    name: 'EstateFlow — Lead Portal',
    repo: 'EstateFlow Realty',
    updatedAt: 'Dec 08, 2026',
  },
];

export const INITIAL_BRIEF =
  'We need a modern website for Northstar Studio that can launch quickly and help us get more customers, with a portfolio showcase, team bios, and an inquiry form.';

export const PLAYGROUND_DEFAULT_BRIEF = INITIAL_BRIEF;

export const INITIAL_QUESTIONS = [
  {
    id: 'q1',
    title: 'Primary Audience',
    prompt: 'Who is the primary audience visiting the new Northstar Studio website?',
    kind: 'text',
    status: 'resolved',
    answer: 'B2B founders and product teams looking for brand and web design.',
    draftAnswer: 'B2B founders and product teams looking for brand and web design.',
    resolvedBadge: 'Confirmed',
    category: 'Audience',
  },
  {
    id: 'q2',
    title: 'Pages Required for Launch',
    prompt: 'Which pages need to be ready on day one (e.g., Home, Work, About, Contact)?',
    kind: 'text',
    status: 'pending',
    answer: '',
    draftAnswer: 'Home, Selected Work, About, and a Contact inquiry page.',
    resolvedBadge: 'Confirmed',
    category: 'Launch Scope',
  },
  {
    id: 'q3',
    title: 'Target Launch Date',
    prompt: '“Launch quickly” is open to interpretation — should we target a specific launch window?',
    kind: 'choice',
    status: 'pending',
    answer: '',
    draftAnswer: '',
    recommendedLabel: 'Confirm 3-week launch window (Recommended)',
    skipLabel: 'Decide timeline later',
    recommendedAnswer: 'Target a 3-week launch with weekly check-ins every Friday.',
    skipAnswer: 'Timeline to be confirmed after initial wireframes.',
    resolvedBadge: 'Confirmed',
    category: 'Timeline',
  },
];

export const INITIAL_GAPS = [
  {
    id: 'gap-rate-limit',
    title: 'Target launch date & review cadence',
    risk: 'high',
    status: 'open',
    description:
      'The message says “launch quickly” without a calendar date or review milestones.',
    actionLabel: 'Add 3-week launch plan',
    resolvedText: 'Target launch window and weekly Friday reviews added to the brief.',
    recommendation: 'Set a clear launch date and weekly client review check-ins',
    axisKey: 'performance',
  },
  {
    id: 'gap-export',
    title: 'Exact page count & content ownership',
    risk: 'medium',
    status: 'open',
    description:
      'Clarify which pages are included at launch and who supplies the copy and case study images.',
    actionLabel: 'Confirm launch pages',
    resolvedText: 'Confirmed 4 launch pages with client-supplied photos and team bios.',
    recommendation: 'List the exact launch pages and confirm who provides copy & photos',
    axisKey: 'deliverables',
  },
  {
    id: 'gap-caching',
    title: 'Success goal for “more customers”',
    risk: 'low',
    status: 'open',
    description:
      'Define what counts as a conversion (e.g., inquiry form submissions or booked intro calls).',
    actionLabel: 'Define conversion goal',
    resolvedText: 'Primary goal set to booked intro calls via the inquiry form.',
    recommendation: 'Define one clear customer conversion goal for the inquiry form',
    axisKey: 'functional',
  },
  {
    id: 'gap-auth',
    title: 'Primary audience & positioning',
    risk: 'resolved',
    status: 'resolved',
    description: 'B2B founders and product teams looking for brand and web design.',
    resolvedText: 'Target audience confirmed as B2B founders and product teams.',
    axisKey: 'security',
  },
  {
    id: 'gap-db',
    title: 'Core deliverable & brand showcase',
    risk: 'resolved',
    status: 'resolved',
    description: 'Website redesign featuring portfolio showcase, team bios, and inquiry form.',
    resolvedText: 'Core website structure and inquiry flow confirmed.',
    axisKey: 'architecture',
  },
];

export const INITIAL_RECOMMENDATIONS = [
  {
    id: 'rec-1',
    gapId: 'gap-rate-limit',
    text: 'Set a clear launch date and weekly client review check-ins',
    priority: 'High',
    applied: false,
  },
  {
    id: 'rec-2',
    gapId: 'gap-export',
    text: 'List the exact launch pages and confirm who provides copy & photos',
    priority: 'Medium',
    applied: false,
  },
  {
    id: 'rec-3',
    gapId: 'gap-caching',
    text: 'Define one clear customer conversion goal for the inquiry form',
    priority: 'Low',
    applied: false,
  },
];

export const SPEC_SECTIONS = [
  { id: 'sec-1', title: 'Section 1', label: 'Request Summary' },
  { id: 'sec-2', title: 'Section 2', label: 'Confirmed Scope' },
  { id: 'sec-3', title: 'Section 3', label: 'Decisions & Answers' },
  { id: 'sec-4', title: 'Section 4', label: 'Action Checklist' },
  { id: 'sec-5', title: 'Section 5', label: 'Open Details & Next Steps' },
  { id: 'sec-6', title: 'Section 6', label: 'Timeline & Readiness' },
];

export const DEFAULT_MILESTONES = [
  {
    id: 'm1',
    title: 'Phase 1: Discovery & Content Gathering',
    window: 'Week 1',
    status: 'completed',
    tasks: [
      { id: 't1', title: 'Confirm target audience and core pages', done: true, owner: 'Client & Lead' },
      { id: 't2', title: 'Collect portfolio case studies, logo, and team photos', done: true, owner: 'Client' },
      { id: 't3', title: 'Approve sitemap and page structure', done: true, owner: 'Design' },
    ],
  },
  {
    id: 'm2',
    title: 'Phase 2: Design & Messaging',
    window: 'Week 2',
    status: 'in_progress',
    tasks: [
      { id: 't4', title: 'Create visual direction for homepage & portfolio', done: true, owner: 'Design' },
      { id: 't5', title: 'Write clear headlines and inquiry call-to-action', done: true, owner: 'Copy' },
      { id: 't6', title: 'Review desktop & mobile layout with client', done: false, owner: 'Client' },
    ],
  },
  {
    id: 'm3',
    title: 'Phase 3: Build & Launch Readiness',
    window: 'Week 3',
    status: 'pending',
    tasks: [
      { id: 't7', title: 'Build responsive pages and inquiry form', done: true, owner: 'Build' },
      { id: 't8', title: 'Test form notifications, links, and mobile polish', done: false, owner: 'QA' },
      { id: 't9', title: 'Final sign-off and live domain launch', done: false, owner: 'Launch' },
    ],
  },
];

export const INTEGRATIONS_LIST = [
  {
    id: 'markdown',
    name: 'Brief & Summary Export',
    description: 'Download a clean project brief or copy a summary straight to your clipboard.',
    target: 'Local download / Clipboard',
    connected: true,
    badge: 'Active',
  },
  {
    id: 'github',
    name: 'GitHub Issues',
    description: 'Turn confirmed action items into ready-to-assign tasks for your engineering team.',
    target: 'Optional repository sync',
    connected: false,
    badge: 'Available',
  },
  {
    id: 'linear',
    name: 'Linear Projects',
    description: 'Send clarified scope decisions and milestones directly to a Linear team.',
    target: 'Workspace export',
    connected: false,
    badge: 'Available',
  },
  {
    id: 'mongodb',
    name: 'Shareable Links',
    description: 'Save a private 30-day link so clients and teammates can review the same findings.',
    target: 'Server draft storage',
    connected: false,
    badge: 'Optional',
  },
];

export function buildMarkdownSpec({
  projectName = 'ClearScope Request',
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
    .map((g) => `- [Needs attention] ${g.title}: ${g.description}`);

  const resolvedGaps = gaps
    .filter((g) => g.status === 'resolved')
    .map((g) => `- [Confirmed] ${g.title}: ${g.resolvedText}`);

  const briefSections = analysisResult?.brief?.sections?.length
    ? analysisResult.brief.sections.map((s) => `- **${s.label}** (${s.status}): ${s.value}`)
    : [
        '- **Website Redesign:** Portfolio showcase, team bios, and customer inquiry form',
        '- **Audience:** B2B founders and product teams',
        '- **Launch Plan:** Core pages ready for launch with clear review milestones',
      ];

  const milestoneLines = milestones.map(
    (m) => `- ${m.title} (${m.window}) — ${m.tasks.filter((t) => t.done).length}/${m.tasks.length} complete`
  );

  return `# Project Brief: ${projectName}

## 1. Original Request Summary
${brief}

## 2. Confirmed Scope
${briefSections.join('\n')}

## 3. Clarified Decisions & Answers
${resolvedAnswers.length ? resolvedAnswers.join('\n') : '- Waiting for initial client responses.'}

## 4. Action Checklist & Phases (${milestones.length} Phases)
${milestoneLines.join('\n')}

## 5. Missing Details & Confirmations
${[...resolvedGaps, ...openGaps].join('\n')}

## 6. Timeline & Readiness
- Target Schedule: ${milestones.length} phases
- Action Items Tracked: ${milestones.reduce((acc, m) => acc + m.tasks.length, 0)} items
- Status: ${openGaps.length === 0 ? 'All identified details confirmed' : `${openGaps.length} detail(s) still open`}
`;
}

export function mapAnalysisToWorkspace(result) {
  const keyLabels = {
    scope: 'Deliverable Scope',
    timeline: 'Timeline & Launch Date',
    content: 'Content & Assets',
    acceptance: 'Sign-off & Revisions',
    budget: 'Budget & Constraints',
  };

  const mappedQuestions = (result.questions || []).map((q, idx) => {
    const rawKey = q.linkedTo?.key;
    const friendlyTitle = (rawKey && keyLabels[rawKey]) || `Follow-up ${idx + 1}`;
    return {
      id: q.id || `q-${idx + 1}`,
      title: friendlyTitle,
      prompt: q.text,
      kind: 'text',
      status: 'pending',
      answer: '',
      draftAnswer: '',
      resolvedBadge: 'Confirmed',
      category: friendlyTitle,
      linkedTo: q.linkedTo,
    };
  });

  const mappedGaps = (result.baseline || []).map((b) => {
    const isCovered = b.status === 'covered';
    const isUnclear = b.status === 'unclear';
    return {
      id: `gap-${b.key}`,
      title: b.label,
      risk: isCovered ? 'resolved' : isUnclear ? 'medium' : 'high',
      status: isCovered ? 'resolved' : 'open',
      description: isCovered
        ? `Confirmed directly from the client message (${b.itemIds?.length || 1} source highlight).`
        : isUnclear
          ? 'Mentioned with vague wording in the message and needs a concrete decision.'
          : 'Not mentioned in the original message yet.',
      actionLabel: isUnclear ? 'Clarify & confirm' : 'Add to brief',
      resolvedText: `${b.label} confirmed in the project brief.`,
      recommendation: `Confirm ${b.label.toLowerCase()} with the client`,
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
    owner: c.kind === 'open' ? 'Needs Client' : 'Confirmed',
  }));

  const mappedMilestones = [
    {
      id: 'm-live-1',
      title: 'Phase 1: Confirmed Deliverables',
      window: 'Week 1',
      status: 'in_progress',
      tasks: checklistTasks.filter((t) => t.done).length
        ? checklistTasks.filter((t) => t.done)
        : [{ id: 't-init', title: 'Confirm project goals from client message', done: true, owner: 'Team' }],
    },
    {
      id: 'm-live-2',
      title: 'Phase 2: Open Items & Client Sign-off',
      window: 'Week 2',
      status: 'pending',
      tasks: checklistTasks.filter((t) => !t.done).length
        ? checklistTasks.filter((t) => !t.done)
        : [{ id: 't-qa', title: 'Final review and client sign-off', done: false, owner: 'Client' }],
    },
  ];

  return {
    mappedQuestions,
    mappedGaps,
    mappedRecs,
    mappedMilestones,
  };
}
