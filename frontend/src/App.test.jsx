// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import fixture from './test/real-estate.json';
import { AppRoutes } from './App.jsx';
import { computeTooltipPlacement } from './components/explode/ExplodeTooltipPortal.jsx';
import { markIntroSeen, resetIntroSeen } from './components/KineticIntro.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

beforeEach(() => {
  localStorage.clear();
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn();
  // Prefer reduced motion in jsdom so GSAP explode/collapse completes synchronously
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn().mockResolvedValue() },
    configurable: true,
  });
  globalThis.fetch = vi.fn(async (url) => {
    const s = String(url);
    if (s.endsWith('/api/health')) {
      return { ok: true, json: async () => ({ ok: true, drafts: false, mongodb: false, googleAuth: true }) };
    }
    if (s.endsWith('/api/auth/me')) {
      return {
        ok: true,
        json: async () => ({
          authenticated: false,
          connected: false,
          user: null,
          storageMode: 'local',
          mongodbConnected: false,
          googleConfigured: true,
          callbackUrl: 'http://localhost:3000/auth/callback',
        }),
      };
    }
    if (s.endsWith('/api/analyze')) {
      return { ok: true, json: async () => fixture };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });
});

describe('ClearScope Unified Main View & Auth', () => {
  it('renders Exploded Prompt HUD on / with no WORKSPACE links, supports samples, exploding parts & generating brief', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(document.title).toMatch(/clearscope/i);
    expect(screen.getByTestId('particle-wave-background')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /workspace/i })).toBeNull();
    expect(screen.getByTestId('home-auth-btn').textContent).toMatch(/sign in/i);
    expect(document.querySelector('.explode-dot-grid')).toBeNull();

    const promptInput = screen.getByLabelText(/original client message/i, { selector: 'textarea' });
    await user.click(screen.getByRole('button', { name: /online store/i }));
    expect(promptInput.value).toBe('Need an online store that converts fast.');
    expect(localStorage.getItem('clearscope_explode_v1')).toContain('Need an online store that converts fast.');

    await user.click(screen.getByRole('button', { name: /analyse/i }));
    expect(await screen.findByTestId('explode-counters')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /workspace/i })).toBeNull();

    await user.click(screen.getByRole('button', { name: /generate brief/i }));
    const briefCard = await screen.findByTestId('explode-brief-card');
    expect(briefCard.textContent).toContain('Need an online store that converts fast.');
  });

  it('redirects all legacy workspace routes cleanly back to the main view (/)', async () => {
    const legacyRoutes = ['/intake', '/dashboard', '/gap-radar', '/deliverables', '/questions', '/settings', '/classic'];
    for (const route of legacyRoutes) {
      render(
        <MemoryRouter initialEntries={[route]}>
          <AppRoutes />
        </MemoryRouter>
      );

      expect(screen.getByLabelText(/original client message/i, { selector: 'textarea' })).toBeTruthy();
      expect(screen.queryByRole('navigation', { name: /workspace navigation/i })).toBeNull();
      expect(screen.queryByRole('link', { name: /workspace/i })).toBeNull();
      cleanup();
    }
  });

  it('renders /auth with matching black & orange particle wave backdrop, corner-bracket glass card, and zero workspace chrome', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    await user.click(screen.getByTestId('home-auth-btn'));

    expect(await screen.findByRole('heading', { name: /sign in or sign up/i })).toBeTruthy();
    expect(document.title).toBe('Sign in — ClearScope');
    expect(screen.getByTestId('particle-wave-background')).toBeTruthy();
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeTruthy();
    const guestLink = screen.getByRole('link', { name: /continue as guest/i });
    expect(guestLink.getAttribute('href')).toBe('/');

    // Standalone page: no workspace sidebar, no passwords, no technical clutter
    expect(screen.queryByRole('navigation', { name: /workspace navigation/i })).toBeNull();
    expect(document.querySelector('input[type="password"]')).toBeNull();
    expect(document.body.textContent).not.toMatch(/authorization roles/i);
    expect(document.body.textContent).not.toMatch(/workspace:write/i);
    expect(document.body.textContent).not.toMatch(/callback url/i);

    // Unauthenticated users never call /api/workspace
    const calledUrls = globalThis.fetch.mock.calls.map(([u]) => String(u));
    expect(calledUrls.some((u) => u.includes('/api/workspace'))).toBe(false);
  });

  it('redirects automatically to Home (/) right after completing Google login on /auth', async () => {
    let signedIn = false;
    const fakePopup = { closed: false, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(fakePopup);

    globalThis.fetch = vi.fn(async (url) => {
      const s = String(url);
      if (s.endsWith('/api/health')) {
        return { ok: true, json: async () => ({ ok: true, drafts: true, mongodb: true, googleAuth: true }) };
      }
      if (s.endsWith('/api/auth/me')) {
        return {
          ok: true,
          json: async () => ({
            authenticated: signedIn,
            connected: signedIn,
            user: signedIn
              ? {
                  id: 'u-google-42',
                  email: 'maya@example.com',
                  name: 'Maya Patel',
                  picture: null,
                  role: 'member',
                  permissions: ['workspace:read', 'workspace:write'],
                }
              : null,
            storageMode: signedIn ? 'mongodb' : 'local',
            mongodbConnected: true,
            googleConfigured: true,
          }),
        };
      }
      if (s.endsWith('/api/auth/url')) {
        return { ok: true, json: async () => ({ url: 'https://accounts.google.com/o/oauth2/v2/auth?state=abc' }) };
      }
      if (s.endsWith('/api/workspace')) {
        return { ok: true, json: async () => ({ workspace: null }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/auth']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const googleBtn = await screen.findByRole('button', { name: /continue with google/i });
    await user.click(googleBtn);

    // Simulate OAuth callback popup posting OAUTH_AUTH_SUCCESS
    signedIn = true;
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: fakePopup,
          data: { type: 'OAUTH_AUTH_SUCCESS' },
        })
      );
    });

    // Redirected straight to Home (/) with user's first name in the top-right chip
    await waitFor(() => {
      expect(screen.getByLabelText(/original client message/i, { selector: 'textarea' })).toBeTruthy();
    });
    expect(screen.getByTestId('home-auth-btn').textContent).toBe('Maya');
  });

  it('displays profile, Back to Home, and Sign out when already authenticated on /auth', async () => {
    let loggedOut = false;
    globalThis.fetch = vi.fn(async (url, init) => {
      const s = String(url);
      if (s.endsWith('/api/health')) {
        return { ok: true, json: async () => ({ ok: true, drafts: true, mongodb: true, googleAuth: true }) };
      }
      if (s.endsWith('/api/auth/me')) {
        return {
          ok: true,
          json: async () => ({
            authenticated: !loggedOut,
            connected: !loggedOut,
            user: loggedOut
              ? null
              : {
                  id: 'u-admin-1',
                  email: 'admin@example.com',
                  name: 'Admin Alice',
                  picture: null,
                  role: 'admin',
                  permissions: ['workspace:read', 'workspace:write'],
                },
            storageMode: loggedOut ? 'local' : 'mongodb',
            mongodbConnected: true,
            googleConfigured: true,
          }),
        };
      }
      if (s.endsWith('/api/auth/logout') && init?.method === 'POST') {
        loggedOut = true;
        return { ok: true, json: async () => ({ ok: true }) };
      }
      if (s.endsWith('/api/workspace')) {
        return { ok: true, json: async () => ({ workspace: null }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/auth']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'Admin Alice' })).toBeTruthy();
    expect(screen.getByText('admin@example.com')).toBeTruthy();
    const backHome = screen.getByRole('link', { name: /back to home/i });
    expect(backHome.getAttribute('href')).toBe('/');

    await user.click(screen.getByRole('button', { name: /sign out/i }));
    expect(await screen.findByRole('heading', { name: /sign in or sign up/i })).toBeTruthy();
  });

  it('keeps mobile (390px) self-contained on /: immediate paste box & Analyse -> extracted parts -> Brief, no workspace links', async () => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { value: 390, writable: true, configurable: true });
    const user = userEvent.setup();
    try {
      render(
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      );

      expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
      expect(screen.getByLabelText(/original client message/i, { selector: 'textarea' })).toBeTruthy();
      expect(screen.getByRole('button', { name: /analyse/i })).toBeTruthy();
      expect(screen.getByTestId('home-auth-btn').textContent).toMatch(/sign in/i);
      expect(screen.queryByRole('link', { name: /workspace/i })).toBeNull();
      expect(screen.queryByRole('link', { name: /standard landing/i })).toBeNull();
      expect(document.querySelector('.explode-dot-grid')).toBeNull();

      await user.click(screen.getByRole('button', { name: /analyse/i }));
      expect(await screen.findByTestId('mobile-exploded-parts')).toBeTruthy();

      await user.click(screen.getByRole('button', { name: /generate brief/i }));
      expect(await screen.findByTestId('explode-brief-card')).toBeTruthy();
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: originalWidth, writable: true, configurable: true });
    }
  });

  it('saves analysed ideas into /history and opens the full interactive chat UI on click', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    // Analyse an idea from Home
    await user.click(screen.getByRole('button', { name: /online store/i }));
    await user.click(screen.getByRole('button', { name: /analyse/i }));
    expect(await screen.findByTestId('explode-counters')).toBeTruthy();

    // Navigate to /history via HUD button
    await user.click(screen.getByTestId('home-history-btn'));
    expect(await screen.findByRole('heading', { name: /previous ideas/i })).toBeTruthy();
    expect(document.title).toBe('History — ClearScope');
    expect(screen.getByTestId('particle-wave-background')).toBeTruthy();

    // The analysed idea is listed and opens the chat UI
    const ideaList = screen.getByTestId('history-idea-list');
    expect(ideaList.textContent).toContain('Need an online store that converts fast');
    const chatPanel = await screen.findByTestId('history-chat-panel');
    expect(chatPanel.textContent).toContain('Need an online store that converts fast.');

    // Reply inside the normal chat UI
    const chatInput = screen.getByLabelText(/message clearscope about this idea/i);
    await user.type(chatInput, 'Within 2 weeks');
    await user.click(screen.getByRole('button', { name: /send message/i }));

    await waitFor(() => {
      expect(screen.getByTestId('chat-message-list').textContent).toContain('Within 2 weeks');
    });
  });

  it('loads authenticated user idea history from /api/history and opens a clicked thread', async () => {
    const serverIdeas = [
      {
        id: 'idea-cloud-1',
        title: 'Cafe website in Hinglish',
        promptText: 'Bhai mujhe ek simple sa website chahiye cafe ke liye.',
        wordAnswers: {},
        baselineAnswers: {},
        clarityScore: 34,
        counts: { objects: 7, vague: 2, clear: 2, missing: 3 },
        messages: [
          {
            id: 'msg-1',
            role: 'user',
            kind: 'idea',
            text: 'Bhai mujhe ek simple sa website chahiye cafe ke liye.',
            createdAt: '2026-12-13T10:00:00.000Z',
          },
          {
            id: 'msg-2',
            role: 'assistant',
            kind: 'analysis',
            text: 'I broke down your idea: 2 details are clear, 2 phrases are vague and 3 baseline areas are missing (34% clarity).',
            createdAt: '2026-12-13T10:00:01.000Z',
          },
        ],
        createdAt: '2026-12-13T10:00:00.000Z',
        updatedAt: '2026-12-13T10:00:01.000Z',
      },
      {
        id: 'idea-cloud-2',
        title: 'SaaS analytics portal',
        promptText: 'Build a modern SaaS analytics dashboard for 500 users.',
        wordAnswers: {},
        baselineAnswers: {},
        clarityScore: 52,
        counts: { objects: 6, vague: 1, clear: 3, missing: 2 },
        messages: [
          {
            id: 'msg-3',
            role: 'user',
            kind: 'idea',
            text: 'Build a modern SaaS analytics dashboard for 500 users.',
            createdAt: '2026-12-12T09:00:00.000Z',
          },
        ],
        createdAt: '2026-12-12T09:00:00.000Z',
        updatedAt: '2026-12-12T09:00:00.000Z',
      },
    ];

    globalThis.fetch = vi.fn(async (url) => {
      const s = String(url);
      if (s.endsWith('/api/health')) {
        return { ok: true, json: async () => ({ ok: true, drafts: true, mongodb: true, googleAuth: true }) };
      }
      if (s.endsWith('/api/auth/me')) {
        return {
          ok: true,
          json: async () => ({
            authenticated: true,
            connected: true,
            user: {
              id: 'u-1',
              email: 'maya@example.com',
              name: 'Maya Patel',
              picture: null,
              role: 'member',
              permissions: ['workspace:read', 'workspace:write'],
            },
            storageMode: 'mongodb',
            mongodbConnected: true,
            googleConfigured: true,
          }),
        };
      }
      if (s.endsWith('/api/workspace')) {
        return { ok: true, json: async () => ({ workspace: null }) };
      }
      if (s.endsWith('/api/history')) {
        return { ok: true, json: async () => ({ items: serverIdeas }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/history']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(await screen.findByText('Cafe website in Hinglish')).toBeTruthy();
    expect(screen.getByText('SaaS analytics portal')).toBeTruthy();

    // Click the second idea to open its full chat
    await user.click(screen.getByRole('button', { name: /^saas analytics portal/i }));
    expect(await screen.findByTestId('chat-idea-title')).toBeTruthy();
    expect(screen.getByTestId('chat-idea-title').textContent).toBe('SaaS analytics portal');
    expect(screen.getByTestId('chat-message-list').textContent).toContain(
      'Build a modern SaaS analytics dashboard for 500 users.'
    );
  });

  it('shows AI-assisted detection, prompts when empty, lets users switch Marketing to E-commerce, and handles 429 rate-limit cooldown gracefully', async () => {
    const analyzeCalls = [];
    let simulateRateLimit = false;

    globalThis.fetch = vi.fn(async (url, init) => {
      const s = String(url);
      if (s.endsWith('/api/health')) {
        return { ok: true, json: async () => ({ ok: true, drafts: false, mongodb: false, googleAuth: true }) };
      }
      if (s.endsWith('/api/auth/me')) {
        return { ok: true, json: async () => ({ authenticated: false, connected: false, user: null, storageMode: 'local' }) };
      }
      if (s.endsWith('/api/analyze')) {
        if (simulateRateLimit) {
          return {
            ok: false,
            status: 429,
            headers: new Headers({ 'Retry-After': '42' }),
            json: async () => ({ error: 'rate_limited', retryAfter: 42 }),
          };
        }
        const body = init?.body ? JSON.parse(init.body) : {};
        analyzeCalls.push(body);
        const text = body.text || '';
        const detectedTypes = /law firm|landing page/i.test(text)
          ? ['marketing']
          : /amazon|clothing|candles/i.test(text)
            ? ['ecommerce']
            : [];
        const selectedTypes = Array.isArray(body.projectTypes) ? body.projectTypes : detectedTypes;
        return {
          ok: true,
          json: async () => ({
            ...fixture,
            source: text,
            detectedTypes,
            selectedTypes,
            projectTypeDetection: {
              types: detectedTypes,
              confidence: detectedTypes.length ? 'high' : 'none',
            },
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    // On the landing page composer (/ idle state), project-type chips are hidden cleanly
    expect(screen.queryByTestId('project-type-chips')).toBeNull();
    expect(screen.queryByTestId('project-type-detected-note')).toBeNull();
    expect(screen.queryByText(/what kind of project is this\?/i)).toBeNull();

    const textarea = screen.getByLabelText(/original client message/i, { selector: 'textarea' });
    await user.clear(textarea);
    await user.type(textarea, 'Need a landing page for my law firm');

    // Analyse -> omits projectTypes so server AI classifies as Marketing Site automatically
    await user.click(screen.getByRole('button', { name: /analyse/i }));
    expect(await screen.findByTestId('explode-counters')).toBeTruthy();
    expect(analyzeCalls[0]).toBeTruthy();
    expect(analyzeCalls[0].projectTypes).toBeUndefined();
    expect(screen.getByTestId('project-type-detected-note').textContent).toContain('Detected: Marketing Site');
    expect(document.querySelector('[data-project-type-chip="marketing"]').getAttribute('aria-pressed')).toBe('true');

    // Switch from Marketing Site to E-commerce while in results (inline, no orange curtain)
    await user.click(document.querySelector('[data-project-type-chip="marketing"]'));
    await user.click(document.querySelector('[data-project-type-chip="ecommerce"]'));
    expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();

    // Re-ran /api/analyze with the updated projectTypes
    await waitFor(() => {
      expect(analyzeCalls.some((c) => Array.isArray(c.projectTypes) && c.projectTypes.includes('ecommerce'))).toBe(true);
    });

    // Open Brief card and confirm Universal & E-commerce specific groupings + To be confirmed slots
    await user.click(screen.getByRole('button', { name: /generate brief/i }));
    const reqs = await screen.findByTestId('brief-grouped-requirements');
    expect(reqs.textContent).toContain('Universal');
    expect(reqs.textContent).toContain('E-commerce specific');
    expect(reqs.textContent).toContain('Payment gateway');
    expect(reqs.textContent).toContain('Catalog size');
    expect(reqs.textContent).toContain('Shipping rules');
    expect(reqs.textContent).toContain('Tax rules');
    expect(reqs.textContent).toContain('To be confirmed');

    // Verify 429 rate-limit shows friendly message and disables Analyse button
    cleanup();
    localStorage.clear();
    simulateRateLimit = true;
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );
    await user.click(screen.getByRole('button', { name: /analyse/i }));
    const alert = await screen.findByTestId('analyze-status-alert');
    expect(alert.textContent).toMatch(/Too many requests\. Please try again in 4\d seconds\./i);
    expect(document.getElementById('explode-analyse-btn').disabled).toBe(true);

    // Also verify 390px mobile grouped results view with gibberish (empty types -> none selected)
    cleanup();
    localStorage.clear();
    simulateRateLimit = false;
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { value: 390, writable: true, configurable: true });
    try {
      render(
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      );
      const mobileTextarea = screen.getByLabelText(/original client message/i, { selector: 'textarea' });
      expect(screen.queryByTestId('project-type-chips')).toBeNull();
      await user.clear(mobileTextarea);
      await user.type(mobileTextarea, 'blorb flibberish qwertyuiop');
      await user.click(screen.getByRole('button', { name: /analyse/i }));
      await screen.findByTestId('mobile-exploded-parts');
      expect(screen.getByTestId('project-type-detected-note').textContent).toContain('What kind of project is this?');
      for (const typeId of ['marketing', 'webapp', 'ecommerce', 'mobile']) {
        expect(document.querySelector(`[data-project-type-chip="${typeId}"]`).getAttribute('aria-pressed')).toBe('false');
      }
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: originalWidth, writable: true, configurable: true });
    }
  });

  it('renders a single top-level portal tooltip above every tile on desktop (1440px) and tap-to-toggle / tap-outside-to-close on mobile (390px)', async () => {
    // 1) Unit check: flips below when no room above, clamps to viewport edges
    const topEdgePlacement = computeTooltipPlacement({
      anchorRect: { left: 20, top: 18, right: 200, bottom: 88, width: 180, height: 70 },
      vw: 390,
      vh: 844,
      isMobile: true,
    });
    expect(topEdgePlacement.dir).toBe('below');
    expect(topEdgePlacement.cardX).toBeGreaterThanOrEqual(12);
    expect(topEdgePlacement.cardX + topEdgePlacement.cardW).toBeLessThanOrEqual(390 - 12);
    expect(topEdgePlacement.cardY).toBeGreaterThanOrEqual(88);

    const user = userEvent.setup();
    const originalW = window.innerWidth;
    const originalH = window.innerHeight;

    // 2) Desktop (1440x900): hover every tile, confirm single body-portal tooltip at z-index 9999 + pointer-events none + tile wrapper z-index 50
    Object.defineProperty(window, 'innerWidth', { value: 1440, writable: true, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 900, writable: true, configurable: true });
    try {
      render(
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      );

      await user.click(screen.getByRole('button', { name: /online store/i }));
      await user.click(screen.getByRole('button', { name: /analyse/i }));
      const stage = await screen.findByTestId('explode-stage');

      const tiles = Array.from(stage.querySelectorAll('[data-explode-part]'));
      expect(tiles.length).toBeGreaterThan(0);

      for (const tile of tiles) {
        await user.hover(tile);
        const tooltips = document.querySelectorAll('[data-testid="explode-portal-tooltip"]');
        expect(tooltips.length).toBe(1);
        const tip = tooltips[0];
        // Attached to document.body, NOT trapped inside explode-stage (z-10)
        expect(stage.contains(tip)).toBe(false);
        expect(document.body.contains(tip)).toBe(true);
        expect(Number(tip.style.zIndex)).toBeGreaterThanOrEqual(9999);
        expect(tip.style.pointerEvents).toBe('none');
        expect(tip.getAttribute('data-tooltip-part-id')).toBe(tile.getAttribute('data-explode-part'));
        // Hovered tile wrapper raised to z-index 50
        const wrap = tile.closest('[data-explode-part-wrap]');
        expect(Number(wrap.style.zIndex)).toBe(50);
        // Clamped within 1440x900 viewport
        const left = parseFloat(tip.style.left);
        const top = parseFloat(tip.style.top);
        const width = parseFloat(tip.style.width);
        expect(left).toBeGreaterThanOrEqual(12);
        expect(left + width).toBeLessThanOrEqual(1440 - 12);
        expect(top).toBeGreaterThanOrEqual(12);
        expect(top).toBeLessThanOrEqual(900 - 12);
      }
    } finally {
      cleanup();
      localStorage.clear();
    }

    // 3) Mobile (390px): tap opens one tooltip, tapping another replaces it, tapping outside closes it
    Object.defineProperty(window, 'innerWidth', { value: 390, writable: true, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 844, writable: true, configurable: true });
    try {
      render(
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      );

      await user.click(screen.getByRole('button', { name: /analyse/i }));
      const mobileList = await screen.findByTestId('mobile-exploded-parts');
      const mobileTiles = Array.from(mobileList.querySelectorAll('[data-explode-part]'));
      expect(mobileTiles.length).toBeGreaterThan(1);

      // Tap first tile -> opens 1 portal tooltip
      await user.click(mobileTiles[0]);
      expect(document.querySelectorAll('[data-testid="explode-portal-tooltip"]').length).toBe(1);
      expect(
        document.querySelector('[data-testid="explode-portal-tooltip"]').getAttribute('data-tooltip-part-id')
      ).toBe(mobileTiles[0].getAttribute('data-explode-part'));

      // Tap second tile -> still only 1 tooltip open, switched to second tile
      await user.click(mobileTiles[1]);
      expect(document.querySelectorAll('[data-testid="explode-portal-tooltip"]').length).toBe(1);
      expect(
        document.querySelector('[data-testid="explode-portal-tooltip"]').getAttribute('data-tooltip-part-id')
      ).toBe(mobileTiles[1].getAttribute('data-explode-part'));

      // Tap outside -> closes tooltip
      await user.click(document.body);
      expect(document.querySelectorAll('[data-testid="explode-portal-tooltip"]').length).toBe(0);
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: originalW, writable: true, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: originalH, writable: true, configurable: true });
    }
  });

  it('returns to landing page via ORIGINAL MESSAGE dock and ClearScope logo after animated curtain, marks completed parts green, and keeps all HUD/brief buttons working', async () => {
    const gsap = (await import('gsap')).default;
    markIntroSeen();
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(prefers-reduced-motion: no-preference)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    window.print = vi.fn();

    const user = userEvent.setup();
    try {
      render(
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      );

      await user.click(screen.getByRole('button', { name: /online store/i }));
      await user.click(screen.getByRole('button', { name: /analyse/i }));

      // Advance the Analyse transition curtain enter + exit timelines just like real desktop playback
      expect(await screen.findByTestId('kinetic-intro-overlay')).toBeTruthy();
      await act(async () => {
        gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => tween.progress(1));
      });
      await waitFor(() => {
        expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
      });

      const dockBtn = document.getElementById('explode-dock-btn');
      expect(dockBtn).toBeTruthy();
      expect(dockBtn.disabled).toBe(false);

      // Completed / CLEAR parts & confirmed counters render in green
      const clearTile = document.querySelector('[data-part-status="CLEAR"]');
      expect(clearTile).toBeTruthy();
      expect(clearTile.querySelector('.explode-part-card').className).toContain('border-[#22C55E]');
      expect(screen.getByTestId('explode-counters').innerHTML).toContain('text-[#4ADE80]');

      // Clicking ORIGINAL MESSAGE dock takes the user back to the landing page (even after animated curtain)
      await user.click(dockBtn);
      await act(async () => {
        gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => tween.progress(1));
      });
      expect(
        await screen.findByLabelText(/original client message/i, { selector: 'textarea' })
      ).toBeTruthy();

      // Re-analyse and verify all HUD, Focus, and Brief buttons work
      await user.click(screen.getByRole('button', { name: /analyse/i }));
      await waitFor(() => {
        expect(screen.getByTestId('kinetic-intro-overlay')).toBeTruthy();
      });
      await act(async () => {
        gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => tween.progress(1));
      });
      await waitFor(() => {
        expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
      });

      // SFX toggle button
      const sfxBtn = document.getElementById('explode-sound-toggle');
      expect(sfxBtn.textContent).toBe('SFX Off');
      await user.click(sfxBtn);
      expect(sfxBtn.textContent).toBe('SFX On');

      // Click a missing/vague part, answer it, confirm RESOLVED status turns green, then Zoom out
      const missingPart = document.querySelector('[data-part-status="MISSING"]');
      await user.click(missingPart);
      await act(async () => {
        gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => tween.progress(1));
      });
      const focusPanel = await screen.findByTestId('explode-focus-panel');
      const chipBtn = focusPanel.querySelector('button[type="button"]');
      await user.click(chipBtn);
      expect(screen.getByTestId('explode-focus-status').className).toContain('text-[#4ADE80]');
      await user.click(document.getElementById('explode-zoom-out-btn'));
      await act(async () => {
        gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => tween.progress(1));
      });

      // Generate brief -> Back to canvas -> Generate brief -> Edit message returns to landing page
      await user.click(document.getElementById('explode-generate-brief-btn'));
      await act(async () => {
        gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => tween.progress(1));
      });
      expect(await screen.findByTestId('explode-brief-card')).toBeTruthy();

      await user.click(document.getElementById('explode-back-exploded-btn'));
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30));
        gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => tween.progress(1));
      });
      await waitFor(() => {
        expect(document.querySelector('[data-explode-phase="exploded"]')).toBeTruthy();
      });

      await user.click(document.getElementById('explode-generate-brief-btn'));
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30));
        gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => tween.progress(1));
      });
      expect(await screen.findByTestId('explode-brief-card')).toBeTruthy();

      await user.click(document.getElementById('explode-new-prompt-btn'));
      expect(
        await screen.findByLabelText(/original client message/i, { selector: 'textarea' })
      ).toBeTruthy();
    } finally {
      gsap.globalTimeline.clear();
      resetIntroSeen();
      sessionStorage.clear();
    }
  });
});
