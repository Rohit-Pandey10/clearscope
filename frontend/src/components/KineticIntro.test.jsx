// @vitest-environment jsdom
import { StrictMode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import gsap from 'gsap';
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
});

