import * as React from 'react';
import { cn } from '@/lib/utils';

export type ProgressProps = React.HTMLAttributes<HTMLDivElement> & {
  value?: number;
  tone?: 'gold' | 'coral';
};

export function Progress({ value = 0, tone, className, ...props }: ProgressProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const fillClass =
    tone === 'gold'
      ? 'bg-gradient-to-r from-amber-500 to-amber-600'
      : tone === 'coral'
        ? 'bg-gradient-to-r from-rose-500 to-rose-600'
        : 'bg-gradient-to-r from-[#ea580c] via-[#f97316] to-[#f59e0b]';

  return (
    <div
      data-slot="progress"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={cn('relative h-2 w-full overflow-hidden rounded-full bg-orange-100', className)}
      {...props}
    >
      <div
        data-slot="progress-indicator"
        className={cn('h-full rounded-full transition-all duration-300 ease-out', fillClass)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
