const STATUS_LABEL = { covered: 'Confirmed', unclear: 'Unclear', missing: 'Missing' };

// Plain-text version of everything on screen, using the user's edits.
export function buildExportText({ source, result, briefValues, checklist, questions }) {
  const lines = ['PROJECT BRIEF (draft)', '', 'Original request:', ...source.split('\n').map((l) => `> ${l}`), ''];
  lines.push('Brief');
  for (const s of result.brief.sections) {
    const v = (briefValues[s.key] ?? s.value).trim() || 'To be confirmed';
    lines.push(`- ${s.label} [${STATUS_LABEL[s.status]}]: ${v}`);
  }
  if (result.brief.otherConfirmed.length) {
    lines.push('', 'Other confirmed details');
    result.brief.otherConfirmed.forEach((o) => lines.push(`- ${o.text}`));
  }
  const unclear = result.items.filter((i) => i.status === 'unclear');
  if (unclear.length) {
    lines.push('', 'Unclear wording');
    unclear.forEach((i) => lines.push(`- "${i.quote}": ${i.reason ?? 'needs a concrete value'}`));
  }
  lines.push('', 'Deliverables checklist');
  checklist.forEach((c) => lines.push(`${c.done ? '[x]' : '[ ]'} ${c.text}`));
  lines.push('', 'Questions for the client');
  questions.forEach((q, i) => lines.push(`${i + 1}. ${q.text}`));
  return lines.join('\n') + '\n';
}

export function questionsText(questions) {
  return questions.map((q, i) => `${i + 1}. ${q.text}`).join('\n');
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand?.('copy') ?? false;
    ta.remove(); return ok;
  }
}
