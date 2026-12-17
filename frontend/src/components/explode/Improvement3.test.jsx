// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildExplodedModel } from './explodeParts.js';
import { ExplodeBriefCard } from './ExplodeBriefCard.jsx';
import { PrintableBrief } from './PrintableBrief.jsx';
import { FollowUpComposerModal } from './FollowUpComposerModal.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Improvement 3 — Client-Ready Export Suite', () => {
  it('renders PrintableBrief with readiness gate, confirmed quotes, To be confirmed gaps, verbatim appendix, and sign-off footer', () => {
    const model = buildExplodedModel({
      rawText: 'Build a modern website quickly for $3,000.',
      selectedTypes: ['marketing'],
      baselineAnswers: {
        timeline: 'Oct 15, 2027',
      },
      citations: {
        'baseline:timeline': {
          replyId: 'reply_1',
          turn: 1,
          sourceLabel: 'Client reply #1',
          quote: 'Oct 15, 2027',
          start: 10,
          end: 22,
        },
      },
      replies: [
        {
          id: 'reply_1',
          turn: 1,
          sourceLabel: 'Client reply #1',
          text: 'Launch by Oct 15, 2027.',
          delta: 14,
        },
      ],
      clarityDiff: { beforeClarity: 25, afterClarity: 39, delta: 14, replyCount: 1 },
    });

    render(<PrintableBrief model={model} generatedAt="Dec 17, 2026" />);

    const root = screen.getByTestId('printable-brief-root');
    expect(root.textContent).toContain('ClearScope · Project Brief');
    expect(screen.getByTestId('printable-readiness-gate').textContent).toContain(
      'Needs clarification — open questions remain'
    );
    expect(screen.getByTestId('printable-open-blockers').textContent).toContain('[MISSING]');
    expect(root.textContent).toContain('To be confirmed');
    expect(root.textContent).toContain('Client reply #1');
    expect(root.textContent).toContain('Client Messages');
    expect(root.textContent).toContain('Build a modern website quickly for $3,000.');
    expect(root.textContent).toContain('Launch by Oct 15, 2027.');
    expect(root.textContent).toContain('CLIENT SIGN-OFF');

    // Also verify Ready to quote when all gaps are confirmed
    cleanup();
    const readyModel = buildExplodedModel({
      rawText: 'Build a website with Home, About, Contact pages by Oct 15 for $2,000.',
      selectedTypes: [],
      baselineAnswers: {
        scope: 'Home, About, Contact pages',
        timeline: 'Oct 15, 2027',
        content: 'Client provides copy, images, and logo',
        acceptance: '2 revision rounds with founder sign-off',
        budget: '$2,000',
      },
    });
    render(<PrintableBrief model={readyModel} generatedAt="Dec 17, 2026" />);
    expect(screen.getByTestId('printable-readiness-gate').textContent).toContain(
      'Ready to quote — scope confirmed'
    );
  });

  it('switches WhatsApp / Slack / Email presets in FollowUpComposerModal, edits text, and copies cleanly', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    const model = buildExplodedModel({
      rawText: 'Build a modern website quickly.',
      selectedTypes: ['marketing'],
    });
    const onCopied = vi.fn();

    render(
      <FollowUpComposerModal
        open
        model={model}
        onCopied={onCopied}
        onClose={() => {}}
      />
    );

    const textarea = screen.getByTestId('followup-composer-textarea');
    expect(textarea.value).toContain('Before I put together an accurate quote');

    fireEvent.click(screen.getByTestId('followup-preset-slack'));
    expect(textarea.value).toContain('Quick follow-up');

    fireEvent.click(screen.getByTestId('followup-preset-email'));
    expect(screen.getByTestId('followup-email-subject').textContent).toContain('Subject:');
    expect(textarea.value).toContain('Hi,');
    // 9-question Marketing brief exceeds 1,800-char mailto URL limit -> shows Copy fallback notice
    expect(screen.queryByTestId('followup-mailto-link')).toBeNull();
    expect(screen.getByTestId('followup-mailto-warning').textContent).toContain('Copy follow-up');

    // Shorter edited email body (< 1,800 encoded chars) enables direct mailto: link
    fireEvent.change(textarea, { target: { value: 'Custom edited follow-up body' } });
    expect(screen.getByTestId('followup-mailto-link').getAttribute('href')).toMatch(/^mailto:\?subject=/);
    fireEvent.click(screen.getByTestId('followup-copy-btn'));

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('Subject:');
    expect(writeText.mock.calls[0][0]).toContain('Custom edited follow-up body');
  });

  it('wires Export PDF and Draft follow-up actions in ExplodeBriefCard', () => {
    const model = buildExplodedModel({
      rawText: 'Build a modern website quickly.',
      selectedTypes: ['marketing'],
    });
    const onExportPdf = vi.fn();
    const onOpenFollowUp = vi.fn();

    render(
      <ExplodeBriefCard
        model={model}
        feedbackMsg=""
        onCopyBrief={() => {}}
        onDownloadMd={() => {}}
        onExportPdf={onExportPdf}
        onOpenFollowUp={onOpenFollowUp}
        onBackToExploded={() => {}}
        onStartOver={() => {}}
      />
    );

    fireEvent.click(screen.getByTestId('brief-draft-followup-btn'));
    expect(onOpenFollowUp).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('brief-export-pdf-btn'));
    expect(onExportPdf).toHaveBeenCalledTimes(1);

    expect(screen.getByTestId('brief-readiness-gate').textContent).toContain('Needs clarification');
  });
});
