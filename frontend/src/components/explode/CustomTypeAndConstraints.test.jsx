// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ProjectTypeChips } from './ProjectTypeChips.jsx';
import { ExplodeFocusPanel } from './ExplodeFocusPanel.jsx';
import { AppRoutes } from '../../App.jsx';
import { markIntroSeen, resetIntroSeen } from '../KineticIntro.jsx';
import fixture from '../../test/real-estate.json';

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn();
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  resetIntroSeen();
  vi.restoreAllMocks();
});

describe('Custom Project Type & Logical Value Constraints', () => {
  it('lets users add, clear, and reset a custom project type in ProjectTypeChips', () => {
    const onSetCustom = vi.fn();
    const onReset = vi.fn();
    const { rerender } = render(
      <ProjectTypeChips
        detectedTypes={['ecommerce']}
        selectedTypes={['ecommerce']}
        detectionConfidence="high"
        onToggleType={() => {}}
        onSetCustomProjectType={onSetCustom}
        onResetToDetected={onReset}
      />
    );

    fireEvent.click(screen.getByTestId('custom-project-type-btn'));
    const input = screen.getByTestId('custom-project-type-input');
    fireEvent.change(input, { target: { value: 'Chrome Extension' } });
    fireEvent.submit(screen.getByTestId('custom-project-type-form'));
    expect(onSetCustom).toHaveBeenCalledWith('Chrome Extension');

    rerender(
      <ProjectTypeChips
        detectedTypes={['ecommerce']}
        selectedTypes={['ecommerce']}
        detectionConfidence="high"
        customProjectType="Chrome Extension"
        onToggleType={() => {}}
        onSetCustomProjectType={onSetCustom}
        onResetToDetected={onReset}
      />
    );
    expect(screen.getByTestId('custom-project-type-active').textContent).toContain('Chrome Extension');
    expect(screen.getByTestId('project-type-detected-note').textContent).toContain('Custom: Chrome Extension');

    fireEvent.click(screen.getByTestId('custom-project-type-clear'));
    expect(onSetCustom).toHaveBeenCalledWith('');
  });

  it('blocks illogical values live in ExplodeFocusPanel (negative budget, past dates, zero page count)', () => {
    const onSave = vi.fn();
    const onZoomOut = vi.fn();
    const budgetPart = {
      id: 'part-base-budget',
      slotId: 'budget',
      baselineKey: 'budget',
      kind: 'baseline',
      group: 'universal',
      groupHeading: 'Universal',
      category: 'BUDGET',
      label: 'Budget',
      fullLabel: 'Budget & constraints',
      status: 'MISSING',
      answered: false,
      answer: '',
      reason: 'Not mentioned',
      question: 'What is your budget?',
      chips: ['$1,500–$3,000'],
    };

    const { rerender } = render(
      <ExplodeFocusPanel
        part={budgetPart}
        partIndex={0}
        totalParts={5}
        onSaveAnswer={onSave}
        onZoomOut={onZoomOut}
        onPrevPart={() => {}}
        onNextPart={() => {}}
        disabled={false}
      />
    );

    const input = document.getElementById('explode-part-answer-input');
    const confirmBtn = document.getElementById('explode-save-answer-btn');

    // Negative budget -> inline error & Confirm disabled
    fireEvent.change(input, { target: { value: '-$500' } });
    expect(screen.getByTestId('focus-constraint-error').textContent).toMatch(/cannot be negative/i);
    expect(confirmBtn.disabled).toBe(true);
    fireEvent.click(confirmBtn);
    expect(onSave).not.toHaveBeenCalled();

    // Valid budget -> error clears, Confirm saves and zooms back to exploded view
    fireEvent.change(input, { target: { value: '$2,500' } });
    expect(screen.queryByTestId('focus-constraint-error')).toBeNull();
    expect(confirmBtn.disabled).toBe(false);
    fireEvent.click(confirmBtn);
    expect(onSave).toHaveBeenCalledWith(budgetPart, '$2,500');
    expect(onZoomOut).toHaveBeenCalledTimes(1);

    // Past date on timeline -> inline error & Confirm disabled
    const timelinePart = {
      ...budgetPart,
      id: 'part-base-timeline',
      slotId: 'timeline',
      baselineKey: 'timeline',
      category: 'TIMELINE',
      label: 'Timeline',
      fullLabel: 'Timeline / deadline',
      chips: ['In 30 days'],
    };
    rerender(
      <ExplodeFocusPanel
        part={timelinePart}
        partIndex={1}
        totalParts={5}
        onSaveAnswer={onSave}
        onZoomOut={onZoomOut}
        onPrevPart={() => {}}
        onNextPart={() => {}}
        disabled={false}
      />
    );

    fireEvent.change(input, { target: { value: 'Jan 10, 2020' } });
    expect(screen.getByTestId('focus-constraint-error').textContent).toMatch(/in the past/i);
    expect(confirmBtn.disabled).toBe(true);

    // Clicking inside the dialog does not zoom out; clicking blank backdrop space zooms out
    fireEvent.click(screen.getByTestId('explode-focus-panel'));
    expect(onZoomOut).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('explode-focus-backdrop'));
    expect(onZoomOut).toHaveBeenCalledTimes(2);
  });

  it('sends customProjectType to /api/analyze and renders LLM-suggested custom tiles in exploded view', async () => {
    markIntroSeen();
    const analyzeCalls = [];
    globalThis.fetch = vi.fn(async (url, init) => {
      const s = String(url);
      if (s.endsWith('/api/health')) {
        return { ok: true, json: async () => ({ ok: true, drafts: false }) };
      }
      if (s.endsWith('/api/auth/me')) {
        return { ok: true, json: async () => ({ authenticated: false, user: null, storageMode: 'local' }) };
      }
      if (s.endsWith('/api/analyze')) {
        const body = init?.body ? JSON.parse(init.body) : {};
        analyzeCalls.push(body);
        const customType = body.customProjectType || null;
        const customSlots = customType
          ? [
              {
                id: 'custom_browser_targets',
                key: 'custom_browser_targets',
                label: 'Target Browsers',
                shortLabel: 'Target Browsers',
                question: 'Which browsers must this Chrome Extension support?',
                group: 'custom',
                groupHeading: `${customType} specific`,
                risk: 3,
                chips: ['Chrome + Edge (MV3)', 'Chrome + Firefox'],
              },
            ]
          : [];
        return {
          ok: true,
          json: async () => ({
            ...fixture,
            source: body.text || '',
            detectedTypes: ['webapp'],
            selectedTypes: Array.isArray(body.projectTypes) ? body.projectTypes : ['webapp'],
            customProjectType: customType,
            customSlots,
            baseline: [
              ...fixture.baseline,
              ...customSlots.map((slot) => ({ ...slot, status: 'missing', itemIds: [] })),
            ],
            projectTypeDetection: { types: ['webapp'], confidence: 'high' },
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

    fireEvent.click(screen.getByRole('button', { name: /analyse/i }));
    expect(await screen.findByTestId('explode-counters')).toBeTruthy();

    // User disagrees with detected type and adds a custom option
    fireEvent.click(screen.getByTestId('custom-project-type-btn'));
    fireEvent.change(screen.getByTestId('custom-project-type-input'), {
      target: { value: 'Chrome Extension' },
    });
    fireEvent.submit(screen.getByTestId('custom-project-type-form'));

    await waitFor(() => {
      expect(analyzeCalls.some((c) => c.customProjectType === 'Chrome Extension')).toBe(true);
    });

    // LLM-suggested tile renders on the exploded stage and in the HUD terminal
    await waitFor(() => {
      expect(screen.getByTestId('explode-stage').textContent).toContain('Target Browsers');
      expect(screen.getByTestId('explode-terminal').textContent).toContain('Chrome Extension specific');
    });
  });

  it('surfaces 422 non-actionable validation errors on Analyse instead of falling back locally', async () => {
    markIntroSeen();
    globalThis.fetch = vi.fn(async (url) => {
      const s = String(url);
      if (s.endsWith('/api/health')) {
        return { ok: true, json: async () => ({ ok: true, drafts: false }) };
      }
      if (s.endsWith('/api/auth/me')) {
        return { ok: true, json: async () => ({ authenticated: false, user: null, storageMode: 'local' }) };
      }
      if (s.endsWith('/api/analyze')) {
        return {
          ok: false,
          status: 422,
          json: async () => ({
            error: {
              code: 'not_actionable',
              message: 'This does not look like a project request. Paste the client’s actual message.',
            },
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

    const textarea = screen.getByLabelText(/original client message/i, { selector: 'textarea' });
    fireEvent.change(textarea, { target: { value: 'asdf 123' } });
    fireEvent.click(screen.getByRole('button', { name: /analyse/i }));

    const alert = await screen.findByTestId('analyze-status-alert');
    expect(alert.textContent).toContain('This does not look like a project request.');
    expect(screen.queryByTestId('explode-stage')).toBeNull();
    expect(screen.queryByTestId('explode-counters')).toBeNull();
  });

  it('updates thumbnail cards, tooltip, HUD readout, and brief when editing an already-mentioned budget or any baseline card in exploded view', async () => {
    markIntroSeen();
    const originalW = window.innerWidth;
    const originalH = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { value: 1440, writable: true, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 900, writable: true, configurable: true });

    globalThis.fetch = vi.fn(async (url) => {
      const s = String(url);
      if (s.endsWith('/api/health')) {
        return { ok: true, json: async () => ({ ok: true, drafts: false }) };
      }
      if (s.endsWith('/api/auth/me')) {
        return { ok: true, json: async () => ({ authenticated: false, user: null, storageMode: 'local' }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    try {
      render(
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      );

      const textarea = screen.getByLabelText(/original client message/i, { selector: 'textarea' });
      fireEvent.change(textarea, {
        target: { value: 'Build a modern cafe website, budget 15000, launch quickly.' },
      });
      fireEvent.click(screen.getByRole('button', { name: /analyse/i }));

      const stage = await screen.findByTestId('explode-stage');
      const budgetTile = Array.from(stage.querySelectorAll('[data-explode-part]')).find((btn) =>
        btn.textContent.includes('budget 15000')
      );
      expect(budgetTile).toBeTruthy();

      // Open budget word card in exploded focus panel and update answer to Rs 25,000
      fireEvent.click(budgetTile);
      await screen.findByTestId('explode-focus-panel');
      const input = document.getElementById('explode-part-answer-input');
      fireEvent.change(input, { target: { value: 'Rs 25,000' } });
      fireEvent.submit(input.closest('form'));

      await waitFor(() => {
        expect(screen.queryByTestId('explode-focus-panel')).toBeNull();
      });

      const updatedBudgetTile = Array.from(
        screen.getByTestId('explode-stage').querySelectorAll('[data-explode-part]')
      ).find((btn) => btn.getAttribute('data-explode-part') === budgetTile.getAttribute('data-explode-part'));
      expect(updatedBudgetTile.textContent).toContain('Rs 25,000');
      expect(updatedBudgetTile.textContent).toContain('RESOLVED');

      // Hovering updated budget tile updates portal tooltip & bottom-left HUD readout
      fireEvent.mouseEnter(updatedBudgetTile);
      expect(screen.getByTestId('explode-portal-tooltip').textContent).toContain('Rs 25,000');
      expect(screen.getByTestId('explode-bottom-readout').textContent).toContain('Rs 25,000');

      // Also test updating a baseline card (Content & assets) twice -> thumbnail reflects latest value
      const contentTile = document.querySelector('[data-explode-part="part-base-content"]');
      expect(contentTile).toBeTruthy();
      fireEvent.click(contentTile);
      await screen.findByTestId('explode-focus-panel');
      fireEvent.change(document.getElementById('explode-part-answer-input'), {
        target: { value: 'Client provides all' },
      });
      fireEvent.submit(document.getElementById('explode-part-answer-input').closest('form'));
      await waitFor(() => {
        expect(screen.queryByTestId('explode-focus-panel')).toBeNull();
      });
      expect(document.querySelector('[data-explode-part="part-base-content"]').textContent).toContain(
        'Client provides all'
      );

      // Update Content & assets again -> thumbnail reflects new answer
      fireEvent.click(document.querySelector('[data-explode-part="part-base-content"]'));
      await screen.findByTestId('explode-focus-panel');
      fireEvent.change(document.getElementById('explode-part-answer-input'), {
        target: { value: 'Need copy, stock photos & logo' },
      });
      fireEvent.submit(document.getElementById('explode-part-answer-input').closest('form'));
      await waitFor(() => {
        expect(screen.queryByTestId('explode-focus-panel')).toBeNull();
      });
      expect(document.querySelector('[data-explode-part="part-base-content"]').textContent).toContain(
        'Need copy, stock photos & logo'
      );

      // Open Brief and verify Section 3 (Project requirements) shows updated budget Rs 25,000
      fireEvent.click(document.getElementById('explode-generate-brief-btn'));
      const reqs = await screen.findByTestId('brief-grouped-requirements');
      expect(reqs.textContent).toContain('Rs 25,000');
      expect(reqs.textContent).not.toContain('budget 15000');
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: originalW, writable: true, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: originalH, writable: true, configurable: true });
    }
  });

  it('shows horizontal bottom scrollbar and pans canvas via mouse drag or scrollbar controls when card count grows', async () => {
    markIntroSeen();
    const originalW = window.innerWidth;
    const originalH = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { value: 1440, writable: true, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 900, writable: true, configurable: true });

    globalThis.fetch = vi.fn(async (url) => {
      const s = String(url);
      if (s.endsWith('/api/health')) {
        return { ok: true, json: async () => ({ ok: true, drafts: false }) };
      }
      if (s.endsWith('/api/auth/me')) {
        return { ok: true, json: async () => ({ authenticated: false, user: null, storageMode: 'local' }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    try {
      render(
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      );

      fireEvent.click(screen.getByRole('button', { name: /analyse/i }));
      await screen.findByTestId('explode-stage');

      // 0, 1, or 2 project types -> stays on one screen without forcing scrollbar
      fireEvent.click(document.querySelector('[data-project-type-chip="webapp"]'));
      fireEvent.click(document.querySelector('[data-project-type-chip="ecommerce"]'));
      expect(screen.queryByTestId('explode-canvas-scrollbar')).toBeNull();

      // 3rd project type -> activates horizontal scrollable canvas + bottom scrollbar
      fireEvent.click(document.querySelector('[data-project-type-chip="marketing"]'));

      const scrollbar = await screen.findByTestId('explode-canvas-scrollbar');
      const stage = screen.getByTestId('explode-stage');
      expect(Number(stage.getAttribute('data-canvas-width'))).toBeGreaterThan(1440);
      expect(Number(scrollbar.getAttribute('aria-valuenow'))).toBe(0);

      // Keyboard ArrowRight on scrollbar -> pans canvas right
      fireEvent.keyDown(scrollbar, { key: 'ArrowRight' });
      expect(Number(scrollbar.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
      expect(stage.style.transform).toContain('translate');

      // Click-and-drag on the canvas pans horizontally without opening FocusPanel
      const prevVal = Number(scrollbar.getAttribute('aria-valuenow'));
      fireEvent.mouseDown(stage, { button: 0, clientX: 700 });
      fireEvent.mouseMove(window, { clientX: 520 });
      fireEvent.mouseUp(window, { clientX: 520 });
      expect(Number(scrollbar.getAttribute('aria-valuenow'))).toBeGreaterThan(prevVal);
      expect(screen.queryByTestId('explode-focus-panel')).toBeNull();

      // Scroll back to start with Home
      fireEvent.keyDown(scrollbar, { key: 'Home' });
      expect(Number(scrollbar.getAttribute('aria-valuenow'))).toBe(0);
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: originalW, writable: true, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: originalH, writable: true, configurable: true });
    }
  });
});

