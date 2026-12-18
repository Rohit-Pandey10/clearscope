import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSegments } from './segments.js';
import { buildExportText } from './export.js';
import { analyzeLandingLocally } from './landingAnalyzer.js';
import { isNonAnswer, verifyAnswer } from './answerCheck.js';
import { buildMarkdownSpec, computeReadiness, mapAnalysisToWorkspace } from '../data/defaultScope.js';
import { buildExplodedModel, getPartDisplay } from '../components/explode/explodeParts.js';
import { computeExplodedCanvasLayout, computeExplodedLayout, getHudExclusionZones } from '../components/explode/explodeLayout.js';

test('segments reassemble to the original text and mark exact spans', () => {
  const source = 'Build a modern website quickly.';
  const items = [{ id: 'i1', start: 8, end: 14 }, { id: 'i2', start: 15, end: 22 }, { id: 'i3', start: 23, end: 30 }];
  const segs = buildSegments(source, items);
  assert.equal(segs.map((s) => s.text).join(''), source);
  assert.deepEqual(segs.filter((s) => s.item).map((s) => s.text), ['modern', 'website', 'quickly']);
});
test('overlapping spans are skipped, not duplicated', () => {
  const source = 'quick turnaround please';
  const segs = buildSegments(source, [{ id: 'a', start: 0, end: 16 }, { id: 'b', start: 0, end: 5 }]);
  assert.equal(segs.map((s) => s.text).join(''), source);
  assert.equal(segs.filter((s) => s.item).length, 1);
});
test('export uses edited values and ranks questions', () => {
  const result = { brief: { sections: [{ key: 'scope', label: 'Scope', status: 'covered', value: 'website' }, { key: 'budget', label: 'Budget', status: 'missing', value: 'To be confirmed' }], otherConfirmed: [] }, items: [] };
  const txt = buildExportText({ source: 'Build a website', result, briefValues: { scope: 'a 5-page website' }, checklist: [{ text: 'Home page', done: true }], questions: [{ text: 'Budget?' }] });
  assert.match(txt, /Scope \[Confirmed\]: a 5-page website/);
  assert.match(txt, /Budget \[Missing\]: To be confirmed/);
  assert.match(txt, /\[x\] Home page/);
  assert.match(txt, /1\. Budget\?/);
});
test('landingAnalyzer handles all 4 required test messages + unknown fallback dynamically', () => {
  // 1. Modern trading website quickly
  const r1 = analyzeLandingLocally('Build a modern trading website quickly.');
  assert.deepEqual(
    r1.classifications.map((c) => [c.word.toLowerCase(), c.badge]),
    [
      ['modern', 'VAGUE · AESTHETIC'],
      ['website', 'CLEAR · DELIVERABLE'],
      ['quickly', 'VAGUE · TIMELINE'],
    ]
  );
  assert.equal(r1.questions.length, 2);
  assert.equal(r1.clarityPct, 20);

  // 2. Hinglish cafe brief (capped at 6 boxes, Rs 15000 clear budget, jaldi vague timeline)
  const r2 = analyzeLandingLocally(
    'Bhai mujhe ek simple sa website chahiye cafe ke liye, menu aur contact form ke saath. Budget Rs 15000 hai, jaldi chahiye.'
  );
  assert.equal(r2.classifications.length, 6);
  assert.ok(r2.classifications.some((c) => c.word.toLowerCase() === 'simple sa' && c.badge === 'VAGUE · AESTHETIC'));
  assert.ok(r2.classifications.some((c) => c.word === 'Rs 15000' && c.badge === 'CLEAR · BUDGET'));
  assert.ok(r2.classifications.some((c) => c.word.toLowerCase() === 'jaldi' && c.badge === 'VAGUE · TIMELINE'));
  assert.equal(r2.clarityPct, 40); // Scope + Budget Clear

  // 3. Online store with concrete date and budget -> 3/5 Clear = 60%, 0 vague questions
  const r3 = analyzeLandingLocally(
    'We need an online store with checkout and a contact form, live by 20 December. Budget is $500.'
  );
  assert.equal(r3.questions.length, 0);
  assert.equal(r3.clarityPct, 60);

  // 4. Single word "website" -> 1 box, 1/5 Clear = 20%
  const r4 = analyzeLandingLocally('website');
  assert.equal(r4.classifications.length, 1);
  assert.equal(r4.classifications[0].badge, 'CLEAR · DELIVERABLE');
  assert.equal(r4.clarityPct, 20);

  // 5. Fallback for unrecognized input -> single VAGUE · SCOPE box
  const r5 = analyzeLandingLocally('alpha beta gamma');
  assert.equal(r5.classifications.length, 1);
  assert.equal(r5.classifications[0].badge, 'VAGUE · SCOPE');
  assert.equal(r5.questions.length, 1);
});

test('idk-style answers do not count as answered in answerCheck, landingAnalyzer, or explodeParts', () => {
  for (const nonAnswer of ['idk', 'idk yet', 'i.d.k.', 'dunno', "i don't know yet", 'not sure honestly', 'pata nahi', 'tbd', 'up to you']) {
    assert.equal(isNonAnswer(nonAnswer), true, `Expected "${nonAnswer}" to be a non-answer`);
    assert.equal(verifyAnswer({ answerText: nonAnswer, baselineKey: 'timeline' }).status, 'unresolved');
    assert.equal(verifyAnswer({ answerText: nonAnswer, baselineKey: 'budget' }).status, 'unresolved');
  }

  const landingIdk = analyzeLandingLocally('Build a modern website quickly.', {
    'vague-1': 'idk yet',
    'baseline-budget': 'not sure',
  });
  assert.equal(landingIdk.baseline.find((b) => b.key === 'timeline').status, 'Vague');
  assert.equal(landingIdk.baseline.find((b) => b.key === 'budget').status, 'Missing');

  const explodedIdk = buildExplodedModel({
    rawText: 'Build a modern website quickly.',
    wordAnswers: { 'vague-1': 'idk man' },
    baselineAnswers: { budget: 'dunno' },
  });
  const timelineWord = explodedIdk.wordParts.find((w) => w.label.toLowerCase() === 'quickly');
  const budgetBase = explodedIdk.baselineParts.find((b) => b.answerKey === 'budget');
  assert.equal(timelineWord.answered, false);
  assert.equal(timelineWord.status, 'VAGUE');
  assert.equal(budgetBase.answered, false);
  assert.equal(budgetBase.status, 'MISSING');

  const explodedValid = buildExplodedModel({
    rawText: 'Build a modern website quickly.',
    wordAnswers: { 'vague-1': 'Oct 15, 2027' },
    baselineAnswers: { budget: '$2,500' },
  });
  assert.equal(explodedValid.wordParts.find((w) => w.label.toLowerCase() === 'quickly').answered, true);
  assert.equal(explodedValid.baselineParts.find((b) => b.answerKey === 'budget').status, 'CLEAR');
});

test('explodeParts does not repeat baseline cards already covered by extracted words (e.g. quickly vs Timeline)', () => {
  const model = buildExplodedModel({
    rawText: 'Build a modern trading website quickly.',
  });

  // "quickly" already represents Timeline and "website" already represents Scope
  assert.ok(model.parts.some((p) => p.kind === 'word' && p.label.toLowerCase() === 'quickly'));
  assert.ok(!model.parts.some((p) => p.kind === 'baseline' && p.baselineKey === 'timeline'));
  assert.ok(!model.parts.some((p) => p.kind === 'baseline' && p.baselineKey === 'scope'));

  // Uncovered missing baselines still appear once
  assert.ok(model.parts.some((p) => p.kind === 'baseline' && p.baselineKey === 'content'));
  assert.ok(model.parts.some((p) => p.kind === 'baseline' && p.baselineKey === 'acceptance'));
  assert.ok(model.parts.some((p) => p.kind === 'baseline' && p.baselineKey === 'budget'));

  // All 5 baselines remain tracked in baselineParts & brief, and answering "quickly" clears Timeline baseline
  assert.equal(model.baselineParts.length, 5);
  const quicklyPart = model.wordParts.find((w) => w.label.toLowerCase() === 'quickly');
  const answeredModel = buildExplodedModel({
    rawText: 'Build a modern trading website quickly.',
    wordAnswers: { [quicklyPart.answerKey]: 'Oct 15, 2027' },
  });
  assert.equal(
    answeredModel.baselineParts.find((b) => b.answerKey === 'timeline').status,
    'CLEAR'
  );
  assert.ok(answeredModel.clarityScore > model.clarityScore);
});

test('buildMarkdownSpec returns empty without analysisResult, puts original request at top, and uses checklist text field', () => {
  assert.equal(buildMarkdownSpec({ analysisResult: null, sourceText: 'stale', gaps: [], questions: [], checklist: [] }), '');
  assert.equal(computeReadiness([]), null);

  const mockResult = {
    source: 'Need a 5-page cafe website soon.',
    items: [],
    baseline: [
      { key: 'scope', label: 'Scope & deliverables', status: 'covered' },
      { key: 'timeline', label: 'Timeline & launch date', status: 'unclear' },
      { key: 'content', label: 'Content & assets', status: 'missing' },
      { key: 'acceptance', label: 'Definition of done', status: 'missing' },
      { key: 'budget', label: 'Budget & constraints', status: 'missing' },
    ],
    questions: [],
    checklist: [{ id: 'c1', text: 'Build online menu page', kind: 'confirmed', key: 'scope' }],
    brief: {
      sections: [
        { key: 'scope', label: 'Scope & deliverables', status: 'covered', value: '5-page cafe website' },
        { key: 'timeline', label: 'Timeline & launch date', status: 'unclear', value: 'soon' },
        { key: 'content', label: 'Content & assets', status: 'missing', value: 'To be confirmed' },
        { key: 'acceptance', label: 'Definition of done', status: 'missing', value: 'To be confirmed' },
        { key: 'budget', label: 'Budget & constraints', status: 'missing', value: 'To be confirmed' },
      ],
      otherConfirmed: [],
    },
  };

  const mapped = mapAnalysisToWorkspace(mockResult);
  assert.equal(mapped.checklistTasks[0].text, 'Build online menu page');
  const md = buildMarkdownSpec({
    sourceText: mockResult.source,
    analysisResult: mockResult,
    requestTitle: 'Cafe Website',
    briefValues: mapped.briefValues,
    questions: mapped.mappedQuestions,
    gaps: mapped.mappedGaps,
    checklist: mapped.checklistTasks,
  });

  const idxOrig = md.indexOf('## 1. Original Request');
  const idxStatus = md.indexOf('SCOPE STATUS:');
  assert.ok(idxOrig > 0 && idxOrig < idxStatus, 'Original Request must appear at the top of the Brief');
  assert.match(md, /> Need a 5-page cafe website soon\./);
  assert.match(md, /- \[x\] Build online menu page/);
  assert.doesNotMatch(md, /undefined/);
  assert.match(md, /Timeline & launch date:\*\* Unclear/);
  assert.match(md, /Budget & constraints:\*\* Missing/);
});

test('computeExplodedLayout keeps all tiles clear of HUD zones and each other at 1440x900, 1280x720, and 1060x860 (including dense multi-type layouts)', () => {
  const cases = [
    { selectedTypes: ['ecommerce'], customProjectType: '' },
    { selectedTypes: ['marketing'], customProjectType: '' },
    { selectedTypes: ['webapp'], customProjectType: '' },
    { selectedTypes: ['mobile'], customProjectType: '' },
    { selectedTypes: ['marketing', 'webapp'], customProjectType: '' },
    { selectedTypes: ['webapp', 'ecommerce'], customProjectType: 'Chrome Extension' },
    { selectedTypes: ['marketing', 'webapp', 'ecommerce', 'mobile'], customProjectType: 'Chrome Extension' },
  ];
  for (const { selectedTypes, customProjectType } of cases) {
    const model = buildExplodedModel({
      rawText:
        'Hey, I want a modern website like Amazon quickly for my clothing brand. People should be able to order and pay easily. Let me know the price and how soon you can finish it.',
      selectedTypes,
      customProjectType,
    });
    for (const [vw, vh] of [
      [1440, 900],
      [1280, 720],
      [1060, 860],
    ]) {
      const items = computeExplodedLayout(model.parts, vw, vh);
      const { obstacles } = getHudExclusionZones(vw, vh, model.parts.length);
      const tag = `${selectedTypes.join('+')}${customProjectType ? `+${customProjectType}` : ''} (${items.length} parts)`;

      // Every tile must stay completely outside every HUD exclusion zone
      for (const item of items) {
        const r = {
          l: item.x - item.w / 2,
          r: item.x + item.w / 2,
          t: item.y - item.h / 2,
          b: item.y + item.h / 2,
        };
        for (const obs of obstacles) {
          const ox = Math.max(0, Math.min(r.r, obs.right) - Math.max(r.l, obs.left));
          const oy = Math.max(0, Math.min(r.b, obs.bottom) - Math.max(r.t, obs.top));
          assert.equal(
            ox * oy,
            0,
            `Tile ${item.id} overlaps HUD obstacle at ${vw}x${vh} for ${tag} (${JSON.stringify(obs)})`
          );
        }
      }

      // No two tiles may overlap each other
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          const ox = Math.max(0, Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2));
          const oy = Math.max(0, Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2));
          assert.equal(ox * oy, 0, `Tiles ${a.id} and ${b.id} overlap at ${vw}x${vh} for ${tag}`);
        }
      }
    }
  }
});

test('getPartDisplay and buildExplodedModel propagate updated answers across word cards, baseline cards, and brief', () => {
  const initial = buildExplodedModel({
    rawText: 'Build a modern cafe website, budget 15000, launch quickly.',
  });
  const budgetWord = initial.wordParts.find((w) => w.baselineKey === 'budget');
  assert.ok(budgetWord, 'budget word part should be extracted');
  assert.equal(getPartDisplay(budgetWord).title, `“${budgetWord.label}”`);

  const updated = buildExplodedModel({
    rawText: 'Build a modern cafe website, budget 15000, launch quickly.',
    wordAnswers: { [budgetWord.answerKey]: 'Rs 25,000' },
    baselineAnswers: { content: 'Client provides all' },
  });

  const updatedBudgetWord = updated.wordParts.find((w) => w.id === budgetWord.id);
  const updatedBudgetBase = updated.baselineParts.find((b) => b.answerKey === 'budget');
  const updatedContentBase = updated.baselineParts.find((b) => b.answerKey === 'content');

  assert.equal(getPartDisplay(updatedBudgetWord).title, 'Rs 25,000');
  assert.equal(getPartDisplay(updatedBudgetWord).footerLabel, `From “${budgetWord.label}”`);
  assert.equal(updatedBudgetBase.effectiveAnswer, 'Rs 25,000');
  assert.equal(updated.brief.baselineStatuses.find((s) => s.slotId === 'budget').detail, 'Rs 25,000');
  assert.equal(
    updated.brief.clarifiedAnswers.filter((a) => a.answer === 'Rs 25,000').length,
    1,
    'clarifiedAnswers should not duplicate linked word/baseline answer'
  );
  assert.equal(getPartDisplay(updatedContentBase).title, 'Client provides all');
  assert.equal(getPartDisplay(updatedContentBase).footerLabel, 'Content & assets');

  // Bidirectional sync: answering a 1-to-1 baseline slot updates its linked word display too
  const syncedFromBaseline = buildExplodedModel({
    rawText: 'Build a modern cafe website, budget 15000, launch quickly.',
    baselineAnswers: { budget: '$3,500' },
  });
  const syncedBudgetWord = syncedFromBaseline.wordParts.find((w) => w.baselineKey === 'budget');
  assert.equal(getPartDisplay(syncedBudgetWord).title, '$3,500');
  assert.equal(syncedFromBaseline.brief.clarifiedAnswers.filter((a) => a.answer === '$3,500').length, 1);
});

test('computeExplodedCanvasLayout keeps 2 project types on one screen and expands horizontally from 3+ types onwards', () => {
  const twoTypesModel = buildExplodedModel({
    rawText: 'Build a modern trading website quickly.',
    selectedTypes: ['webapp', 'ecommerce'],
  });
  const twoTypesLayout = computeExplodedCanvasLayout(twoTypesModel.parts, 1440, 900);
  assert.equal(twoTypesLayout.isScrollable, false);
  assert.equal(twoTypesLayout.canvasWidth, 1440);

  const threeTypesModel = buildExplodedModel({
    rawText: 'Hey, I want a modern website like Amazon quickly for my clothing brand.',
    selectedTypes: ['marketing', 'webapp', 'ecommerce'],
  });
  const threeTypesLayout = computeExplodedCanvasLayout(threeTypesModel.parts, 1440, 900);
  assert.equal(threeTypesLayout.isScrollable, true);
  assert.ok(threeTypesLayout.canvasWidth > 1440, 'canvasWidth should exceed viewport width');
  for (const item of threeTypesLayout.items) {
    assert.ok(item.w >= 160 && item.h >= 76, `Card ${item.id} stayed full legible size (${item.w}x${item.h})`);
  }
});

