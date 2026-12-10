import { forwardRef } from 'react';
import { cn } from '../../lib/utils.js';

const VARIANTS = {
  primary: 'bg-[#FF5500] text-[#F8FAFC] hover:bg-[#E04B00] border border-transparent font-semibold',
  secondary: 'bg-[#14171E] text-[#F8FAFC] border border-[#242A35] hover:border-[#373E4D] hover:bg-[#1A1E28] font-medium',
  outline: 'bg-transparent text-[#F8FAFC] border border-[#242A35] hover:border-[#373E4D] hover:bg-[#14171E] font-medium',
  ghost: 'bg-transparent text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#14171E] border border-transparent font-medium',
  accentOutline: 'border border-[#FF5500]/30 hover:border-[#FF5500] bg-[#FF5500]/5 text-[#F8FAFC] font-medium',
};

const SIZES = {
  xs: 'px-2.5 py-1 text-xs rounded',
  sm: 'px-3 py-1.5 text-xs rounded-md',
  md: 'px-4 py-2 text-sm rounded-md',
  lg: 'px-6 py-3 text-sm rounded-md',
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
        'inline-flex items-center justify-center gap-2 transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap',
        VARIANTS[variant] ?? VARIANTS.secondary,
        SIZES[size] ?? SIZES.md,
        className
      )}
      {...props}
    />
  );
});
