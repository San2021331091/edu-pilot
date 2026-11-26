import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <div className="relative flex w-full min-w-0 items-center">
      <select
        ref={ref}
        data-slot="select"
        className={cn(
          'flex h-10 w-full min-w-0 appearance-none rounded-[10px] border border-input bg-white pl-3.5 pr-9 py-2 text-[13px] text-foreground shadow-2xs transition-colors focus-visible:outline-none focus-visible:border-orange-400 focus-visible:ring-3 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" aria-hidden="true" />
    </div>
  ),
);
Select.displayName = 'Select';
