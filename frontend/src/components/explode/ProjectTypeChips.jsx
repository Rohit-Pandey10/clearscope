import { PROJECT_TYPES, PROJECT_TYPE_LABELS } from '../../lib/slots.js';

/**
 * Multi-select project-type chip row with automatic detection note.
 * When confidence is "none" (no type scored), renders NO chip selected and prompts
 * "What kind of project is this?" instead of silently falling back to universal only.
 */
export function ProjectTypeChips({
  detectedTypes = [],
  selectedTypes = [],
  detectionConfidence = 'none',
  isOverridden = false,
  onToggleType,
  onResetToDetected,
  compact = false,
  disabled = false,
}) {
  const hasDetected = detectedTypes.length > 0 && detectionConfidence !== 'none';
  const hasSelected = selectedTypes.length > 0;
  const detectedLabel = detectedTypes.map((t) => PROJECT_TYPE_LABELS[t] || t).join(' + ');
  const selectedLabel = selectedTypes.map((t) => PROJECT_TYPE_LABELS[t] || t).join(' + ');

  return (
    <div
      data-testid="project-type-chips"
      className={compact ? 'flex flex-col items-end gap-1.5' : 'space-y-2'}
    >
      <div
        className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${
          compact ? 'justify-end' : 'justify-between'
        }`}
      >
        <span
          data-testid="project-type-detected-note"
          className="font-mono-stitch text-[10px] tracking-[0.08em] text-on-surface-variant"
        >
          {hasDetected ? (
            <>
              Detected:{' '}
              <span className="text-primary">{detectedLabel}</span>{' '}
              <span className="text-on-surface-variant/80">(AI-assisted)</span>
              {isOverridden && (
                <span className="text-on-surface-variant/80"> · Custom</span>
              )}
            </>
          ) : hasSelected ? (
            <>
              Selected: <span className="text-primary">{selectedLabel}</span>
            </>
          ) : (
            <span className="text-primary">What kind of project is this?</span>
          )}
        </span>

        {hasDetected && isOverridden && onResetToDetected && (
          <button
            type="button"
            disabled={disabled}
            onClick={onResetToDetected}
            className="font-mono-stitch text-[10px] tracking-wider text-on-surface-variant hover:text-primary underline underline-offset-2 disabled:opacity-45 transition-colors"
          >
            Auto
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label="Project type checklist selector"
        className={`flex flex-wrap items-center gap-1.5 ${compact ? 'justify-end' : ''}`}
      >
        {PROJECT_TYPES.map((pt) => {
          const active = selectedTypes.includes(pt.id);
          return (
            <button
              key={pt.id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              data-project-type-chip={pt.id}
              onClick={() => onToggleType(pt.id)}
              className={`rounded border font-mono-stitch transition-colors disabled:opacity-45 ${
                compact ? 'px-2 py-1 text-[10px] tracking-wider' : 'px-2.5 py-1 text-[11px] tracking-wide'
              } ${
                active
                  ? 'border-primary bg-primary/15 text-primary shadow-[0_0_12px_-4px_rgba(240,112,48,0.55)]'
                  : 'border-white/15 bg-white/[0.03] text-on-surface-variant hover:border-primary/60 hover:text-on-surface'
              }`}
            >
              {pt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

