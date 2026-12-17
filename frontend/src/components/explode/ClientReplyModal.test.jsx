// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildExplodedModel } from './explodeParts.js';
import { ClientReplyModal } from './ClientReplyModal.jsx';
import { ReplyProvenanceModal } from './ReplyProvenanceModal.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ClientReplyModal & ReplyProvenanceModal', () => {
  it('scans a pasted client reply, shows before/after clarity diff, rejects vague copy deferral, and applies promotions', async () => {
    const model = buildExplodedModel({
      rawText: 'Need an online store that converts fast.',
      selectedTypes: ['ecommerce'],
    });
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(
      <ClientReplyModal
        open
        model={model}
        turn={1}
        backendOnline={false}
        onApply={onApply}
        onClose={onClose}
      />
    );

    const textarea = screen.getByLabelText(/^CLIENT REPLY$/i);
    fireEvent.change(textarea, {
      target: {
        value:
          'We will use Stripe, 150 products, flat-rate shipping, GST inclusive. Launch by Oct 15, budget ₹45,000. I will send logo and photos, copy soon.',
      },
    });

    fireEvent.click(screen.getByTestId('client-reply-scan-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('rescan-results')).toBeTruthy();
    });

    expect(screen.getByTestId('rescan-clarity-delta').textContent).toMatch(/^\+\d+%$/);
    expect(screen.getByText(/Confirmed from reply/i)).toBeTruthy();
    expect(screen.getByText(/Partially answered/i)).toBeTruthy();

    fireEvent.click(screen.getByTestId('client-reply-apply-btn'));
    expect(onApply).toHaveBeenCalledTimes(1);
    const applied = onApply.mock.calls[0][0];
    expect(applied.promotions.some((p) => p.targetKey === 'payment_gateway')).toBe(true);
    expect(applied.promotions.some((p) => p.targetKey === 'timeline')).toBe(true);
    expect(applied.partial.some((p) => p.targetKey === 'content')).toBe(true);
  });

  it('highlights the exact verbatim span safely inside ReplyProvenanceModal', () => {
    const replyText = 'We can launch by Oct 15 with <script>₹45k</script> budget.';
    const start = replyText.indexOf('Oct 15');
    const end = start + 'Oct 15'.length;

    render(
      <ReplyProvenanceModal
        citation={{
          replyId: 'reply_1',
          turn: 1,
          sourceLabel: 'Client reply #1',
          quote: 'Oct 15',
          start,
          end,
        }}
        replies={[{ id: 'reply_1', turn: 1, sourceLabel: 'Client reply #1', text: replyText }]}
        onClose={() => {}}
      />
    );

    expect(screen.getByTestId('provenance-highlighted-quote').textContent).toBe('Oct 15');
    expect(screen.getByTestId('provenance-reply-text').textContent).toBe(replyText);
  });

  it('preserves highlights when switching between Client reply #1 and Client reply #2 tabs', () => {
    const reply1 = 'Launch by Oct 15 with ₹45,000 budget.';
    const reply2 = 'I will provide copy, images, and logo. 2 revision rounds with Rahul signing off.';
    const cite1 = {
      replyId: 'reply_1',
      turn: 1,
      sourceLabel: 'Client reply #1',
      quote: 'Oct 15',
      start: reply1.indexOf('Oct 15'),
      end: reply1.indexOf('Oct 15') + 'Oct 15'.length,
    };
    const cite2 = {
      replyId: 'reply_2',
      turn: 2,
      sourceLabel: 'Client reply #2',
      quote: '2 revision rounds with Rahul signing off',
      start: reply2.indexOf('2 revision rounds with Rahul signing off'),
      end: reply2.indexOf('2 revision rounds with Rahul signing off') + '2 revision rounds with Rahul signing off'.length,
    };

    render(
      <ReplyProvenanceModal
        citation={cite2}
        replies={[
          { id: 'reply_1', turn: 1, sourceLabel: 'Client reply #1', text: reply1 },
          { id: 'reply_2', turn: 2, sourceLabel: 'Client reply #2', text: reply2 },
        ]}
        allCitations={[
          { label: 'Timeline', citation: cite1 },
          { label: 'Definition of done', citation: cite2 },
        ]}
        onClose={() => {}}
      />
    );

    expect(screen.getByTestId('provenance-highlighted-quote').textContent).toBe(
      '2 revision rounds with Rahul signing off'
    );

    // Switch to Client reply #1 -> highlights reply 1's verified quote
    fireEvent.click(screen.getByTestId('provenance-reply-tab-1'));
    expect(screen.getByTestId('provenance-highlighted-quote').textContent).toBe('Oct 15');

    // Switch back to Client reply #2 -> restores original highlight intact
    fireEvent.click(screen.getByTestId('provenance-reply-tab-2'));
    expect(screen.getByTestId('provenance-highlighted-quote').textContent).toBe(
      '2 revision rounds with Rahul signing off'
    );
  });

  it('allows editing a reply from ReplyProvenanceModal and blocks saving an empty reply', () => {
    const model = buildExplodedModel({
      rawText: 'Build a modern website quickly.',
      selectedTypes: ['marketing'],
    });
    const onEditReply = vi.fn();
    const replyObj = { id: 'reply_1', turn: 1, sourceLabel: 'Client reply #1', text: 'Launch by Oct 15.' };
    const cite1 = {
      replyId: 'reply_1',
      turn: 1,
      sourceLabel: 'Client reply #1',
      quote: 'Oct 15',
      start: 10,
      end: 16,
    };

    const { unmount } = render(
      <ReplyProvenanceModal
        citation={cite1}
        replies={[replyObj]}
        allCitations={[{ label: 'Timeline', citation: cite1 }]}
        onEditReply={onEditReply}
        onClose={() => {}}
      />
    );

    fireEvent.click(screen.getByTestId('provenance-edit-reply-btn'));
    expect(onEditReply).toHaveBeenCalledWith(replyObj);
    unmount();

    const onApply = vi.fn();
    render(
      <ClientReplyModal
        open
        model={model}
        turn={2}
        editingReply={replyObj}
        backendOnline={false}
        onApply={onApply}
        onClose={() => {}}
      />
    );

    const textarea = screen.getByLabelText(/^CLIENT REPLY$/i);
    expect(textarea.value).toBe('Launch by Oct 15.');

    // Clearing the textarea to empty must block scanning and show inline alert
    fireEvent.change(textarea, { target: { value: '   ' } });
    expect(screen.getByTestId('client-reply-scan-btn').disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toMatch(/cannot be empty/i);
  });

  it('blocks duplicate reply paste when the same reply text was already applied', () => {
    const model = buildExplodedModel({
      rawText: 'Build a modern website quickly.',
      selectedTypes: ['marketing'],
    });
    const existingReplies = [
      { id: 'reply_1', turn: 1, sourceLabel: 'Client reply #1', text: 'Launch by Oct 15.' },
    ];

    render(
      <ClientReplyModal
        open
        model={model}
        turn={2}
        existingReplies={existingReplies}
        backendOnline={false}
        onApply={vi.fn()}
        onClose={vi.fn()}
      />
    );

    const textarea = screen.getByLabelText(/^CLIENT REPLY$/i);
    fireEvent.change(textarea, { target: { value: '  Launch by Oct 15.  ' } });
    fireEvent.click(screen.getByTestId('client-reply-scan-btn'));
    expect(screen.getByRole('alert').textContent).toMatch(/already scanned/i);
    expect(screen.queryByTestId('rescan-results')).toBeNull();
  });
});
