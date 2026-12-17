const STATUS_LABEL = { covered: 'Confirmed', unclear: 'Unclear', missing: 'Missing' };

// Plain-text version of everything on screen, using the user's edits.
export function buildExportText({ source, result, briefValues, checklist, questions }) {
  if (!result) return '';
  const lines = ['PROJECT BRIEF (draft)', '', 'Original request:', ...source.split('\n').map((l) => `> ${l}`), ''];
  lines.push('Brief');
  for (const s of result.brief.sections) {
    const v = (briefValues[s.key] ?? s.value).trim() || 'To be confirmed';
    lines.push(`- ${s.label} [${STATUS_LABEL[s.status] ?? 'Missing'}]: ${v}`);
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
  (Array.isArray(checklist) ? checklist : [])
    .map((c) => {
      const raw = c?.text ?? c?.title;
      const text = raw === undefined || raw === null ? '' : String(raw).trim();
      return { ...c, text };
    })
    .filter((c) => c.text.length > 0 && c.text !== 'undefined' && c.text !== 'null')
    .forEach((c) => lines.push(`${c.done ? '[x]' : '[ ]'} ${c.text}`));
  lines.push('', 'Questions for the client');
  questions.forEach((q, i) => lines.push(`${i + 1}. ${q.text}`));
  return lines.join('\n') + '\n';
}

export function questionsText(questions) {
  return questions.map((q, i) => `${i + 1}. ${q.text}`).join('\n');
}

/**
 * Build a clean, neutral 1-click follow-up message (WhatsApp / Email / Slack)
 * containing ONLY unresolved, partial, or still-open items — never inventing scope.
 */
export function buildFollowUpMessage({ title = 'this project', questions = [] } = {}) {
  const open = questions.filter((q) => q.status !== 'resolved');
  if (!open.length) {
    return `All scope areas for ${title} are confirmed — ready to proceed.`;
  }

  const lines = [
    `Hi! Quick follow-up on ${title} before we start so we don't make any assumptions:`,
    '',
  ];

  open.forEach((q, idx) => {
    if (q.status === 'partial' && q.verification?.missingParts?.length) {
      const confirmed = q.verification.confirmedParts?.join(', ');
      const missing = q.verification.missingParts.join(' and ');
      lines.push(
        `${idx + 1}. ${q.title}: Thanks for confirming ${confirmed} — could you also confirm ${missing}?`
      );
    } else if (q.status === 'unresolved' && q.answer) {
      lines.push(
        `${idx + 1}. ${q.title}: ${q.prompt}`
      );
    } else {
      lines.push(`${idx + 1}. ${q.prompt}`);
    }
  });

  lines.push('', 'Once these are confirmed, we can lock the brief and get started.');
  return lines.join('\n');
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
