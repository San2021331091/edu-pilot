import type { HTMLAttributes } from 'react';

type CardProps = HTMLAttributes<HTMLElement> & { as?: 'article' | 'div' };

export function Card({ as = 'div', className = '', ...props }: CardProps) {
  const Element = as;
  return <Element
    data-slot="card"
    className={`rounded-xl border border-border bg-card text-card-foreground shadow-sm ${className}`}
    {...props}
  />;
}
