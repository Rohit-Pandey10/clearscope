import { forwardRef } from 'react';
import { cn } from '../../lib/utils.js';

const VARIANTS = {
  primary: 'bg-[#FF6A1A] text-[#0A0A0A] hover:bg-[#FF8240] border border-transparent font-semibold',
  secondary: 'bg-[#1C1C1C] text-[#F3EFE8] border border-[#2B2B2B] hover:border-[#3D3D3D] hover:bg-[#222222] font-medium',
  outline: 'bg-transparent text-[#A39E96] border border-[#2B2B2B] hover:border-[#3D3D3D] hover:text-[#F3EFE8] font-medium',
  ghost: 'bg-transparent text-[#A39E96] hover:text-[#F3EFE8] hover:bg-[#1C1C1C] border border-transparent font-medium',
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
        'inline-flex items-center justify-center gap-2 transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 whitespace-nowrap',
        VARIANTS[variant] ?? VARIANTS.secondary,
        SIZES[size] ?? SIZES.md,
        className
      )}
      {...props}
    />
  );
});
