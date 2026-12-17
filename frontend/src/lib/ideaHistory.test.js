import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIdeaThread,
  deriveIdeaTitle,
  filterIdeaHistory,
  formatRelativeTime,
  processChatReply,
  syncExplodeAnswerToIdea,
} from './ideaHistory.js';
import { buildExplodedModel } from '../components/explode/explodeParts.js';

test('deriveIdeaTitle produces concise single-sentence titles', () => {
  assert.equal(deriveIdeaTitle('Build a modern trading website quickly.'), 'Build a modern trading website quickly');
  assert.equal(deriveIdeaTitle('   '), 'Untitled idea');
  assert.ok(deriveIdeaTitle('A'.repeat(90)).endsWith('...'));
});

test('buildIdeaThread creates user idea, analysis summary, and initial clarifying question', () => {
  const idea = buildIdeaThread({
    promptText: 'Build a modern trading website quickly.',
    now: '2026-12-13T10:00:00.000Z',
  });

  assert.ok(idea);
  assert.equal(idea.promptText, 'Build a modern trading website quickly.');
  assert.equal(idea.messages[0].role, 'user');
  assert.equal(idea.messages[0].kind, 'idea');
  assert.equal(idea.messages[1].role, 'assistant');
  assert.equal(idea.messages[1].kind, 'analysis');
  assert.equal(idea.messages[2].role, 'assistant');
  assert.equal(idea.messages[2].kind, 'question');
  assert.ok(Array.isArray(idea.messages[2].meta.chips));
  assert.ok(idea.messages[2].meta.chips.length >= 2);
});

test('processChatReply verifies concrete answers, increases clarity, and advances to next question', () => {
  const idea = buildIdeaThread({
    promptText: 'Build a modern trading website quickly.',
    now: '2026-12-13T10:00:00.000Z',
  });
  const initialScore = idea.clarityScore;
  const firstQuestion = idea.messages.find((m) => m.kind === 'question');
  const firstChip = firstQuestion.meta.chips[0];

  const updated = processChatReply({
    idea,
    replyText: firstChip,
    targetPartId: firstQuestion.meta.partId,
    now: '2026-12-13T10:01:00.000Z',
  });

  assert.ok(updated);
  assert.ok(updated.clarityScore >= initialScore);
  assert.ok(updated.messages.some((m) => m.role === 'user' && m.text === firstChip));
  assert.ok(updated.messages.some((m) => m.role === 'assistant' && m.kind === 'status'));
});

test('processChatReply rejects vague non-answers without falsely raising clarity', () => {
  const idea = buildIdeaThread({
    promptText: 'Build a modern trading website quickly.',
    now: '2026-12-13T10:00:00.000Z',
  });
  const initialScore = idea.clarityScore;
  const firstQuestion = idea.messages.find((m) => m.kind === 'question');

  const updated = processChatReply({
    idea,
    replyText: 'idk maybe later',
    targetPartId: firstQuestion.meta.partId,
    now: '2026-12-13T10:01:00.000Z',
  });

  assert.equal(updated.clarityScore, initialScore);
  const lastMsg = updated.messages[updated.messages.length - 1];
  assert.equal(lastMsg.role, 'assistant');
  assert.equal(lastMsg.kind, 'question');
  assert.match(lastMsg.text, /concrete detail/i);
});

test('processChatReply generates a Project Brief when asked in chat', () => {
  const idea = buildIdeaThread({
    promptText: 'Need an online store that converts fast.',
    now: '2026-12-13T10:00:00.000Z',
  });

  const updated = processChatReply({
    idea,
    replyText: 'show brief',
    now: '2026-12-13T10:02:00.000Z',
  });

  const lastMsg = updated.messages[updated.messages.length - 1];
  assert.equal(lastMsg.kind, 'brief');
  assert.ok(lastMsg.meta.markdown.includes('Need an online store that converts fast.'));
});

test('syncExplodeAnswerToIdea appends Q&A turn from Explode HUD into chat transcript', () => {
  const idea = buildIdeaThread({
    promptText: 'Build a modern trading website quickly.',
    now: '2026-12-13T10:00:00.000Z',
  });
  const model = buildExplodedModel({ rawText: idea.promptText });
  const timelineBase = model.baselineParts.find((b) => b.answerKey === 'timeline');

  const synced = syncExplodeAnswerToIdea(idea, {
    part: timelineBase,
    answerText: 'Oct 15, 2026',
    wordAnswers: {},
    baselineAnswers: { timeline: 'Oct 15, 2026' },
    now: '2026-12-13T10:03:00.000Z',
  });

  assert.ok(synced.clarityScore > idea.clarityScore);
  assert.ok(synced.messages.some((m) => m.role === 'user' && m.text === 'Oct 15, 2026'));
});

test('filterIdeaHistory searches title/prompt/messages and filters by readiness', () => {
  const items = [
    { id: '1', title: 'Trading website', promptText: 'Build a trading site', clarityScore: 40, messages: [] },
    { id: '2', title: 'Cafe landing', promptText: 'Simple cafe menu', clarityScore: 90, messages: [{ text: 'Rs 15000 budget' }] },
  ];

  assert.equal(filterIdeaHistory(items, { filter: 'ready' }).length, 1);
  assert.equal(filterIdeaHistory(items, { filter: 'in_progress' }).length, 1);
  assert.equal(filterIdeaHistory(items, { query: '15000' })[0].id, '2');
});

test('formatRelativeTime formats seconds, minutes, hours, and days cleanly', () => {
  const now = Date.parse('2026-12-13T12:00:00.000Z');
  assert.equal(formatRelativeTime('2026-12-13T11:59:40.000Z', now), 'Just now');
  assert.equal(formatRelativeTime('2026-12-13T11:45:00.000Z', now), '15m ago');
  assert.equal(formatRelativeTime('2026-12-13T09:00:00.000Z', now), '3h ago');
  assert.equal(formatRelativeTime('2026-12-12T12:00:00.000Z', now), 'Yesterday');
});
