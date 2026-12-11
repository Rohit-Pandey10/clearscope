const DOMAIN_RE =
  /\b(real estate|restaurant|cafe|bakery|gym|fitness|clinic|dental|hospital|salon|spa|hotel|travel|agency|portfolio|saas|ecommerce|e-commerce|education|school|course|podcast|event|legal|law firm|consulting|fashion|jewelry|jewellery|grocery|pharmacy)\b/i;

const APP_RE = /\b(mobile apps?|ios apps?|android apps?|web apps?|apps?|dashboards?|crm|chatbots?|portals?)\b/i;
const STORE_RE = /\b(e-?commerce|online stores?|shopify|stores?|shops?|checkout|cart)\b/i;
const BRAND_RE = /\b(logos?|branding|posters?|reels?|videos?|mockups?|prototypes?)\b/i;
const LANDING_RE = /\blanding pages?\b/i;

const SIMPLE_TERMS = new Set(['simple', 'simple sa', 'basic', 'proper', 'standard']);

function formatList(items) {
  if (!items.length) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function cleanQuote(q) {
  return String(q || '').replace(/\s+/g, ' ').trim();
}

/**
 * Extracts verified deliverables, features, domain, and project medium
 * from the client message so fallback questions fit the exact request.
 */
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
  const hasAuthOrBooking = features.some((f) => /\b(log-?in|sign[- ]?up|booking|checkout|payments?)\b/i.test(f));

  return {
    domain,
    primaryDeliverable,
    features: topFeatures,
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
 * Generates a prompt-tailored question for a missing baseline decision area.
 */
export function questionForMissing(key, ctx) {
  switch (key) {
    case 'scope':
      return ctx.domain
        ? `For ${ctx.subject}, which specific pages, screens, or core features do you need included at launch?`
        : 'Which specific pages, screens, or core features do you need included at launch?';

    case 'timeline':
      return `What exact target date does ${ctx.subject} need to go live by, and is there a launch event or deadline driving it?`;

    case 'content':
      if (ctx.isStore) {
        return `For ${ctx.subjectWithFeatures}, who will supply the product photos, descriptions, pricing, and brand logo?`;
      }
      if (ctx.hasMenu) {
        return `For ${ctx.subjectWithFeatures}, who will provide the menu items, pricing, photos, and logo?`;
      }
      if (ctx.isApp) {
        return `For ${ctx.subjectWithFeatures}, who will write the screen copy and provide the app icon, brand colors, and visual assets?`;
      }
      if (ctx.isBrandOnly) {
        return `For ${ctx.subject}, what existing brand guidelines, text, or reference assets will you share upfront?`;
      }
      return `For ${ctx.subjectWithFeatures}, who will write the copy and provide images, logo, and branding assets?`;

    case 'acceptance':
      return `How will we both confirm ${ctx.subjectWithFeatures} is finished and accepted (for example, number of revision rounds and who signs off)?`;

    case 'budget':
      if (ctx.isStore || ctx.hasAuthOrBooking) {
        return `What budget range are you planning for ${ctx.subject}, and do you have preferred payment, hosting, or tech-stack tools?`;
      }
      return `What budget range and technical constraints (platform, hosting, or integrations) should I plan around for ${ctx.subject}?`;

    default:
      return `Could you share any missing details for ${ctx.subject}?`;
  }
}

/**
 * Generates a prompt-tailored question for a verified unclear quote.
 */
export function questionForUnclear(item, ctx) {
  const quote = cleanQuote(item.quote);
  const kind = item.vague?.kind || item.category;
  const termLower = item.vague?.term?.toLowerCase() || quote.toLowerCase();

  if (kind === 'timeline' || item.baseline === 'timeline' || kind === 'date') {
    return `You mentioned “${quote}” — what exact target date does ${ctx.subject} need to be live by, and what is driving that date?`;
  }

  if (kind === 'size') {
    return `When you say “${quote}” for ${ctx.subject}, roughly how many pages, screens, or items should be included?`;
  }

  if (item.baseline === 'budget') {
    return `You mentioned “${quote}” — what concrete budget range should I plan around for ${ctx.subject}?`;
  }

  if (item.baseline === 'content') {
    return `Regarding “${quote}” for ${ctx.subject}, which copy, photos, or branding assets are ready vs. still needed?`;
  }

  if (item.baseline === 'acceptance') {
    return `Regarding “${quote}” for ${ctx.subject}, how many revision rounds and what sign-off criteria should we agree on?`;
  }

  if (kind === 'style') {
    if (SIMPLE_TERMS.has(termLower)) {
      return `When you say “${quote}” for ${ctx.subject}, what layout complexity, key sections, or visual style do you have in mind?`;
    }
    if (ctx.isApp) {
      return `To make “${quote}” concrete for ${ctx.subject}, could you share 2–3 mobile apps or UI screens you like and why?`;
    }
    if (ctx.isBrandOnly) {
      return `To make “${quote}” concrete for ${ctx.subject}, could you share 2–3 logos or brand styles you like and what stands out?`;
    }
    const mediumWord = ctx.isLanding ? 'landing pages' : 'websites';
    return `To make “${quote}” concrete for ${ctx.subject}, could you share 2–3 ${mediumWord} or designs you like and what works well in each?`;
  }

  return `For ${ctx.subject}, could you clarify what specific behavior or scope you want for “${quote}”?`;
}
