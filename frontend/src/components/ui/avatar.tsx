import * as React from 'react';
import { cn } from '@/lib/utils';

export function Avatar({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      data-slot="avatar"
      className={cn(
        'relative inline-grid size-8.5 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-orange-200 to-amber-200 text-orange-900 font-bold text-xs',
        className,
      )}
      {...props}
    />
  );
}

export function AvatarFallback({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span data-slot="avatar-fallback" className={cn('flex size-full items-center justify-center', className)} {...props} />;
}
