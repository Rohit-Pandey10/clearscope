// Single source of truth for ClearScope decision slots and deterministic project-type detection.
// Do NOT rename existing universal slot ids ("scope", "timeline", "content", "acceptance", "budget")
// or remove id, question, risk, and group fields — teammates rely on this contract.

export const PROJECT_TYPES = [
  { id: 'marketing', label: 'Marketing Site', shortLabel: 'Marketing' },
  { id: 'webapp', label: 'Web App', shortLabel: 'Web App' },
  { id: 'ecommerce', label: 'E-commerce', shortLabel: 'E-commerce' },
  { id: 'mobile', label: 'Mobile App', shortLabel: 'Mobile App' },
];

export const VALID_PROJECT_TYPES = PROJECT_TYPES.map((t) => t.id);
const VALID_TYPE_SET = new Set(VALID_PROJECT_TYPES);

export const PROJECT_TYPE_LABELS = Object.fromEntries(
  PROJECT_TYPES.map((t) => [t.id, t.label])
);

export const UNIVERSAL_SLOTS = [
  {
    id: 'scope',
    key: 'scope',
    label: 'Deliverable scope (pages / features)',
    shortLabel: 'Scope',
    priority: 1,
    question: 'Which pages or core features do you need at launch?',
    group: 'universal',
    risk: 3,
    baselineArea: 'scope',
    hints: ['pages', 'features', 'deliverables', 'screens', 'sections', 'mvp', 'functionality'],
    chips: ['Landing + contact form', 'Multi-page + CMS', 'Web app + user login'],
  },
  {
    id: 'timeline',
    key: 'timeline',
    label: 'Timeline / deadline',
    shortLabel: 'Timeline',
    priority: 2,
    question: 'Is there a specific date this has to be live by?',
    group: 'universal',
    risk: 3,
    baselineArea: 'timeline',
    hints: ['deadline', 'launch date', 'timeline', 'weeks', 'days', 'month', 'schedule', 'live by'],
    chips: ['In 30 days', 'Within 2 weeks', 'End of next month'],
  },
  {
    id: 'content',
    key: 'content',
    label: 'Content & asset ownership',
    shortLabel: 'Content & assets',
    priority: 3,
    question: 'Who will write the copy and supply images, logo and other assets?',
    group: 'universal',
    risk: 2,
    baselineArea: 'content',
    hints: ['copy', 'copywriting', 'images', 'photos', 'logo', 'branding', 'assets', 'content'],
    chips: ['Client provides all', 'Need copy, stock photos & logo', 'Logo ready, need copy & photos'],
  },
  {
    id: 'acceptance',
    key: 'acceptance',
    label: 'Definition of done',
    shortLabel: 'Definition of done',
    priority: 4,
    question:
      'How will we both know the work is finished and accepted (for example, number of revision rounds and who signs off)?',
    group: 'universal',
    risk: 2,
    baselineArea: 'acceptance',
    hints: ['revisions', 'sign-off', 'approval', 'acceptance', 'qa', 'review rounds', 'done'],
    chips: [
      '2 revision rounds · founder sign-off',
      '1 round · staging approval',
      '2 rounds · weekly sign-off',
    ],
  },
  {
    id: 'budget',
    key: 'budget',
    label: 'Budget & constraints',
    shortLabel: 'Budget',
    priority: 5,
    question: 'What budget range and constraints (tech stack, hosting, integrations) should I plan around?',
    group: 'universal',
    risk: 3,
    baselineArea: 'budget',
    hints: ['budget', 'cost', 'price', 'usd', 'inr', 'rs', 'range', 'ceiling', 'constraints'],
    chips: ['Rs 15,000–25,000', '$1,500–$3,000', '$3,000–$5,000'],
  },
];

export const TYPE_SLOTS = {
  marketing: [
    {
      id: 'page_count',
      key: 'page_count',
      label: 'Number of pages',
      shortLabel: 'Number of pages',
      question: 'How many pages or sections do you need (for example, Home, About, Services, Contact)?',
      group: 'marketing',
      risk: 3,
      baselineArea: 'scope',
      hints: ['pages', 'sections', 'one-page', 'single page', 'multi-page', 'home', 'about', 'services', 'contact'],
      chips: ['Single landing page', '5 pages (Home/About/Services/Blog/Contact)', '8–10 pages'],
    },
    {
      id: 'cms_editing',
      key: 'cms_editing',
      label: 'CMS & content editing',
      shortLabel: 'CMS / editing',
      question:
        'Will you need a CMS (like WordPress, Webflow, or Sanity) to edit text and images yourself after launch?',
      group: 'marketing',
      risk: 2,
      baselineArea: 'scope',
      hints: ['cms', 'wordpress', 'webflow', 'sanity', 'contentful', 'strapi', 'framer', 'wix', 'squarespace', 'edit content'],
      chips: ['Webflow CMS', 'WordPress', 'Static site (dev edits)'],
    },
    {
      id: 'domain_hosting',
      key: 'domain_hosting',
      label: 'Domain & hosting ownership',
      shortLabel: 'Domain & hosting',
      question:
        'Do you already own the domain and hosting account, or do you need help setting them up under your name?',
      group: 'marketing',
      risk: 2,
      baselineArea: 'budget',
      hints: ['domain', 'hosting', 'dns', 'godaddy', 'namecheap', 'cloudflare', 'vercel', 'netlify', 'cpanel', 'ssl'],
      chips: ['Client owns domain & hosting', 'Have domain, need Vercel/Netlify setup', 'Need both registered'],
    },
    {
      id: 'copy_provider',
      key: 'copy_provider',
      label: 'Content & copy provider',
      shortLabel: 'Copy provider',
      question:
        'Will you supply the final written copy and headlines for every page, or should copywriting be included?',
      group: 'marketing',
      risk: 2,
      baselineArea: 'content',
      hints: ['copywriting', 'copywriter', 'headlines', 'written copy', 'website text', 'messaging', 'seo copy'],
      chips: ['Client supplies final copy', 'Need copywriting included', 'Client draft + polish'],
    },
  ],

  webapp: [
    {
      id: 'auth_method',
      key: 'auth_method',
      label: 'Authentication method',
      shortLabel: 'Auth method',
      question:
        'How should users sign in (for example, email/password, magic links, Google OAuth, or SSO)?',
      group: 'webapp',
      risk: 3,
      baselineArea: 'scope',
      hints: ['auth', 'authentication', 'oauth', 'google login', 'sso', 'saml', 'magic link', 'email/password', 'jwt', 'clerk', 'auth0', '2fa', 'mfa'],
      chips: ['Email + password', 'Google OAuth + magic link', 'Enterprise SSO (SAML)'],
    },
    {
      id: 'user_roles',
      key: 'user_roles',
      label: 'User roles & permissions',
      shortLabel: 'Roles & permissions',
      question:
        'What user roles and permission levels are needed (for example, admin, staff, client, read-only)?',
      group: 'webapp',
      risk: 3,
      baselineArea: 'scope',
      hints: ['roles', 'permissions', 'rbac', 'admin', 'moderator', 'member', 'viewer', 'team access', 'multi-tenant', 'access control'],
      chips: ['Admin + standard user', 'Admin + manager + viewer', 'Multi-tenant org roles'],
    },
    {
      id: 'api_integrations',
      key: 'api_integrations',
      label: 'Third-party API integrations',
      shortLabel: 'API integrations',
      question:
        'Which external tools or APIs need to integrate with the app (such as CRM, email, calendar, Slack, or webhooks)?',
      group: 'webapp',
      risk: 3,
      baselineArea: 'scope',
      hints: ['api', 'integration', 'integrations', 'webhook', 'webhooks', 'zapier', 'slack', 'hubspot', 'salesforce', 'twilio', 'sendgrid', 'stripe', 'google calendar'],
      chips: ['No third-party APIs in v1', 'Email + calendar sync', 'CRM + Stripe + webhooks'],
    },
    {
      id: 'admin_data_needs',
      key: 'admin_data_needs',
      label: 'Admin & data requirements',
      shortLabel: 'Admin & data',
      question:
        'What data management, reporting, CSV exports, or admin moderation views are needed at launch?',
      group: 'webapp',
      risk: 2,
      baselineArea: 'scope',
      hints: ['database', 'postgres', 'mongodb', 'supabase', 'csv export', 'reports', 'analytics', 'admin panel', 'audit log', 'data migration'],
      chips: ['Basic admin table + CSV export', 'Custom analytics + reports', 'Migrate existing spreadsheet data'],
    },
  ],

  ecommerce: [
    {
      id: 'payment_gateway',
      key: 'payment_gateway',
      label: 'Payment gateway',
      shortLabel: 'Payment gateway',
      question:
        'Which payment provider and currencies should checkout support (for example, Stripe, PayPal, Razorpay, or UPI)?',
      group: 'ecommerce',
      risk: 3,
      baselineArea: 'scope',
      hints: ['stripe', 'paypal', 'razorpay', 'square', 'shopify payments', 'upi', 'cod', 'cash on delivery', 'apple pay', 'credit card', 'payment gateway'],
      chips: ['Stripe (cards + Apple Pay)', 'Razorpay + UPI', 'Stripe + PayPal'],
    },
    {
      id: 'catalog_size',
      key: 'catalog_size',
      label: 'Catalog size & variants',
      shortLabel: 'Catalog size',
      question:
        'Roughly how many products/SKUs will you launch with, and do they have variants (like size, scent, or color)?',
      group: 'ecommerce',
      risk: 3,
      baselineArea: 'scope',
      hints: ['sku', 'skus', 'products', 'catalog', 'variants', 'sizes', 'colors', 'inventory', 'stock', 'collections'],
      chips: ['Under 20 products', '20–100 products with variants', '100+ SKUs with inventory sync'],
    },
    {
      id: 'shipping_rules',
      key: 'shipping_rules',
      label: 'Shipping & fulfillment rules',
      shortLabel: 'Shipping rules',
      question:
        'Where will you ship and how should shipping rates work (flat rate, free threshold, live carrier rates, or local pickup)?',
      group: 'ecommerce',
      risk: 2,
      baselineArea: 'scope',
      hints: ['shipping', 'delivery', 'fulfillment', 'flat rate', 'free shipping', 'fedex', 'ups', 'usps', 'dhl', 'shiprocket', 'local pickup', 'international shipping'],
      chips: ['Flat-rate domestic shipping', 'Free shipping over $50 + flat rate', 'Live carrier rates (UPS/USPS)'],
    },
    {
      id: 'tax_rules',
      key: 'tax_rules',
      label: 'Tax & invoicing rules',
      shortLabel: 'Tax rules',
      question:
        'Which tax rules apply to your store (such as GST, VAT, US sales tax, or tax-inclusive pricing)?',
      group: 'ecommerce',
      risk: 2,
      baselineArea: 'budget',
      hints: ['tax', 'gst', 'vat', 'sales tax', 'invoice', 'invoicing', 'tax-inclusive', 'avalara', 'stripe tax'],
      chips: ['Auto sales tax via Stripe/Shopify', 'GST inclusive pricing', 'VAT invoices required'],
    },
  ],

  mobile: [
    {
      id: 'mobile_platforms',
      key: 'mobile_platforms',
      label: 'Platforms (iOS / Android)',
      shortLabel: 'Platforms',
      question: 'Which platforms do you need at launch — iOS, Android, or both (and tablets if required)?',
      group: 'mobile',
      risk: 3,
      baselineArea: 'scope',
      hints: ['ios', 'android', 'iphone', 'ipad', 'both platforms', 'tablet'],
      chips: ['iOS and Android', 'iOS first, Android later', 'Android only'],
    },
    {
      id: 'native_vs_cross',
      key: 'native_vs_cross',
      label: 'Native vs. cross-platform',
      shortLabel: 'Native vs cross-platform',
      question:
        'Do you prefer a cross-platform framework (React Native / Flutter) or separate native apps (Swift / Kotlin)?',
      group: 'mobile',
      risk: 3,
      baselineArea: 'budget',
      hints: ['react native', 'flutter', 'expo', 'swift', 'swiftui', 'kotlin', 'native', 'cross-platform', 'hybrid', 'pwa'],
      chips: ['React Native (Expo)', 'Flutter cross-platform', 'Native Swift + Kotlin'],
    },
    {
      id: 'app_store_publishing',
      key: 'app_store_publishing',
      label: 'App Store accounts & publishing',
      shortLabel: 'Store accounts',
      question:
        'Do you already have Apple Developer and Google Play developer accounts, and who handles store submissions?',
      group: 'mobile',
      risk: 2,
      baselineArea: 'acceptance',
      hints: ['app store', 'play store', 'google play', 'apple developer', 'testflight', 'publishing', 'store submission', 'app review'],
      chips: ['Client has both store accounts', 'Need help setting up store accounts', 'TestFlight / internal beta only'],
    },
    {
      id: 'push_and_backend',
      key: 'push_and_backend',
      label: 'Push notifications & backend',
      shortLabel: 'Push & backend',
      question:
        'Will the app need push notifications, offline support, or a new backend/API built from scratch?',
      group: 'mobile',
      risk: 2,
      baselineArea: 'scope',
      hints: ['push notifications', 'push notification', 'fcm', 'apns', 'offline', 'firebase', 'supabase', 'backend', 'sync'],
      chips: ['Push notifications + Firebase backend', 'Connect to existing API', 'Offline mode + push alerts'],
    },
  ],
};

export const ALL_SLOTS = [
  ...UNIVERSAL_SLOTS,
  ...VALID_PROJECT_TYPES.flatMap((type) => TYPE_SLOTS[type]),
];

const SLOT_MAP = new Map(ALL_SLOTS.map((slot) => [slot.id, slot]));

export function getSlotById(id) {
  return SLOT_MAP.get(id) || null;
}

export function normalizeProjectTypes(types) {
  if (!Array.isArray(types)) return [];
  const out = [];
  const seen = new Set();
  for (const raw of types) {
    const id = String(raw ?? '').trim().toLowerCase();
    if (VALID_TYPE_SET.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * Returns [...UNIVERSAL_SLOTS, ...slots for selected types], deduplicated by id.
 */
export function getSlotsForTypes(types = []) {
  const normalized = normalizeProjectTypes(types);
  const seen = new Set();
  const out = [];
  for (const slot of UNIVERSAL_SLOTS) {
    seen.add(slot.id);
    out.push(slot);
  }
  for (const type of normalized) {
    for (const slot of TYPE_SLOTS[type] || []) {
      if (!seen.has(slot.id)) {
        seen.add(slot.id);
        out.push(slot);
      }
    }
  }
  return out;
}

export function getGroupHeading(group) {
  if (group === 'universal') return 'Universal';
  const label = PROJECT_TYPE_LABELS[group];
  return label ? `${label} specific` : group;
}


