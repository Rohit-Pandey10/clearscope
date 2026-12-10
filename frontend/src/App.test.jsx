// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import fixture from './test/real-estate.json';
import { AppRoutes } from './App.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

beforeEach(() => {
  localStorage.clear();
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn().mockResolvedValue() },
    configurable: true,
  });
  globalThis.fetch = vi.fn(async (url) => {
    if (String(url).endsWith('/api/health')) {
      return { ok: true, json: async () => ({ ok: true, drafts: false }) };
    }
    if (String(url).endsWith('/api/analyze')) {
      return { ok: true, json: async () => fixture };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });
});

describe('ClearScope user-friendly workspace', () => {
  it('renders Landing preview and navigates to Request Analysis', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /turn vague requests into clear decisions/i })).toBeTruthy();
    expect(screen.getByLabelText(/clearscope interactive request workspace preview/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /analyse a request/i }));
    expect(await screen.findByText(/original client message/i)).toBeTruthy();
  });

  it('runs live analysis on /intake, shows highlighted quotes & findings, and navigates to Missing Details & Briefs', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/intake']}>
        <AppRoutes />
      </MemoryRouter>
    );

    // Preloaded sample readiness
    expect(screen.getByText(/88% clear/i)).toBeTruthy();

    // Load sample and run live /api/analyze
    await user.click(screen.getByRole('button', { name: 'Landing page' }));
    await user.click(screen.getByRole('button', { name: /analyse request/i }));

    const src = await screen.findByTestId('source-text');
    expect(src.textContent).toBe(fixture.source);
    expect(within(src).getAllByRole('button').length).toBe(fixture.items.length);

    // Navigate to Missing Details via sidebar
    const sidebar = screen.getByRole('navigation', { name: /workspace navigation/i });
    await user.click(within(sidebar).getByRole('link', { name: /missing details/i }));
    expect(await screen.findByRole('heading', { name: /missing details & scope check/i })).toBeTruthy();
    expect(screen.getByRole('img', { name: /scope completeness radar/i })).toBeTruthy();

    // Add suggested items to brief
    const applyBtn = screen.getByRole('button', { name: /add .* suggested items to brief/i });
    await user.click(applyBtn);

    // Navigate to Briefs via sidebar
    await user.click(within(sidebar).getByRole('link', { name: /^briefs$/i }));
    expect(await screen.findByRole('heading', { name: /project brief & action plan/i })).toBeTruthy();
    expect(screen.getByText(/clearscope_project_spec\.md/i)).toBeTruthy();
  });

  it('shows a clear alert and keeps brief text when backend is unreachable', async () => {
    globalThis.fetch = vi.fn(async (url) => {
      if (String(url).endsWith('/api/health')) return { ok: true, json: async () => ({}) };
      throw new TypeError('Network failure');
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/intake']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const textarea = screen.getByLabelText('Project Brief');
    await user.clear(textarea);
    await user.type(textarea, 'Build a modern website quickly.');
    await user.click(screen.getByRole('button', { name: /analyse request/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/cannot reach/i);
    expect(screen.getByLabelText('Project Brief').value).toBe('Build a modern website quickly.');
  });
});
