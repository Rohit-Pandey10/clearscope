import { useEffect, useRef, useState } from 'react';
import { PROJECT_TYPES, PROJECT_TYPE_LABELS } from '../../lib/slots.js';

const MAX_CUSTOM_TYPE_LEN = 48;

/**
 * Multi-select project-type chip row with automatic detection note and an optional
 * "+ Custom" chip so users can supply their own project type and have the LLM suggest
 * tailored decision tiles in the exploded view.
 */
export function ProjectTypeChips({
  detectedTypes = [],
  selectedTypes = [],
  detectionConfidence = 'none',
  isOverridden = false,
  customProjectType = '',
  isSuggestingCustom = false,
  onToggleType,
  onSetCustomProjectType,
  onResetToDetected,
  compact = false,
  disabled = false,
}) {
  const [addingCustom, setAddingCustom] = useState(false);
  const [customDraft, setCustomDraft] = useState(customProjectType || '');
  const [customError, setCustomError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (addingCustom) {
      setCustomDraft(customProjectType || '');
      setCustomError('');
      const t = setTimeout(() => inputRef.current?.focus(), 30);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [addingCustom, customProjectType]);

  const cleanCustom = String(customProjectType || '').trim();
  const hasDetected = detectedTypes.length > 0 && detectionConfidence !== 'none';
  const hasSelected = selectedTypes.length > 0 || Boolean(cleanCustom);
  const detectedLabel = detectedTypes.map((t) => PROJECT_TYPE_LABELS[t] || t).join(' + ');
  const selectedLabels = [
    ...selectedTypes.map((t) => PROJECT_TYPE_LABELS[t] || t),
    ...(cleanCustom ? [cleanCustom] : []),
  ];
  const selectedLabel = selectedLabels.join(' + ');
  const showAutoReset = (hasDetected && (isOverridden || Boolean(cleanCustom))) && Boolean(onResetToDetected);

  const handleSubmitCustom = (e) => {
    e.preventDefault();
    const cleaned = customDraft
      .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_CUSTOM_TYPE_LEN);
    const alnumCount = (cleaned.match(/[\p{L}\p{N}]/gu) || []).length;
    if (alnumCount < 2) {
      setCustomError('Enter at least 2 letters or numbers (e.g. Chrome Extension).');
      return;
    }
    setCustomError('');
    setAddingCustom(false);
    onSetCustomProjectType?.(cleaned);
  };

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
              {(isOverridden || cleanCustom) && (
                <span className="text-[#969188]">
                  {' '}· Custom{cleanCustom ? `: ${cleanCustom}` : ''}
                </span>
              )}
            </>
          ) : hasSelected ? (
            <>
              Selected: <span className="font-medium text-[#F5F2EB]">{selectedLabel}</span>
            </>
          ) : (
            <span>What kind of project is this?</span>
          )}
          {isSuggestingCustom && (
            <span className="ml-2 text-[12px] text-[#FF4D2A]">Suggesting tiles…</span>
          )}
        </span>

        {showAutoReset && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setAddingCustom(false);
              onResetToDetected();
            }}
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

        {onSetCustomProjectType && cleanCustom && !addingCustom && (
          <span
            data-testid="custom-project-type-active"
            className={`inline-flex items-center gap-1.5 rounded border border-[#FF4D2A] bg-[#FF4D2A]/15 text-[#F5F2EB] font-sans font-medium ${
              compact
                ? 'pl-3 pr-2 py-1.5 min-h-[34px] text-[13px]'
                : 'pl-4 pr-2.5 py-2 min-h-[38px] text-[14px]'
            }`}
          >
            <button
              type="button"
              disabled={disabled}
              onClick={() => setAddingCustom(true)}
              title="Edit custom project type"
              className="hover:underline underline-offset-2 focus:outline-none"
            >
              {cleanCustom}
            </button>
            <button
              type="button"
              disabled={disabled}
              data-testid="custom-project-type-clear"
              aria-label={`Remove custom project type ${cleanCustom}`}
              onClick={() => onSetCustomProjectType('')}
              className="inline-flex items-center justify-center w-5 h-5 rounded text-[#C9C4BA] hover:text-[#F5F2EB] hover:bg-[#FF4D2A]/25 transition-colors"
            >
              ×
            </button>
          </span>
        )}

        {onSetCustomProjectType && !cleanCustom && !addingCustom && (
          <button
            type="button"
            disabled={disabled}
            data-testid="custom-project-type-btn"
            onClick={() => setAddingCustom(true)}
            className={`rounded border border-dashed border-[#F5F2EB]/[0.24] bg-[#141417]/80 text-[#C9C4BA] hover:border-[#FF4D2A] hover:text-[#F5F2EB] font-sans font-medium transition-colors disabled:opacity-45 ${
              compact
                ? 'px-3 py-1.5 min-h-[34px] text-[13px]'
                : 'px-4 py-2 min-h-[38px] text-[14px]'
            }`}
          >
            + Custom
          </button>
        )}
      </div>

      {onSetCustomProjectType && addingCustom && (
        <form
          onSubmit={handleSubmitCustom}
          data-testid="custom-project-type-form"
          className={`flex flex-col gap-1.5 pt-1 w-full ${compact ? 'items-end' : 'items-start'}`}
        >
          <div className="flex items-center gap-1.5 w-full max-w-[380px]">
            <input
              ref={inputRef}
              type="text"
              value={customDraft}
              maxLength={MAX_CUSTOM_TYPE_LEN}
              onChange={(e) => {
                setCustomDraft(e.target.value);
                if (customError) setCustomError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  setAddingCustom(false);
                }
              }}
              placeholder="e.g. Chrome Extension, Discord Bot, API..."
              aria-label="Custom project type"
              data-testid="custom-project-type-input"
              className="flex-1 min-w-0 h-9 rounded bg-[#0C0C0E] border border-[#F5F2EB]/[0.20] focus:border-[#FF4D2A] px-3 text-[13px] text-[#F5F2EB] placeholder:text-[#969188] focus:outline-none"
            />
            <button
              type="submit"
              disabled={disabled || !customDraft.trim()}
              data-testid="custom-project-type-submit"
              className="h-9 px-3 rounded bg-[#FF4D2A] text-[#0C0C0E] font-sans text-[13px] font-semibold hover:bg-[#FF6647] disabled:bg-[#232328] disabled:text-[#8A857C] transition-colors shrink-0"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setAddingCustom(false)}
              className="h-9 px-2.5 rounded border border-[#F5F2EB]/[0.13] text-[13px] text-[#C9C4BA] hover:text-[#F5F2EB] transition-colors shrink-0"
            >
              Cancel
            </button>
          </div>
          {customError && (
            <span role="alert" className="text-[12px] text-[#FF4D2A]">
              {customError}
            </span>
          )}
        </form>
      )}
    </div>
  );
}
