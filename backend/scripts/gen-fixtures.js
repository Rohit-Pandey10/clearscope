// Writes sample API responses so the frontend can be built without a running backend or API keys.
import { writeFileSync } from 'node:fs';
import { analyze } from '../src/analyze.js';
import { fallbackExtract } from '../src/extractors/fallback.js';

const extract = async (t) => ({ items: fallbackExtract(t), mode: 'fallback', provider: 'rules', model: null, warnings: ['No model API keys configured. Running in rule-based mode.'] });
const samples = {
  'modern-website': 'Build a modern website quickly.',
  'real-estate': 'Looking to create a professional landing page for real estate business (2 sub-brands) that contains my logo, links to social media and google reviews, some call-to-action button to contact me... quick turnaround.',
  'hinglish': 'Bhai mujhe ek simple sa website chahiye cafe ke liye, menu aur contact form ke saath. Budget Rs 15000 hai, jaldi chahiye.',
};
for (const [name, text] of Object.entries(samples)) {
  const r = await analyze(text, { extract });
  r.meta.ms = 0;
  writeFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), JSON.stringify(r, null, 2));
  console.log(`\n== ${name}`);
  for (const i of r.items) console.log(`  [${i.status}] ${i.quote}  (${i.baseline})`);
  console.log('  baseline:', r.baseline.map((b) => `${b.key}=${b.status}`).join(' '));
  r.questions.forEach((q) => console.log(`  Q${q.priority}: ${q.text}`));
}
