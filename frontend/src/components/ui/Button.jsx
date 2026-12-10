import { forwardRef } from 'react';
import { cn } from '../../lib/utils.js';

const VARIANTS = {
  primary: 'bg-[#6EC4B4] text-[#091917] hover:bg-[#5DB5A4] border border-transparent font-semibold',
  secondary: 'bg-[#181D24] text-[#F2F4F7] border border-[#2A313C] hover:border-[#3A4352] hover:bg-[#1E242D] font-medium',
  outline: 'bg-transparent text-[#9AA4B2] border border-[#222831] hover:border-[#303844] hover:text-[#F2F4F7] font-medium',
  ghost: 'bg-transparent text-[#9AA4B2] hover:text-[#F2F4F7] hover:bg-[#181D24] border border-transparent font-medium',
};

const SIZES = {
  xs: 'px-2.5 py-1 text-xs rounded-[6px]',
  sm: 'px-3.5 py-1.5 text-xs rounded-[8px]',
  md: 'px-4 py-2 text-sm rounded-[8px]',
  lg: 'px-5 py-2.5 text-sm rounded-[8px]',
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
