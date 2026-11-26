import * as React from 'react';
import { cn } from '@/lib/utils';

export type AlertVariant = 'default' | 'destructive' | 'warning';

export function Alert({ className, variant = 'default', ...props }: React.HTMLAttributes<HTMLDivElement> & { variant?: AlertVariant }) {
  const styles: Record<AlertVariant, string> = {
    default: 'border-orange-200 bg-orange-50/70 text-foreground',
    destructive: 'border-rose-200 bg-rose-50/80 text-rose-900',
    warning: 'border-amber-200 bg-amber-50/80 text-amber-900',
  };
  return (
    <div
      role="alert"
      data-slot="alert"
      className={cn('relative w-full rounded-xl border p-4 text-xs', styles[variant], className)}
      {...props}
    />
  );
}

export function AlertTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h5 data-slot="alert-title" className={cn('mb-1 font-semibold leading-none tracking-tight text-sm', className)} {...props} />;
}

export function AlertDescription({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="alert-description" className={cn('text-xs text-muted-foreground leading-relaxed', className)} {...props} />;
}
