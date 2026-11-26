import * as React from 'react';
import { cn } from '@/lib/utils';

type CardProps = React.HTMLAttributes<HTMLElement> & {
  as?: 'article' | 'section' | 'aside' | 'div';
};

export function Card({ as = 'div', className, ...props }: CardProps) {
  const Element = as;
  return (
    <Element
      data-slot="card"
      className={cn(
        'min-w-0 rounded-2xl border border-border bg-card text-card-foreground shadow-[0_1px_2px_rgba(28,18,16,0.04)] transition-shadow duration-200 hover:shadow-[0_4px_14px_rgba(28,18,16,0.06)]',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card-header" className={cn('flex flex-col gap-1.5 p-5 pb-0', className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 data-slot="card-title" className={cn('text-base font-semibold tracking-tight text-foreground m-0', className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p data-slot="card-description" className={cn('text-xs text-muted-foreground m-0', className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card-content" className={cn('p-5', className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card-footer" className={cn('flex items-center p-5 pt-0', className)} {...props} />;
}
