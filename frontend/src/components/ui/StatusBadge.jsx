import { cn } from '../../lib/utils.js';

const TONES = {
  neutral: 'bg-[#242A35]/60 text-[#94A3B8] border-[#242A35]',
  orange: 'bg-[#FF5500]/10 text-[#FF5500] border-[#FF5500]/30',
  amber: 'bg-[#D97706]/10 text-[#D97706] border-[#D97706]/30',
  green: 'bg-[#10B981]/10 text-[#10B981] border-[#10B981]/20',
};

export function StatusBadge({ tone = 'neutral', className, children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs font-medium border whitespace-nowrap',
        TONES[tone] ?? TONES.neutral,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
