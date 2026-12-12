// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import fixture from './test/real-estate.json';
import { AppRoutes } from './App.jsx';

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
    expect(screen.getByTestId('home-auth-btn').textContent).toBe('MAYA');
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
});
