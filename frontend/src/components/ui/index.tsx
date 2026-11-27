import { ReactNode } from 'react';
import { AlertCircle, BookOpen } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from './alert';
import { Badge, type BadgeVariant } from './badge';
import { Button } from './button';
import { Card } from './card';
import { Skeleton } from './skeleton';

export { Alert, AlertDescription, AlertTitle } from './alert';
export { Avatar, AvatarFallback, AvatarImage } from './avatar';
export { Badge, type BadgeProps, type BadgeVariant } from './badge';
export { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from './button';
export { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './card';
export { Input } from './input';
export { Label } from './label';
export { Progress, type ProgressProps } from './progress';
export { Select } from './select';
export { Separator } from './separator';
export { Skeleton } from './skeleton';
export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './table';
export { Textarea } from './textarea';

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="heading-row">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1 className="page-heading">{title}</h1>
        {description && <p className="page-subtitle">{description}</p>}
      </div>
      {action && <div className="shrink-0 max-w-full">{action}</div>}
    </div>
  );
}

export function MetricCard({ label, value, note, icon, accent = false }: { label: string; value: ReactNode; note?: string; icon: ReactNode; accent?: boolean }) {
  return (
    <Card className="card-pad metric">
      <div className="min-w-0">
        <div className="metric-label">{label}</div>
        <div className="metric-value">{value}</div>
        {note && <div className="metric-note">{note}</div>}
      </div>
      <div
        className="metric-icon shrink-0"
        style={accent ? { background: 'linear-gradient(135deg, #ffedd5, #fff7ed)', color: '#c2410c' } : undefined}
      >
        {icon}
      </div>
    </Card>
  );
}

export function EmptyState({ title, description, action, icon }: { title: string; description: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon ?? <BookOpen size={19} />}</div>
      <p className="empty-title">{title}</p>
      <p className="empty-text">{description}</p>
      {action}
    </div>
  );
}

export function LoadingState({ label = 'Loading your learning data' }: { label?: string }) {
  return (
    <Card className="card-pad" role="status" aria-live="polite">
      <span className="eyebrow">{label}</span>
      <Skeleton className="mt-4 h-3 w-[55%]" />
      <Skeleton className="mt-3 h-3 w-[86%]" />
      <Skeleton className="mt-3 h-3 w-[72%]" />
    </Card>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Alert variant="destructive" className="bg-white border-orange-200 text-foreground p-5 shadow-xs">
      <div className="flex items-start gap-3">
        <AlertCircle size={18} className="mt-0.5 shrink-0 text-orange-600" />
        <div className="min-w-0">
          <AlertTitle className="text-foreground">We couldn’t load this yet</AlertTitle>
          <AlertDescription className="mt-1 mb-3 text-muted-foreground">{message}</AlertDescription>
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      </div>
    </Alert>
  );
}

const badgeToneMap: Record<'neutral' | 'teal' | 'gold' | 'red' | 'dark', BadgeVariant> = {
  neutral: 'default',
  teal: 'success',
  gold: 'warning',
  red: 'destructive',
  dark: 'dark',
};

export function StatusBadge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'teal' | 'gold' | 'red' | 'dark' }) {
  return <Badge variant={badgeToneMap[tone]}>{children}</Badge>;
}
