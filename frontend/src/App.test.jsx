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

describe('ClearScope Round 2 workspace', () => {
  it('renders Landing real samples, sets page titles, and navigates to Request Analysis', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(document.title).toMatch(/clearscope/i);
    expect(screen.getByRole('heading', { name: /turn vague requests into clear decisions/i })).toBeTruthy();
    expect(screen.getByLabelText(/clearscope interactive request workspace preview/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /analyse a request/i }));
    expect(await screen.findByText(/original client message/i)).toBeTruthy();
    expect(document.title).toBe('Analyse Request — ClearScope');
  });

  it('derives baseline coverage, supports editable brief & copy all questions, and updates Coverage & Brief', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/intake']}>
        <AppRoutes />
      </MemoryRouter>
    );

    // 1 of 5 covered = 20%
    expect(screen.getByText(/1 of 5 \(20%\)/i)).toBeTruthy();

    // Load sample and run live /api/analyze
    await user.click(screen.getByRole('button', { name: 'Landing page' }));
    await user.click(screen.getByRole('button', { name: /analyse request/i }));

    const src = await screen.findByTestId('source-text');
    expect(src.textContent).toBe(fixture.source);
    expect(within(src).getAllByRole('button').length).toBe(fixture.items.length);

    // Consistent question naming (no "Follow-up N" next to "Content & assets")
    expect(screen.queryByText(/follow-up/i)).toBeNull();
    expect(screen.getByText('Style & visual direction')).toBeTruthy();

    // Edit a question prompt and click "Copy all questions"
    const writeSpy = vi.spyOn(navigator.clipboard, 'writeText');
    const qInput = screen.getByLabelText(/question wording/i, { selector: '#q-prompt-q1' });
    await user.clear(qInput);
    await user.type(qInput, 'What exact launch date do we need?');
    await user.click(screen.getByRole('button', { name: /copy all questions/i }));
    expect(writeSpy).toHaveBeenCalledWith(
      expect.stringContaining('1. What exact launch date do we need?')
    );

    // Edit a brief field directly
    const budgetInput = screen.getByLabelText(/budget & constraints/i);
    await user.clear(budgetInput);
    await user.type(budgetInput, '$3,000 fixed');
    expect(budgetInput.value).toBe('$3,000 fixed');

    // Navigate to Baseline Coverage via sidebar
    const sidebar = screen.getByRole('navigation', { name: /workspace navigation/i });
    await user.click(within(sidebar).getByRole('link', { name: /baseline coverage/i }));
    expect(await screen.findByRole('heading', { name: /baseline coverage/i })).toBeTruthy();
    expect(document.title).toBe('Baseline Coverage — ClearScope');
    expect(screen.getByRole('img', { name: /scope completeness radar/i })).toBeTruthy();

    // Mark all open items covered
    const applyBtn = screen.getByRole('button', { name: /mark all .* open items covered/i });
    await user.click(applyBtn);

    // Navigate to Project Brief via sidebar
    await user.click(within(sidebar).getByRole('link', { name: /^brief$/i }));
    expect(await screen.findByRole('heading', { name: /project brief/i })).toBeTruthy();
    expect(document.title).toBe('Project Brief — ClearScope');
    expect(screen.getByText(/clearscope_project_brief\.md/i)).toBeTruthy();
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
    await user.type(textarea, 'Need an app for my gym with member login, 2 weeks, 20k budget.');
    await user.click(screen.getByRole('button', { name: /analyse request/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/cannot reach/i);
    expect(screen.getByLabelText('Project Brief').value).toBe(
      'Need an app for my gym with member login, 2 weeks, 20k budget.'
    );
  });
});
