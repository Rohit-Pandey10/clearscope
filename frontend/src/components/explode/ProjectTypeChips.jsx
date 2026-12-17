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
        className={`flex flex-wrap items-center gap-x-2.5 gap-y-1.5 ${
          compact ? 'justify-end' : 'justify-between'
        }`}
      >
        <span
          data-testid="project-type-detected-note"
          className={compact ? 'text-[13px] text-[#C9C4BA]' : 'text-[14px] sm:text-[15px] text-[#C9C4BA]'}
        >
          {hasDetected ? (
            <>
              Detected:{' '}
              <span className="font-medium text-[#F5F2EB]">{detectedLabel}</span>
              {isOverridden && (
                <span className="text-[#969188]"> · Custom</span>
              )}
            </>
          ) : hasSelected ? (
            <>
              Selected: <span className="font-medium text-[#F5F2EB]">{selectedLabel}</span>
            </>
          ) : (
            <span>What kind of project is this?</span>
          )}
        </span>

        {hasDetected && isOverridden && onResetToDetected && (
          <button
            type="button"
            disabled={disabled}
            onClick={onResetToDetected}
            className="font-sans text-[13px] font-medium text-[#C9C4BA] hover:text-[#FF4D2A] underline underline-offset-4 disabled:opacity-45 transition-colors"
          >
            Auto
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label="Project type checklist selector"
        className={`flex flex-wrap items-center gap-2 ${compact ? 'justify-end' : ''}`}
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
              className={`rounded border font-sans font-medium transition-colors disabled:opacity-45 ${
                compact
                  ? 'px-3 py-1.5 min-h-[34px] text-[13px]'
                  : 'px-4 py-2 min-h-[38px] text-[14px]'
              } ${
                active
                  ? 'border-[#FF4D2A] bg-[#FF4D2A]/15 text-[#F5F2EB]'
                  : 'border-[#F5F2EB]/[0.13] bg-[#1C1C21]/75 text-[#C9C4BA] hover:border-[#F5F2EB]/[0.26] hover:text-[#F5F2EB]'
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

