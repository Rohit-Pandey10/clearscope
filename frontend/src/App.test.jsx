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

describe('ClearScope multi-page workspace', () => {
  it('renders Landing playground and navigates to Intake', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /bring clarity to chaotic briefs/i })).toBeTruthy();
    expect(screen.getByLabelText(/clearscope interactive scoping playground/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /try clearscope free/i }));
    expect(await screen.findByRole('heading', { name: /requirement intake & clarification/i })).toBeTruthy();
  });

  it('runs live analysis on /intake, shows verified quotes, resolves questions, and checks Gap Radar & Deliverables', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/intake']}>
        <AppRoutes />
      </MemoryRouter>
    );

    // Preloaded demo state matches spec
    expect(screen.getByText(/Clarification Progress: 88%/i)).toBeTruthy();

    // Load example and run live /api/analyze
    await user.click(screen.getByRole('button', { name: 'Landing page' }));
    await user.click(screen.getByRole('button', { name: /analyze brief/i }));

    const src = await screen.findByTestId('source-text');
    expect(src.textContent).toBe(fixture.source);
    expect(within(src).getAllByRole('button').length).toBe(fixture.items.length);

    // Navigate to Gap Radar via sidebar
    await user.click(screen.getByRole('link', { name: /scope gap radar/i }));
    expect(await screen.findByRole('heading', { name: /scope gap radar & risk matrix/i })).toBeTruthy();
    expect(screen.getByRole('img', { name: /scope completeness radar/i })).toBeTruthy();

    // Apply recommendations
    const applyBtn = screen.getByRole('button', { name: /apply .* recommendations to scope/i });
    await user.click(applyBtn);

    // Navigate to Deliverables via sidebar
    await user.click(screen.getByRole('link', { name: /^deliverables$/i }));
    expect(await screen.findByRole('heading', { name: /deliverable forge & project specifications/i })).toBeTruthy();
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
    await user.click(screen.getByRole('button', { name: /analyze brief/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/cannot reach/i);
    expect(screen.getByLabelText('Project Brief').value).toBe('Build a modern website quickly.');
  });
});
