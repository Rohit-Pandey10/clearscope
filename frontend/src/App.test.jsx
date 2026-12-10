// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import fixture from './test/real-estate.json';
import App from './App.jsx';

afterEach(cleanup);
beforeEach(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue() }, configurable: true });
  globalThis.fetch = vi.fn(async (url) => {
    if (String(url).endsWith('/api/health')) return { ok: true, json: async () => ({ ok: true, drafts: false }) };
    if (String(url).endsWith('/api/analyze')) return { ok: true, json: async () => fixture };
    return { ok: false, status: 404, json: async () => ({}) };
  });
});

describe('ClearScope main flow', () => {
  it('paste -> review -> highlight -> edit -> copy', async () => {
    const user = userEvent.setup();
    render(<App />);
    const review = screen.getByRole('button', { name: /review this request/i });
    expect(review.disabled).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Landing page' }));
    await user.click(review);

    // original text preserved and marked up
    const src = await screen.findByTestId('source-text');
    expect(src.textContent).toBe(fixture.source);
    expect(within(src).getAllByRole('button').length).toBe(fixture.items.length);

    // summary + sections exist
    expect(screen.getByTestId('summary').textContent).toMatch(/confirmed.*unclear.*not mentioned/);
    for (const h of ['Draft brief', 'Questions for the client', 'Deliverables checklist', 'What the message says']) {
      expect(screen.getByRole('heading', { name: h })).toBeTruthy();
    }

    // clicking a finding marks the source
    const unclear = fixture.items.find((i) => i.status === 'unclear');
    const findings = screen.getByRole('heading', { name: 'What the message says' }).closest('section');
    await user.click(within(findings).getByRole('button', { name: new RegExp(`“${unclear.quote}”`) }));
    expect(within(src).getByRole('button', { name: new RegExp(unclear.quote) }).className).toMatch(/mark-active/);

    // edit a brief field and an item in the checklist
    const budget = screen.getByLabelText('Budget & constraints');
    await user.clear(budget); await user.type(budget, 'Rs 20000');
    await user.click(screen.getAllByRole('checkbox')[0]);

    // copy full brief uses the edit
    await user.click(screen.getByRole('button', { name: 'Copy full brief' }));
    await waitFor(async () => expect((await navigator.clipboard.readText()).length).toBeGreaterThan(0));
    const copied = await navigator.clipboard.readText();
    expect(copied).toMatch(/Budget & constraints \[Missing\]: Rs 20000/);
    expect(copied).toMatch(/\[x\]/);
    expect(copied).toMatch(/Questions for the client\n1\./);

    // edit message returns to the input with the text intact
    await user.click(screen.getByRole('button', { name: 'Edit message' }));
    expect(screen.getByLabelText('Client message').value).toContain('landing page');
  });

  it('shows a clear error and keeps the text when the server is unreachable', async () => {
    globalThis.fetch = vi.fn(async (url) => { if (String(url).endsWith('/api/health')) return { ok: true, json: async () => ({}) }; throw new TypeError('fail'); });
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('Client message'), 'Build a modern website quickly.');
    await user.click(screen.getByRole('button', { name: /review this request/i }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/cannot reach/i);
    expect(screen.getByLabelText('Client message').value).toBe('Build a modern website quickly.');
  });
});
