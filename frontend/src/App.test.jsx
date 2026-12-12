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
  window.scrollTo = vi.fn();
  if (!window.matchMedia) {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  }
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
  it('renders Exploded Prompt HUD on /, supports samples & particle background, and navigates to Workspace', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(document.title).toMatch(/clearscope/i);
    expect(screen.getByTestId('particle-wave-background')).toBeTruthy();

    const promptInput = screen.getByLabelText(/original client message/i, { selector: 'textarea' });
    await user.click(screen.getByRole('button', { name: /online store/i }));
    expect(promptInput.value).toBe('Need an online store that converts fast.');

    await user.click(screen.getByRole('link', { name: /workspace/i }));
    expect(await screen.findByText(/original client message/i)).toBeTruthy();
    expect(document.title).toBe('Analyse Request — ClearScope');
  });

  it('renders scroll-driven classic Landing on /classic, syncs sample chips & copies Brief', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/classic']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getAllByRole('heading', { name: /turn vague requests into clear decisions/i }).length).toBeGreaterThanOrEqual(1);

    const heroInputs = screen.getAllByLabelText(/original client message/i, { selector: 'textarea' });
    await user.click(screen.getAllByRole('button', { name: /cafe website/i })[0]);
    expect(heroInputs[0].value).toBe('Build a warm cafe website with online menu soon.');

    const writeSpy = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(screen.getAllByRole('button', { name: /copy brief/i })[0]);
    expect(writeSpy).toHaveBeenCalledWith(
      expect.stringContaining('Build a warm cafe website with online menu soon.')
    );
  });

  it('derives baseline coverage, supports editable brief & copy all questions, and updates Coverage & Brief', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/intake']}>
        <AppRoutes />
      </MemoryRouter>
    );

    // On first visit, text box is blank and all questions & findings are hidden
    expect(screen.getByLabelText('Project Brief').value).toBe('');
    expect(screen.queryByText(/questions to clarify/i)).toBeNull();
    expect(screen.queryByText(/baseline coverage/i, { selector: 'h3, div' })).toBeNull();

    // Select a sample placeholder (does not prefill text) and press Tab to fill it
    await user.click(screen.getByRole('button', { name: 'Landing page' }));
    const briefBox = screen.getByLabelText('Project Brief');
    expect(briefBox.value).toBe('');
    await user.tab();
    expect(briefBox.value).toMatch(/real estate business/i);
    await user.click(screen.getByRole('button', { name: /analyse request/i }));

    // Coverage & questions appear after analysis
    expect(await screen.findByText(/2 of 5 \(40%\)/i)).toBeTruthy();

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

    // Pressing Enter in an answer textarea saves the answer without clicking Save answer
    const answerInputs = screen.getAllByPlaceholderText(/record the client's answer here/i);
    await user.type(answerInputs[0], 'Launch by May 15{Enter}');
    expect((await screen.findAllByText('Launch by May 15')).length).toBeGreaterThanOrEqual(1);

    // Navigate to Baseline Coverage via sidebar
    const sidebar = screen.getByRole('navigation', { name: /workspace navigation/i });
    await user.click(within(sidebar).getByRole('link', { name: /baseline coverage/i }));
    expect(await screen.findByRole('heading', { name: /baseline coverage/i })).toBeTruthy();
    expect(document.title).toBe('Baseline Coverage — ClearScope');
    expect(screen.getByRole('img', { name: /scope completeness radar/i })).toBeTruthy();
    expect(screen.getByText(/coverage updates automatically as you answer/i)).toBeTruthy();

    // Navigate to Project Brief via sidebar
    await user.click(within(sidebar).getByRole('link', { name: /^brief$/i }));
    expect(await screen.findByRole('heading', { name: /project brief/i })).toBeTruthy();
    expect(document.title).toBe('Project Brief — ClearScope');
    expect(screen.getByText(/clearscope_project_brief\.md/i)).toBeTruthy();

    // Verify Brief syncs answered questions, avoids contradictory Confirmed/To be confirmed, and has no undefined checklist items
    const briefContent = document.body.textContent;
    expect(briefContent).toContain('Launch by May 15');
    expect(briefContent).toContain('SCOPE STATUS: NOT READY');
    expect(briefContent).toContain('Source: Q1');
    expect(briefContent).not.toMatch(/\(Confirmed\):\s*To be confirmed/i);
    expect(briefContent).not.toMatch(/\[[ x]\]\s*undefined/);

    // Verify Follow-Up Message tab renders and copies only open items
    await user.click(screen.getByRole('button', { name: /^follow-up message$/i }));
    expect(document.body.textContent).toMatch(/quick follow-up/i);
    await user.click(screen.getAllByRole('button', { name: /^copy follow-up message$/i })[0]);
    expect(writeSpy).toHaveBeenCalledWith(expect.stringContaining('Quick follow-up'));
  });

  it('refuses to confirm non-answers ("idk all that") and flags partial answers ("images and all i will provide")', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/intake']}>
        <AppRoutes />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Landing page' }));
    await user.tab();
    await user.click(screen.getByRole('button', { name: /analyse request/i }));
    await screen.findByText(/2 of 5 \(40%\)/i);

    // Navigate to Questions page
    const sidebar = screen.getByRole('navigation', { name: /workspace navigation/i });
    await user.click(within(sidebar).getByRole('link', { name: /questions/i }));

    const inputs = await screen.findAllByPlaceholderText(/record the client's answer/i);
    // Q2 in real-estate fixture is Content & assets, Q3 is Definition of done
    await user.type(inputs[1], 'images and all i will provide{Enter}');
    expect(await screen.findByText(/partial answer — still missing details/i)).toBeTruthy();

    await user.type(inputs[2], 'idk all that{Enter}');
    expect(await screen.findByText(/unresolved — not marked confirmed/i)).toBeTruthy();

    // Coverage must remain at 2 of 5 (40%) — neither Partial nor Unresolved was falsely confirmed
    await user.click(within(sidebar).getByRole('link', { name: /^brief$/i }));
    expect(document.body.textContent).toContain('SCOPE STATUS: NOT READY (2/5 Confirmed · 1 Partial · 2 Unresolved)');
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
