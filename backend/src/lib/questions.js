const DOMAIN_RE =
  /\b(real estate|restaurant|cafe|bakery|gym|fitness|clinic|dental|hospital|salon|spa|hotel|travel|agency|portfolio|saas|ecommerce|e-commerce|education|school|course|podcast|event|legal|law firm|consulting|fashion|jewelry|jewellery|grocery|pharmacy)\b/i;

const APP_RE = /\b(mobile apps?|ios apps?|android apps?|web apps?|apps?|dashboards?|crm|chatbots?|portals?)\b/i;
const STORE_RE = /\b(e-?commerce|online stores?|shopify|stores?|shops?|checkout|cart)\b/i;
const BRAND_RE = /\b(logos?|branding|posters?|reels?|videos?|mockups?|prototypes?)\b/i;
const LANDING_RE = /\blanding pages?\b/i;

const SIMPLE_TERMS = new Set(['simple', 'simple sa', 'basic', 'proper', 'standard', 'minimal', 'minimalist']);
const PEOPLE_APPROVERS_RE = /\b(the team|our team|my team|stakeholders|management)\b/i;
const PAGE_COUNT_RE = /\b\d+\s*(?:pages?|screens?|sections?|views?|tabs?)\b/i;
const USER_COUNT_RE = /\b\d[\d,]*\s*(?:\+?\s*)?(?:users?|customers?|members?|visitors?|people|buyers?|active)\b/i;

const TIGHT_DEADLINE_RE =
  /\b(asap|as soon as possible|urgent|urgently|quickly|quick turnaround|quick|fast|immediately|tomorrow|today|this week|by end of week|end of week|eow|jaldi|fatafat|soon|[1-5]\s*days?|[12]\s*weeks?)\b/i;
const LARGE_SCOPE_RE =
  /\b(e-?commerce(?:\s+(?:store|site|platform))?|online store|marketplace|crm|saas|web app|mobile app|dashboard|scalable|admin panel|full\s+\w+|complete\s+\w+|all features|and more|etc\.?|and so on)\b/i;
const LOW_BUDGET_RE =
  /\b(cheap|low budget|tight budget|small budget|budget-friendly|affordable|inexpensive|sasta|kam budget)\b/i;
const HIGH_END_SCOPE_RE =
  /\b(premium|luxury|custom|scalable|enterprise|e-?commerce|marketplace|mobile app|saas|crm|full\s+\w+)\b/i;
const SIMPLE_SIGNAL_RE = /\b(simple sa|simple|minimal|minimalist|basic)\b/i;

const STOPWORDS = new Set([
  'a', 'an', 'the', 'to', 'for', 'of', 'in', 'on', 'is', 'are', 'be', 'do', 'we', 'you', 'your',
  'and', 'or', 'it', 'that', 'this', 'with', 'about', 'what', 'which', 'how', 'when', 'who',
  'could', 'should', 'would', 'will', 'can', 'need', 'want', 'youve', 'mentioned', 'wrote', 'said',
]);

/**
 * Plain-English question bank: 5 human-friendly templates for each of the 5 baseline areas.
 * Every template takes { quote, subject, subjectWithFeatures } and stays warm and jargon-free.
 */
export const QUESTION_BANK = {
  scope: [
    {
      id: 'scope-v1-list',
      priority: 'blocking',
      build: ({ quote, subject }) =>
        `You mentioned "${quote}" — what exact pages or features do you need in the first version of ${subject}?`,
    },
    {
      id: 'scope-page-count',
      priority: 'blocking',
      build: ({ quote, subject }) =>
        `About "${quote}" — roughly how many pages or screens are you picturing for ${subject}?`,
    },
    {
      id: 'scope-user-count',
      priority: 'blocking',
      build: ({ quote }) =>
        `For "${quote}", roughly how many users or customers do you expect at launch?`,
    },
    {
      id: 'scope-leave-out',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `When you say "${quote}", is there anything we can save for later so version 1 stays focused?`,
    },
    {
      id: 'scope-visitor-actions',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `For "${quote}", what are the top 2–3 things a visitor should be able to do right away?`,
    },
  ],
  timeline: [
    {
      id: 'timeline-exact-date',
      priority: 'blocking',
      build: ({ quote, subject }) =>
        `You mentioned "${quote}" — what exact date do you want ${subject} to go live by?`,
    },
    {
      id: 'timeline-hard-or-flex',
      priority: 'blocking',
      build: ({ quote }) =>
        `About "${quote}" — is there a fixed event or launch tied to it, or is the date flexible?`,
    },
    {
      id: 'timeline-feedback-window',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `To stay on track for "${quote}", when can you share the content and first round of feedback?`,
    },
    {
      id: 'timeline-phased',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `Since you mentioned "${quote}", would you rather launch a smaller first version early or wait for everything together?`,
    },
    {
      id: 'timeline-blackout',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `Planning around "${quote}", are there any dates when you won't be available to review?`,
    },
  ],
  content: [
    {
      id: 'content-owner',
      priority: 'blocking',
      build: ({ quote, subjectWithFeatures, ctx }) => {
        if (ctx?.isStore) {
          return `For "${quote}" (${subjectWithFeatures}), who is providing the product photos, prices, descriptions, and logo?`;
        }
        if (ctx?.hasMenu) {
          return `For "${quote}" (${subjectWithFeatures}), who will send the menu items, prices, photos, and logo?`;
        }
        if (ctx?.isApp) {
          return `For "${quote}" (${subjectWithFeatures}), who is writing the screen text and sending the app icon and brand colors?`;
        }
        return `For "${quote}" (${subjectWithFeatures}), who is writing the text and sending the photos and logo?`;
      },
    },
    {
      id: 'content-ready-state',
      priority: 'blocking',
      build: ({ quote }) =>
        `About "${quote}" — are your copy, images, and logo already ready, or still being put together?`,
    },
    {
      id: 'content-brand-look',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `For "${quote}", do you already have brand colors and fonts, or should I suggest a look?`,
    },
    {
      id: 'content-placeholder',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `For "${quote}", should we start with sample text and swap in your final wording later?`,
    },
    {
      id: 'content-details',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `For "${quote}", are there any specific links, reviews, or photos you definitely want on the page?`,
    },
  ],
  acceptance: [
    {
      id: 'acceptance-signoff',
      priority: 'blocking',
      build: ({ quote, subjectWithFeatures }) =>
        `For "${quote}" (${subjectWithFeatures}), who gives the final okay and how many rounds of changes should we include?`,
    },
    {
      id: 'acceptance-reviewers',
      priority: 'blocking',
      build: ({ quote }) =>
        `About "${quote}" — is one person approving changes, or will a group review it together?`,
    },
    {
      id: 'acceptance-ready-check',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `How will you know "${quote}" is finished and ready to publish (for example, mobile check or speed)?`,
    },
    {
      id: 'acceptance-staging',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `For "${quote}", would you like a private preview link to click through before we go live?`,
    },
    {
      id: 'acceptance-handoff',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `Once "${quote}" is approved, do you need help publishing it or just the finished files?`,
    },
  ],
  budget: [
    {
      id: 'budget-range',
      priority: 'blocking',
      build: ({ quote, subject }) =>
        `For "${quote}" (${subject}), what budget range are you hoping to stay within?`,
    },
    {
      id: 'budget-hard-cap',
      priority: 'blocking',
      build: ({ quote }) =>
        `About "${quote}" — do you have a hard top limit on budget that we shouldn't cross?`,
    },
    {
      id: 'budget-extras',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `For "${quote}", does your budget need to cover hosting, domain, or any paid tools too?`,
    },
    {
      id: 'budget-platform',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `For "${quote}", is there a tool or platform you already use (like Shopify, WordPress, or Stripe) that we should stick with?`,
    },
    {
      id: 'budget-tradeoff',
      priority: 'nice_to_know',
      build: ({ quote }) =>
        `For "${quote}", if we need to balance cost and features, which features matter most to you?`,
    },
  ],
};

function formatList(items) {
  if (!items.length) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function cleanQuote(q) {
  return String(q || '').replace(/\s+/g, ' ').trim();
}

export function buildQuestionContext(source, items) {
  const confirmed = items.filter((i) => i.status === 'confirmed');
  const deliverables = confirmed
    .filter((i) => i.category === 'deliverable')
    .map((i) => cleanQuote(i.quote))
    .filter(Boolean);

  const features = [];
  const seenFeat = new Set();
  for (const item of confirmed) {
    if (item.category !== 'feature') continue;
    const q = cleanQuote(item.quote);
    const key = q.toLowerCase();
    if (q && !seenFeat.has(key)) {
      seenFeat.add(key);
      features.push(q);
    }
  }

  const domainMatch = String(source || '').match(DOMAIN_RE);
  const domain = domainMatch ? domainMatch[1].toLowerCase() : null;
  const primaryDeliverable = deliverables[0] || null;

  let subject = 'this project';
  if (primaryDeliverable) {
    const lowerDeliv = primaryDeliverable.toLowerCase();
    subject =
      domain && !lowerDeliv.includes(domain)
        ? `the ${domain} ${lowerDeliv}`
        : `the ${lowerDeliv}`;
  } else if (domain) {
    subject = `your ${domain} project`;
  }

  const topFeatures = features.slice(0, 2);
  const featuresLabel = formatList(topFeatures);
  const subjectWithFeatures = featuresLabel ? `${subject} (with ${featuresLabel})` : subject;

  const combinedScope = `${primaryDeliverable || ''} ${source || ''}`;
  const isStore = STORE_RE.test(combinedScope);
  const isApp = !isStore && APP_RE.test(primaryDeliverable || '');
  const isBrandOnly =
    !isStore &&
    !isApp &&
    Boolean(primaryDeliverable) &&
    BRAND_RE.test(primaryDeliverable) &&
    !/website|site|landing|page/i.test(primaryDeliverable);
  const isLanding = LANDING_RE.test(primaryDeliverable || '');
  const hasMenu = features.some((f) => /\bmenu\b/i.test(f)) || /\bmenu\b/i.test(source || '');
  const hasAuthOrBooking = features.some((f) =>
    /\b(log-?in|sign[- ]?up|booking|checkout|payments?)\b/i.test(f)
  );

  return {
    domain,
    primaryDeliverable,
    features: topFeatures,
    allFeatures: features,
    featuresLabel,
    subject,
    subjectWithFeatures,
    isStore,
    isApp,
    isBrandOnly,
    isLanding,
    hasMenu,
    hasAuthOrBooking,
  };
}

/**
 * Picks a literal substring anchor from `source` so even missing-baseline / missing-number
 * questions always reference an exact phrase the client actually wrote.
 */
export function pickAnchorQuote(source, items) {
  const src = String(source || '');
  if (!src.trim()) return '';

  const deliverable = items.find((i) => i.category === 'deliverable' && src.includes(i.quote));
  if (deliverable) return deliverable.quote;

  const feature = items.find((i) => i.category === 'feature' && src.includes(i.quote));
  if (feature) return feature.quote;

  const anyItem = items.find((i) => i.quote && src.includes(i.quote));
  if (anyItem) return anyItem.quote;

  // Fallback: first short phrase (up to 5 words) directly sliced from source
  const m = src.match(/[\p{L}\p{N}][^\n.!?]{1,42}/u);
  if (m) {
    const words = m[0].trim().split(/\s+/);
    const slice = words.slice(0, Math.min(4, words.length)).join(' ');
    if (src.includes(slice)) return slice;
  }
  return src.trim().slice(0, 40);
}

/**
 * Generates a single prompt-tailored question for a missing baseline area (legacy helper).
 */
export function questionForMissing(key, ctx, anchorQuote = '') {
  const quote = anchorQuote || ctx.primaryDeliverable || ctx.subject;
  const bank = QUESTION_BANK[key];
  if (bank && bank.length) {
    return bank[0].build({ quote, subject: ctx.subject, subjectWithFeatures: ctx.subjectWithFeatures, ctx });
  }
  return `For "${quote}", could you share any missing details for ${ctx.subject}?`;
}

/**
 * Generates 1–2 plain-English questions for a missing baseline area, including missing numbers
 * (budget, page count, user count, deadline) anchored to an exact literal quote in `source`.
 */
export function questionsForMissing(key, anchorQuote, ctx, source) {
  if (!anchorQuote || !source.includes(anchorQuote)) return [];
  const bank = QUESTION_BANK[key] || [];
  if (!bank.length) return [];

  const params = {
    quote: anchorQuote,
    subject: ctx.subject,
    subjectWithFeatures: ctx.subjectWithFeatures,
    ctx,
  };

  const out = [
    {
      baselineArea: key,
      verbatimQuote: anchorQuote,
      questionText: bank[0].build(params),
      priority: bank[0].priority,
      linkedTo: { type: 'missing', key },
      tier: 2,
    },
  ];

  // Missing numbers: page/screen count when scope is missing; budget cap / extras when budget missing
  if (key === 'scope' && !PAGE_COUNT_RE.test(source) && bank[1]) {
    out.push({
      baselineArea: 'scope',
      verbatimQuote: anchorQuote,
      questionText: bank[1].build(params),
      priority: bank[1].priority,
      linkedTo: { type: 'missing', key: 'scope' },
      tier: 2,
    });
  } else if (key === 'timeline' && bank[1]) {
    out.push({
      baselineArea: 'timeline',
      verbatimQuote: anchorQuote,
      questionText: bank[1].build(params),
      priority: 'nice_to_know',
      linkedTo: { type: 'missing', key: 'timeline' },
      tier: 2,
    });
  } else if (key === 'content' && bank[1]) {
    out.push({
      baselineArea: 'content',
      verbatimQuote: anchorQuote,
      questionText: bank[1].build(params),
      priority: 'nice_to_know',
      linkedTo: { type: 'missing', key: 'content' },
      tier: 2,
    });
  } else if (key === 'budget' && bank[2]) {
    out.push({
      baselineArea: 'budget',
      verbatimQuote: anchorQuote,
      questionText: bank[2].build(params),
      priority: 'nice_to_know',
      linkedTo: { type: 'missing', key: 'budget' },
      tier: 2,
    });
  }

  return out;
}

/**
 * Generates 2–3 distinct, easy-to-understand questions for a verified unclear/vague span
 * covering: unquantified words, "etc./and more/and so on", unnamed people, relative dates,
 * budget wording, and style words.
 */
export function questionsForUnclear(item, ctx, source) {
  const rawQuote = item.quote;
  if (!rawQuote || (source && !source.includes(rawQuote))) return [];
  const quote = rawQuote;
  const kind = item.vague?.kind || item.category;
  const termLower = (item.vague?.term || quote).toLowerCase();
  const linkedTo = { type: 'unclear', itemId: item.id };

  // 1. Open-ended list ("etc.", "and more", "and so on")
  if (kind === 'openEnded') {
    return [
      {
        baselineArea: 'scope',
        verbatimQuote: quote,
        questionText: `You wrote "${quote}" — what exact features or items do you want included in that list?`,
        priority: 'blocking',
        linkedTo,
        tier: 1,
      },
      {
        baselineArea: 'scope',
        verbatimQuote: quote,
        questionText: `Beyond what you wrote before "${quote}", which extras are must-haves for launch vs. nice to add later?`,
        priority: 'nice_to_know',
        linkedTo,
        tier: 1,
      },
    ];
  }

  // 2. Unnamed people ("the team", "users", "stakeholders")
  if (kind === 'people') {
    if (PEOPLE_APPROVERS_RE.test(termLower)) {
      return [
        {
          baselineArea: 'acceptance',
          verbatimQuote: quote,
          questionText: `You mentioned "${quote}" — who is the one person giving the final okay before launch?`,
          priority: 'blocking',
          linkedTo,
          tier: 1,
        },
        {
          baselineArea: 'acceptance',
          verbatimQuote: quote,
          questionText: `Will "${quote}" send feedback together in one round, or review separately?`,
          priority: 'nice_to_know',
          linkedTo,
          tier: 1,
        },
      ];
    }
    return [
      {
        baselineArea: 'scope',
        verbatimQuote: quote,
        questionText: `You mentioned "${quote}" — roughly how many people do you expect, and what do they need to do first?`,
        priority: 'blocking',
        linkedTo,
        tier: 1,
      },
      {
        baselineArea: 'scope',
        verbatimQuote: quote,
        questionText: `Will all "${quote}" see the same screens, or do different roles need different access?`,
        priority: 'nice_to_know',
        linkedTo,
        tier: 1,
      },
    ];
  }

  // 3. Relative dates & timeline words ("soon", "ASAP", "by end of month", "quickly", "fast")
  if (kind === 'timeline' || item.baseline === 'timeline' || kind === 'date') {
    return [
      {
        baselineArea: 'timeline',
        verbatimQuote: quote,
        questionText: `You mentioned "${quote}" — what exact date does ${ctx.subject} need to be live by?`,
        priority: 'blocking',
        linkedTo,
        tier: 1,
      },
      {
        baselineArea: 'timeline',
        verbatimQuote: quote,
        questionText: `About "${quote}" — is there a fixed event behind it, or is the date flexible if needed?`,
        priority: 'nice_to_know',
        linkedTo,
        tier: 1,
      },
    ];
  }

  // 4. Unquantified size / scale words ("scalable", "some", "a few", "many", "several")
  if (kind === 'size') {
    if (termLower === 'scalable') {
      const qs = [
        {
          baselineArea: 'scope',
          verbatimQuote: quote,
          questionText: `You mentioned "${quote}" — roughly how many users or orders should ${ctx.subject} handle in the first 6 months?`,
          priority: 'blocking',
          linkedTo,
          tier: 1,
        },
        {
          baselineArea: 'budget',
          verbatimQuote: quote,
          questionText: `To plan "${quote}" properly, are you expecting simple growth later or heavy traffic on day one?`,
          priority: 'nice_to_know',
          linkedTo,
          tier: 1,
        },
      ];
      return qs;
    }
    return [
      {
        baselineArea: 'scope',
        verbatimQuote: quote,
        questionText: `When you say "${quote}" for ${ctx.subject}, roughly how many pages, screens, or items do you picture?`,
        priority: 'blocking',
        linkedTo,
        tier: 1,
      },
      {
        baselineArea: 'scope',
        verbatimQuote: quote,
        questionText: `Which specific items should we count inside "${quote}" so nothing gets missed?`,
        priority: 'nice_to_know',
        linkedTo,
        tier: 1,
      },
    ];
  }

  // 5. Vague budget wording ("cheap", "affordable", "low budget")
  if (kind === 'budget' || item.baseline === 'budget') {
    return [
      {
        baselineArea: 'budget',
        verbatimQuote: quote,
        questionText: `You mentioned "${quote}" — what budget range feels comfortable for ${ctx.subject}?`,
        priority: 'blocking',
        linkedTo,
        tier: 1,
      },
      {
        baselineArea: 'budget',
        verbatimQuote: quote,
        questionText: `To keep "${quote}" realistic, which features matter most if we need to trim scope?`,
        priority: 'nice_to_know',
        linkedTo,
        tier: 1,
      },
    ];
  }

  // 6. Unclear content / acceptance spans
  if (item.baseline === 'content') {
    return [
      {
        baselineArea: 'content',
        verbatimQuote: quote,
        questionText: `About "${quote}" for ${ctx.subject}, which text, photos, or brand files are ready vs. still needed?`,
        priority: 'blocking',
        linkedTo,
        tier: 1,
      },
      {
        baselineArea: 'content',
        verbatimQuote: quote,
        questionText: `When will "${quote}" be ready to share so we don't block the build?`,
        priority: 'nice_to_know',
        linkedTo,
        tier: 1,
      },
    ];
  }
  if (item.baseline === 'acceptance') {
    return [
      {
        baselineArea: 'acceptance',
        verbatimQuote: quote,
        questionText: `About "${quote}" for ${ctx.subject}, how many rounds of changes and who signs off?`,
        priority: 'blocking',
        linkedTo,
        tier: 1,
      },
    ];
  }

  // 7. Subjective style words ("modern", "clean", "simple", "professional", "premium", "sleek")
  if (kind === 'style') {
    if (SIMPLE_TERMS.has(termLower)) {
      return [
        {
          baselineArea: 'scope',
          verbatimQuote: quote,
          questionText: `When you say "${quote}" for ${ctx.subject}, how many pages or sections do you want included?`,
          priority: 'blocking',
          linkedTo,
          tier: 1,
        },
        {
          baselineArea: 'scope',
          verbatimQuote: quote,
          questionText: `To match "${quote}", could you share 1–2 examples whose clean layout you like?`,
          priority: 'nice_to_know',
          linkedTo,
          tier: 1,
        },
      ];
    }
    const mediumWord = ctx.isApp
      ? 'mobile apps'
      : ctx.isBrandOnly
        ? 'logos or brand styles'
        : ctx.isLanding
          ? 'landing pages'
          : 'websites';
    return [
      {
        baselineArea: 'scope',
        verbatimQuote: quote,
        questionText: `To make "${quote}" clear for ${ctx.subject}, could you share 2–3 ${mediumWord} you like and what you like about them?`,
        priority: 'nice_to_know',
        linkedTo,
        tier: 1,
      },
      {
        baselineArea: 'scope',
        verbatimQuote: quote,
        questionText: `When you picture "${quote}" for ${ctx.subject}, is there a specific vibe or style we should avoid?`,
        priority: 'nice_to_know',
        linkedTo,
        tier: 1,
      },
    ];
  }

  return [
    {
      baselineArea: item.baseline && item.baseline !== 'none' ? item.baseline : 'scope',
      verbatimQuote: quote,
      questionText: `For ${ctx.subject}, what exact behavior or result do you want for "${quote}"?`,
      priority: 'blocking',
      linkedTo,
      tier: 1,
    },
  ];
}

// Legacy single-question helper preserved for backward compatibility
export function questionForUnclear(item, ctx) {
  const list = questionsForUnclear(item, ctx);
  return list[0]?.questionText || `Could you clarify what you mean by "${cleanQuote(item.quote)}"?`;
}

/**
 * Detects conflicting quotes in the client message (e.g. tight deadline vs. large scope,
 * low budget vs. premium/complex scope, or "simple" vs. heavy features) and generates a
 * blocking question quoting BOTH exact literal substrings from `source`.
 */
export function detectContradictions(source, items, ctx) {
  const src = String(source || '');
  const out = [];
  const unclearItems = items.filter((i) => i.status === 'unclear' && src.includes(i.quote));

  const findLiteral = (re) => {
    const m = src.match(re);
    return m ? m[0] : null;
  };

  // 1. Tight deadline vs. large scope
  const tightItem = unclearItems.find((i) => TIGHT_DEADLINE_RE.test(i.quote));
  const tightQuote = tightItem?.quote || findLiteral(TIGHT_DEADLINE_RE);
  const largeScopeItem = items.find(
    (i) => i.quote !== tightQuote && LARGE_SCOPE_RE.test(i.quote) && src.includes(i.quote)
  );
  const largeScopeQuote = largeScopeItem?.quote || findLiteral(LARGE_SCOPE_RE);
  const hasManyFeatures = (ctx?.allFeatures?.length || 0) >= 3;
  const featureFallbackQuote =
    !largeScopeQuote && hasManyFeatures
      ? items.find((i) => i.category === 'feature' && src.includes(i.quote))?.quote
      : null;

  const scopeConflictQuote = largeScopeQuote || featureFallbackQuote;
  if (tightQuote && scopeConflictQuote && tightQuote.toLowerCase() !== scopeConflictQuote.toLowerCase()) {
    const linkItem = tightItem || (largeScopeItem?.status === 'unclear' ? largeScopeItem : unclearItems[0]);
    if (linkItem) {
      out.push({
        baselineArea: 'timeline',
        verbatimQuote: tightQuote,
        secondaryQuote: scopeConflictQuote,
        questionText: `You mentioned both "${tightQuote}" and "${scopeConflictQuote}" — fitting all of that into a short timeline is tight, so which part should we launch first?`,
        priority: 'blocking',
        linkedTo: { type: 'unclear', itemId: linkItem.id },
        isContradiction: true,
        tier: 0,
      });
    }
  }

  // 2. Low budget vs. premium/large scope
  const lowBudgetItem = unclearItems.find((i) => LOW_BUDGET_RE.test(i.quote));
  const lowBudgetQuote = lowBudgetItem?.quote || findLiteral(LOW_BUDGET_RE);
  const highEndItem = items.find(
    (i) => i.quote !== lowBudgetQuote && HIGH_END_SCOPE_RE.test(i.quote) && src.includes(i.quote)
  );
  const highEndQuote = highEndItem?.quote || findLiteral(HIGH_END_SCOPE_RE);
  if (lowBudgetQuote && highEndQuote && lowBudgetQuote.toLowerCase() !== highEndQuote.toLowerCase()) {
    const linkItem = lowBudgetItem || (highEndItem?.status === 'unclear' ? highEndItem : unclearItems[0]);
    if (linkItem) {
      out.push({
        baselineArea: 'budget',
        verbatimQuote: lowBudgetQuote,
        secondaryQuote: highEndQuote,
        questionText: `You mentioned both "${lowBudgetQuote}" and "${highEndQuote}" — to stay within budget, should we simplify the design or trim features for version 1?`,
        priority: 'blocking',
        linkedTo: { type: 'unclear', itemId: linkItem.id },
        isContradiction: true,
        tier: 0,
      });
    }
  }

  // 3. Simple / minimal vs. heavy feature list (only if not already flagged above)
  if (!out.length) {
    const simpleItem = unclearItems.find((i) => SIMPLE_SIGNAL_RE.test(i.quote));
    const heavyItem = items.find(
      (i) => i.quote !== simpleItem?.quote && LARGE_SCOPE_RE.test(i.quote) && src.includes(i.quote)
    );
    if (simpleItem && heavyItem) {
      out.push({
        baselineArea: 'scope',
        verbatimQuote: simpleItem.quote,
        secondaryQuote: heavyItem.quote,
        questionText: `You asked for "${simpleItem.quote}" along with "${heavyItem.quote}" — do you want a lightweight version first or the full feature set right away?`,
        priority: 'blocking',
        linkedTo: { type: 'unclear', itemId: simpleItem.id },
        isContradiction: true,
        tier: 0,
      });
    }
  }

  return out;
}

/**
 * Missing-number supplement: adds user-count question when user/scale signals appear
 * without a numeric user count (linked cleanly to an existing unclear item).
 */
export function detectMissingNumberQuestions(source, items, ctx) {
  const src = String(source || '');
  const out = [];
  if (!USER_COUNT_RE.test(src)) {
    const scaleOrUsers = items.find(
      (i) =>
        i.status === 'unclear' &&
        src.includes(i.quote) &&
        /\b(scalable|users|customers|traffic)\b/i.test(i.quote)
    );
    if (scaleOrUsers && !/scalable/i.test(scaleOrUsers.quote)) {
      // Already covered for scalable/users inside questionsForUnclear; skip duplication
    }
  }
  // If a website/app has an unclear size/style span AND no page count in source, add a blocking page-count question
  if (!PAGE_COUNT_RE.test(src) && !ctx.isLanding && ctx.primaryDeliverable) {
    const styleUnclear = items.find(
      (i) =>
        i.status === 'unclear' &&
        src.includes(i.quote) &&
        (i.vague?.kind === 'style' || i.category === 'style')
    );
    if (styleUnclear && !SIMPLE_TERMS.has(styleUnclear.quote.toLowerCase())) {
      out.push({
        baselineArea: 'scope',
        verbatimQuote: styleUnclear.quote,
        questionText: `You asked for a "${styleUnclear.quote}" ${ctx.primaryDeliverable} — roughly how many pages or screens should we build?`,
        priority: 'blocking',
        linkedTo: { type: 'unclear', itemId: styleUnclear.id },
        tier: 1.5,
      });
    }
  }
  return out;
}

function tokenizeForDedupe(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w))
  );
}

function jaccardSimilarity(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let inter = 0;
  for (const w of setA) if (setB.has(w)) inter++;
  const union = setA.size + setB.size - inter;
  return union ? inter / union : 0;
}

const AREA_ORDER = { scope: 1, timeline: 2, budget: 3, content: 4, acceptance: 5 };

/**
 * Enforces strict literal substring rule, dedupes near-identical questions,
 * sorts blocking-first, and caps at 12.
 */
export function finalizeQuestions(candidates, source, { cap = 12 } = {}) {
  const src = String(source || '');

  // 1. Strict rule: EVERY question must have a non-empty literal substring verbatimQuote in source.
  const valid = candidates.filter((q) => {
    if (!q || !q.questionText || !q.verbatimQuote) return false;
    if (!src.includes(q.verbatimQuote)) return false;
    if (q.secondaryQuote && !src.includes(q.secondaryQuote)) return false;
    return true;
  });

  // 2. Sort blocking-first, then contradictions -> unclear -> missing, then baseline area order
  const priorityScore = (p) => (p === 'blocking' ? 0 : 1);
  const sorted = [...valid].sort((a, b) => {
    const pDiff = priorityScore(a.priority) - priorityScore(b.priority);
    if (pDiff !== 0) return pDiff;
    const tDiff = (a.tier ?? 1) - (b.tier ?? 1);
    if (tDiff !== 0) return tDiff;
    const aDiff = (AREA_ORDER[a.baselineArea] ?? 9) - (AREA_ORDER[b.baselineArea] ?? 9);
    if (aDiff !== 0) return aDiff;
    return 0;
  });

  // 3. Dedupe exact and near-identical questions
  const kept = [];
  const keptTokens = [];
  const exactTexts = new Set();

  for (const q of sorted) {
    const normText = q.questionText.toLowerCase().replace(/\s+/g, ' ').trim();
    if (exactTexts.has(normText)) continue;

    const tokens = tokenizeForDedupe(normText);
    const isNearDuplicate = kept.some((existing, idx) => {
      const sim = jaccardSimilarity(tokens, keptTokens[idx]);
      if (sim >= 0.62) return true;
      if (
        existing.baselineArea === q.baselineArea &&
        existing.verbatimQuote.toLowerCase() === q.verbatimQuote.toLowerCase() &&
        sim >= 0.46
      ) {
        return true;
      }
      return false;
    });

    if (isNearDuplicate) continue;

    exactTexts.add(normText);
    keptTokens.push(tokens);
    kept.push(q);
    if (kept.length >= cap) break;
  }

  // 4. Emit backward-compatible shape + new canonical fields
  return kept.map((q, idx) => ({
    id: `q${idx + 1}`,
    baselineArea: q.baselineArea,
    ...(q.slotId ? { slotId: q.slotId } : {}),
    ...(q.group ? { group: q.group } : {}),
    ...(q.risk != null ? { risk: q.risk } : {}),
    verbatimQuote: q.verbatimQuote,
    ...(q.secondaryQuote ? { secondaryQuote: q.secondaryQuote } : {}),
    questionText: q.questionText,
    priority: q.priority,
    // Legacy backward-compatible aliases
    text: q.questionText,
    rank: idx + 1,
    linkedTo: q.linkedTo,
  }));
}
