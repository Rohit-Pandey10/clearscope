import { cn } from '../../lib/utils.js';

export function Progress({ value = 0, className, barClassName }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-[#1C1C1C]', className)}
    >
      <div
        className={cn('h-full rounded-full bg-[#FF6A1A] transition-[width] duration-200 ease-out', barClassName)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
