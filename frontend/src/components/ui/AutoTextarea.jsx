import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { cn } from '../../lib/utils.js';

/**
 * Auto-growing textarea that wraps long values cleanly without horizontal clipping.
 */
export const AutoTextarea = forwardRef(function AutoTextarea(
  { className, value, rows = 1, onChange, ...props },
  forwardedRef
) {
  const innerRef = useRef(null);
  const lastWidthRef = useRef(0);

  useImperativeHandle(forwardedRef, () => innerRef.current);

  const resize = () => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.scrollHeight > 0) {
      const cs = getComputedStyle(el);
      const borderY =
        (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
      el.style.height = `${el.scrollHeight + borderY}px`;
    }
  };

  useEffect(() => {
    resize();
  }, [value]);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return undefined;

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        const width = entries[0]?.contentRect?.width ?? 0;
        if (Math.abs(width - lastWidthRef.current) > 0.5) {
          lastWidthRef.current = width;
          resize();
        }
      });
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  return (
    <textarea
      ref={innerRef}
      rows={rows}
      value={value}
      onChange={(e) => {
        onChange?.(e);
        resize();
      }}
      className={cn('w-full resize-none overflow-hidden break-words', className)}
      {...props}
    />
  );
});
