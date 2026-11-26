import * as React from 'react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'link';
export type ButtonSize = 'default' | 'sm' | 'lg' | 'icon';

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

const variants: Record<ButtonVariant, string> = {
  default:
    'bg-gradient-to-br from-[#ea580c] via-[#f97316] to-[#f59e0b] text-white border-0 shadow-[0_4px_18px_rgba(234,88,12,0.24)] hover:brightness-[1.03] hover:-translate-y-[1px] hover:shadow-[0_8px_24px_rgba(234,88,12,0.3)] active:translate-y-0',
  secondary:
    'bg-secondary text-secondary-foreground border border-orange-200/70 shadow-xs hover:bg-orange-100/90',
  outline:
    'border border-input bg-white text-foreground shadow-xs hover:bg-accent hover:text-accent-foreground hover:border-orange-200',
  ghost:
    'bg-transparent text-muted-foreground hover:bg-accent hover:text-accent-foreground',
  destructive:
    'bg-rose-50 text-rose-700 border border-rose-200/80 hover:bg-rose-100',
  link:
    'text-primary underline-offset-4 hover:underline',
};

const sizes: Record<ButtonSize, string> = {
  default: 'min-h-9.5 px-4 py-2 text-[12px]',
  sm: 'min-h-8 rounded-lg px-3 py-1.5 text-[11px]',
  lg: 'min-h-11 rounded-xl px-6 text-[13px]',
  icon: 'size-9 p-0',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      data-slot="button"
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-semibold leading-none transition-all duration-150 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/35 disabled:pointer-events-none disabled:opacity-50 cursor-pointer shrink-0',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
