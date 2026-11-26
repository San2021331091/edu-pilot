import * as React from 'react';
import { cn } from '@/lib/utils';

export type BadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive' | 'success' | 'warning' | 'dark';

export type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & {
  variant?: BadgeVariant;
};

const variants: Record<BadgeVariant, string> = {
  default: 'border-orange-200/80 bg-orange-50 text-orange-800',
  secondary: 'border-stone-200 bg-stone-100 text-stone-700',
  outline: 'border-border bg-white text-foreground',
  destructive: 'border-rose-200/80 bg-rose-50 text-rose-800',
  success: 'border-emerald-200/80 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200/80 bg-amber-50 text-amber-800',
  dark: 'border-white/15 bg-white/10 text-white/90 backdrop-blur-xs',
};

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold leading-none whitespace-nowrap transition-colors',
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
