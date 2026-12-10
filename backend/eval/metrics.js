import { makeVerifier } from '../src/lib/verifier.js';
import { BASELINE_KEYS } from '../src/lib/baseline.js';

// Scores one ClearScope result against hand-labeled gold ("which baseline decisions the message really states").
export function scoreCase(result, goldCovered) {
  const gold = new Set(goldCovered);
  const status = Object.fromEntries(result.baseline.map((b) => [b.key, b.status]));
  const covered = BASELINE_KEYS.filter((k) => status[k] === 'covered');
  const notGold = BASELINE_KEYS.filter((k) => !gold.has(k));
  const verify = makeVerifier(result.source);
  const linkedOk = (q) => (q.linkedTo.type === 'unclear'
    ? result.items.some((i) => i.id === q.linkedTo.itemId && i.status === 'unclear')
    : result.baseline.some((b) => b.key === q.linkedTo.key && b.status === 'missing'));
  return {
    fields: BASELINE_KEYS.length,
    falseConfirmed: covered.filter((k) => !gold.has(k)),                 // claimed covered, client never said it
    hardMiss: [...gold].filter((k) => status[k] === 'missing'),          // client said it, we say missing
    softMiss: [...gold].filter((k) => status[k] === 'unclear'),          // client said it, we say unclear
    gapsFlagged: notGold.filter((k) => status[k] !== 'covered').length,
    gapsTotal: notGold.length,
    unsupportedQuotes: result.items.filter((i) => !verify(i.quote).ok || result.source.slice(i.start, i.end) !== i.quote).length,
    confirmedItems: result.items.filter((i) => i.status === 'confirmed').length,
    questions: result.questions.length,
    orphanQuestions: result.questions.filter((q) => !linkedOk(q)).length,
  };
}

export function aggregate(rows) {
  const sum = (f) => rows.reduce((n, r) => n + f(r), 0);
  const gapsTotal = sum((r) => r.gapsTotal);
  return {
    messages: rows.length,
    fields: sum((r) => r.fields),
    falseConfirmedFields: sum((r) => r.falseConfirmed.length),
    messagesWithFalseConfirmed: rows.filter((r) => r.falseConfirmed.length).length,
    hardMisses: sum((r) => r.hardMiss.length),
    softMisses: sum((r) => r.softMiss.length),
    gapRecall: gapsTotal ? sum((r) => r.gapsFlagged) / gapsTotal : 1,
    unsupportedQuotes: sum((r) => r.unsupportedQuotes),
    confirmedItems: sum((r) => r.confirmedItems),
    questions: sum((r) => r.questions),
    orphanQuestions: sum((r) => r.orphanQuestions),
  };
}
