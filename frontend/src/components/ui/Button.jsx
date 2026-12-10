import { forwardRef } from 'react';
import { cn } from '../../lib/utils.js';

const VARIANTS = {
  primary: 'bg-[#F97316] text-[#F3F4F6] hover:bg-[#EA580C] border border-transparent font-medium',
  secondary: 'bg-[#161A20] text-[#F3F4F6] border border-[#323844] hover:border-[#6B7280] font-medium',
  outline: 'bg-transparent text-[#9CA3AF] border border-[#22262E] hover:border-[#323844] hover:text-[#F3F4F6] font-medium',
  ghost: 'bg-transparent text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#161A20] border border-transparent font-medium',
};

const SIZES = {
  xs: 'px-2.5 py-1 text-xs rounded-[2px]',
  sm: 'px-3 py-1.5 text-xs rounded-[4px]',
  md: 'px-4 py-2 text-sm rounded-[4px]',
  lg: 'px-5 py-2.5 text-sm rounded-[4px]',
};

export const Button = forwardRef(function Button(
  { className, variant = 'secondary', size = 'md', type = 'button', ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 whitespace-nowrap',
        VARIANTS[variant] ?? VARIANTS.secondary,
        SIZES[size] ?? SIZES.md,
        className
      )}
      {...props}
    />
  );
});
