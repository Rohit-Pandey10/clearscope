import { cn } from '../../lib/utils.js';

export function Card({ className, ...props }) {
  return (
    <div
      className={cn('rounded-[4px] border border-[#22262E] bg-[#111418] text-[#F3F4F6]', className)}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }) {
  return (
    <div
      className={cn('flex items-center justify-between gap-3 border-b border-[#22262E] px-4 py-3', className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }) {
  return <h3 className={cn('section-header', className)} {...props} />;
}

export function CardContent({ className, ...props }) {
  return <div className={cn('p-4', className)} {...props} />;
}
