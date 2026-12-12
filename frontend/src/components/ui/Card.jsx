import { cn } from '../../lib/utils.js';

export function Card({ className, ...props }) {
  return (
    <div
      className={cn(
        'workspace-glass rounded-[14px] border border-white/[0.08] text-[#F5F5F5] transition-colors duration-150',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5',
        className
      )}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }) {
  return <h3 className={cn('text-sm font-semibold text-[#F5F5F5]', className)} {...props} />;
}

export function CardContent({ className, ...props }) {
  return <div className={cn('p-5', className)} {...props} />;
}
