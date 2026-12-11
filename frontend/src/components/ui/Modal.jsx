import { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils.js';

export function Modal({ open, onClose, title, subtitle, maxWidth = 'max-w-xl', children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          'w-full rounded-[14px] border border-[#2B2B2B] bg-[#131313] text-[#F3EFE8] shadow-2xl overflow-hidden',
          maxWidth
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="flex items-center justify-between gap-4 border-b border-[#2B2B2B] px-5 py-4">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-[#F3EFE8]">{title}</h2>
              {subtitle && <p className="text-xs text-[#A39E96] mt-0.5">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="shrink-0 rounded-[8px] p-1.5 text-[#A39E96] hover:bg-[#1C1C1C] hover:text-[#F3EFE8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
