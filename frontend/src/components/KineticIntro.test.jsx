// @vitest-environment jsdom
import { StrictMode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, act, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import gsap from 'gsap';
import fixture from '../test/real-estate.json';
import { AppRoutes } from '../App.jsx';
import { INTRO_STORAGE_KEY, INTRO_WORDMARK, KineticIntro } from './KineticIntro.jsx';

function mockMatchMedia(reducedMotion) {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches:
      query === '(prefers-reduced-motion: reduce)'
        ? reducedMotion
        : query === '(prefers-reduced-motion: no-preference)'
          ? !reducedMotion
          : false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  document.body.style.overflow = '';
  document.documentElement.style.overflow = '';
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn();
  mockMatchMedia(false);
  globalThis.fetch = vi.fn(async (url) => {
    if (String(url).endsWith('/api/health')) {
      return { ok: true, json: async () => ({ ok: true, drafts: false }) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
  document.body.style.overflow = '';
  document.documentElement.style.overflow = '';
  gsap.globalTimeline.clear();
});

describe('KineticIntro', () => {
  it('plays on first visit to "/", locks scroll, renders 3D triangles behind CLEARSCOPE, and marks seen only on completion', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const overlay = screen.getByTestId('kinetic-intro-overlay');
    expect(overlay).toBeTruthy();
    expect(overlay.className).toContain('bg-[#FF4D2A]');
    expect(overlay.className).toContain('z-[10100]');
    expect(overlay.textContent).toBe('CLEARSCOPE');

    const triangles = screen.getByTestId('kinetic-intro-triangles');
    expect(triangles.querySelectorAll('.cs-triangle').length).toBe(6);
    expect(triangles.querySelectorAll('.cs-dot').length).toBe(18);

    const chars = overlay.querySelectorAll('.kinetic-intro-char');
    expect(chars.length).toBe(INTRO_WORDMARK.length);
    expect(document.body.style.overflow).toBe('hidden');
    expect(sessionStorage.getItem(INTRO_STORAGE_KEY)).toBeNull();

    act(() => {
      gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => {
        tween.progress(1);
      });
    });

    expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(sessionStorage.getItem(INTRO_STORAGE_KEY)).toBe('1');
  });

  it('skips the intro on repeat visits within the same session so paste box and Analyse button appear immediately', () => {
    sessionStorage.setItem(INTRO_STORAGE_KEY, '1');

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(screen.getByLabelText(/original client message/i, { selector: 'textarea' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /analyse/i })).toBeTruthy();
  });

  it('force-replays when ?intro=1 is present even after sessionStorage is marked seen', () => {
    sessionStorage.setItem(INTRO_STORAGE_KEY, '1');

    render(
      <MemoryRouter initialEntries={['/?intro=1']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const overlay = screen.getByTestId('kinetic-intro-overlay');
    expect(overlay).toBeTruthy();
    expect(overlay.className).toContain('z-[10100]');
    expect(document.body.style.overflow).toBe('hidden');

    act(() => {
      gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => {
        tween.progress(1);
      });
    });

    expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('never mounts on non-landing routes like /history or /auth', () => {
    render(
      <MemoryRouter initialEntries={['/history']}>
        <AppRoutes />
      </MemoryRouter>
    );
    expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
    cleanup();

    render(
      <MemoryRouter initialEntries={['/auth']}>
        <AppRoutes />
      </MemoryRouter>
    );
    expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
  });

  it('skips the intro completely when prefers-reduced-motion: reduce is enabled', () => {
    mockMatchMedia(true);

    render(
      <MemoryRouter initialEntries={['/?intro=1']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('guards StrictMode double-mount against premature sessionStorage lock when unmounted before completion', () => {
    const onComplete = vi.fn();
    const { unmount } = render(
      <StrictMode>
        <KineticIntro onComplete={onComplete} />
      </StrictMode>
    );
    expect(sessionStorage.getItem(INTRO_STORAGE_KEY)).toBeNull();
    unmount();
    expect(sessionStorage.getItem(INTRO_STORAGE_KEY)).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('skips cleanly on Escape, restores body scroll lock, and marks sessionStorage seen', () => {
    render(
      <MemoryRouter initialEntries={['/?intro=1']}>
        <AppRoutes />
      </MemoryRouter>
    );
    expect(screen.getByTestId('kinetic-intro-overlay')).toBeTruthy();
    expect(document.body.style.overflow).toBe('hidden');

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(sessionStorage.getItem(INTRO_STORAGE_KEY)).toBe('1');
  });

  it('reuses Signal Orange curtain on Analyse: slides in from top while API runs, reveals finalized exploded view downward, and does not re-trigger on chip toggle', async () => {
    sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    const analyzeCalls = [];
    let resolveFirstAnalyze;
    const firstAnalyzePromise = new Promise((resolve) => {
      resolveFirstAnalyze = resolve;
    });

    globalThis.fetch = vi.fn(async (url, init) => {
      const s = String(url);
      if (s.endsWith('/api/health')) {
        return { ok: true, json: async () => ({ ok: true, drafts: false, mongodb: false, googleAuth: true }) };
      }
      if (s.endsWith('/api/auth/me')) {
        return { ok: true, json: async () => ({ authenticated: false, connected: false, user: null, storageMode: 'local' }) };
      }
      if (s.endsWith('/api/analyze')) {
        const body = init?.body ? JSON.parse(init.body) : {};
        analyzeCalls.push(body);
        if (analyzeCalls.length === 1) {
          return firstAnalyzePromise;
        }
        const selectedTypes = Array.isArray(body.projectTypes) ? body.projectTypes : ['marketing'];
        return {
          ok: true,
          json: async () => ({
            ...fixture,
            source: body.text || '',
            detectedTypes: ['marketing'],
            selectedTypes,
            projectTypeDetection: { types: ['marketing'], confidence: 'high' },
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    // Landing page is clean: no intro overlay and no project-type chips
    expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
    expect(screen.queryByTestId('project-type-chips')).toBeNull();

    const textarea = screen.getByLabelText(/original client message/i, { selector: 'textarea' });
    fireEvent.change(textarea, { target: { value: 'Need a landing page for my law firm' } });

    // Click Analyse -> orange transition curtain mounts immediately while API is pending
    fireEvent.click(screen.getByRole('button', { name: /analyse/i }));

    const overlay = screen.getByTestId('kinetic-intro-overlay');
    expect(overlay.getAttribute('data-kinetic-mode')).toBe('transition');
    expect(overlay.className).toContain('bg-[#FF4D2A]');
    expect(overlay.textContent).toBe('CLEARSCOPE');
    expect(screen.getByTestId('kinetic-intro-triangles').querySelectorAll('.cs-triangle').length).toBe(6);
    expect(document.body.style.overflow).toBe('hidden');
    expect(analyzeCalls.length).toBe(1);
    expect(analyzeCalls[0].projectTypes).toBeUndefined();

    // Advance enter timeline (slides in from top + minimum hold) while API is still pending
    act(() => {
      gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => {
        tween.progress(1);
      });
    });

    // Curtain must stay covering the viewport until API completes (Escape / click cannot dismiss it)
    fireEvent.click(overlay);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(screen.getByTestId('kinetic-intro-overlay')).toBeTruthy();

    // Resolve /api/analyze with finalized AI-detected Marketing Site
    await act(async () => {
      resolveFirstAnalyze({
        ok: true,
        json: async () => ({
          ...fixture,
          source: 'Need a landing page for my law firm',
          detectedTypes: ['marketing'],
          selectedTypes: ['marketing'],
          projectTypeDetection: { types: ['marketing'], confidence: 'high' },
        }),
      });
    });

    // Behind the opaque curtain, exploded view & detected chips finalize before exit completes
    await waitFor(() => {
      expect(screen.getByTestId('explode-counters')).toBeTruthy();
      expect(screen.getByTestId('project-type-detected-note').textContent).toContain('Detected: Marketing Site');
    });
    expect(document.querySelector('[data-project-type-chip="marketing"]').getAttribute('aria-pressed')).toBe('true');

    // Advance exit timeline once scheduled after rAF commit until curtain exits downward and unmounts
    await waitFor(() => {
      act(() => {
        gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => {
          tween.progress(1);
        });
      });
      expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
    });

    // Curtain exited downward & unmounted cleanly; scroll unlocked; chips remain finalized
    expect(document.body.style.overflow).toBe('');
    expect(screen.getByTestId('project-type-detected-note').textContent).toContain('Detected: Marketing Site');

    // Toggling project-type chips inside the exploded view re-analyzes inline WITHOUT triggering the curtain
    fireEvent.click(document.querySelector('[data-project-type-chip="ecommerce"]'));
    await waitFor(() => {
      expect(analyzeCalls.length).toBe(2);
      expect(analyzeCalls[1].projectTypes).toContain('ecommerce');
    });
    expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
  }, 15000);

  it('recovers cleanly to landing page with alert when /api/analyze returns 429 during transition curtain', async () => {
    sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    globalThis.fetch = vi.fn(async (url) => {
      const s = String(url);
      if (s.endsWith('/api/health')) {
        return { ok: true, json: async () => ({ ok: true, drafts: false }) };
      }
      if (s.endsWith('/api/auth/me')) {
        return { ok: true, json: async () => ({ authenticated: false, connected: false, user: null, storageMode: 'local' }) };
      }
      if (s.endsWith('/api/analyze')) {
        return {
          ok: false,
          status: 429,
          headers: new Headers({ 'Retry-After': '30' }),
          json: async () => ({ error: 'rate_limited', retryAfter: 30 }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /analyse/i }));
    expect(screen.getByTestId('kinetic-intro-overlay').getAttribute('data-kinetic-mode')).toBe('transition');

    // Complete enter timeline so onCovered fires
    act(() => {
      gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => {
        tween.progress(1);
      });
    });

    // Wait for 429 handling + advance downward exit once scheduled after rAF commit
    await waitFor(() => {
      expect(screen.getByTestId('analyze-status-alert')).toBeTruthy();
      act(() => {
        gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => {
          tween.progress(1);
        });
      });
      expect(screen.queryByTestId('kinetic-intro-overlay')).toBeNull();
    });

    expect(document.body.style.overflow).toBe('');
    expect(screen.getByTestId('analyze-status-alert').textContent).toMatch(/too many requests/i);
  });

  it('transition mode never writes clearscope_intro_seen to sessionStorage', () => {
    const onCovered = vi.fn();
    const onComplete = vi.fn();
    render(
      <KineticIntro
        mode="transition"
        ready
        onCovered={onCovered}
        onComplete={onComplete}
      />
    );

    act(() => {
      gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => {
        tween.progress(1);
      });
    });
    act(() => {
      gsap.globalTimeline.getChildren(true, true, true).forEach((tween) => {
        tween.progress(1);
      });
    });

    expect(onCovered).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(INTRO_STORAGE_KEY)).toBeNull();
  });
});

