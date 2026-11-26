import { ReactNode } from 'react';
import { AlertCircle, BookOpen } from 'lucide-react';
export { Button } from './button';
export { Card } from './card';

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="heading-row"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1 className="page-heading">{title}</h1>{description && <p className="page-subtitle">{description}</p>}</div>{action}</div>;
}

export function MetricCard({ label, value, note, icon, accent = false }: { label: string; value: ReactNode; note?: string; icon: ReactNode; accent?: boolean }) {
  return <div className="card card-pad metric"><div><div className="metric-label">{label}</div><div className="metric-value">{value}</div>{note && <div className="metric-note">{note}</div>}</div><div className="metric-icon" style={accent ? { background: 'linear-gradient(135deg, #ffedd5, #fff7ed)', color: '#c2410c' } : undefined}>{icon}</div></div>;
}

export function EmptyState({ title, description, action, icon }: { title: string; description: string; action?: ReactNode; icon?: ReactNode }) {
  return <div className="empty"><div className="empty-icon">{icon ?? <BookOpen size={19} />}</div><p className="empty-title">{title}</p><p className="empty-text">{description}</p>{action}</div>;
}

export function LoadingState({ label = 'Loading your learning data' }: { label?: string }) {
  return <div className="card card-pad" role="status" aria-live="polite"><span className="eyebrow">{label}</span><div className="loading-line" style={{ marginTop: 15, width: '55%' }} /><div className="loading-line" style={{ marginTop: 11, width: '86%' }} /><div className="loading-line" style={{ marginTop: 11, width: '72%' }} /></div>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="card card-pad" role="alert"><div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', color: '#ea580c' }}><AlertCircle size={18} /><div><strong>We couldn’t load this yet</strong><p style={{ margin: '4px 0 12px', color: '#78716c', fontSize: 12 }}>{message}</p>{onRetry && <button className="btn btn-secondary btn-sm" onClick={onRetry}>Try again</button>}</div></div></div>;
}

export function Progress({ value, tone }: { value: number; tone?: 'gold' | 'coral' }) {
  const width = Math.max(0, Math.min(100, value));
  return <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(width)}><div className={`progress-fill ${tone ?? ''}`} style={{ width: `${width}%` }} /></div>;
}

export function StatusBadge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'teal' | 'gold' | 'red' | 'dark' }) {
  const className = tone === 'neutral' ? '' : ` badge-${tone}`;
  return <span className={`badge${className}`}>{children}</span>;
}
