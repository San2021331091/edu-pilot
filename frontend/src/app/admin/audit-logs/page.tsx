'use client';

import { useState } from 'react';
import { FileClock } from 'lucide-react';
import { AppShell } from '@/components/navigation/app-shell';
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useAuditLogsQuery } from '@/store/api';
import { errorMessage, formatDate } from '@/lib/utils';

export default function AdminAuditLogsPage() {
  const [page, setPage] = useState(1); const query = useAuditLogsQuery({ page, limit: 20 });
  return <AppShell roles={['ADMIN']}><PageHeader eyebrow="AUDITABILITY" title="Platform audit log." description="Each entry records who changed a sensitive resource, the action, and safe metadata about the change." />
    {query.isLoading ? <LoadingState label="Loading audit log" /> : query.error ? <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} /> : query.data?.data.length ? <><div className="card table-wrap"><table><thead><tr><th>Time</th><th>Action</th><th>Resource</th><th>Actor</th><th>Details</th></tr></thead><tbody>{query.data.data.map((entry) => <tr key={entry.id}><td>{formatDate(entry.createdAt)}</td><td><StatusBadge tone="teal">{entry.action}</StatusBadge></td><td>{entry.resourceType} · {entry.resourceId.slice(0, 8)}</td><td>{entry.actor.name}<span className="section-caption" style={{ display: 'block' }}>{entry.actor.email}</span></td><td style={{ maxWidth: 300, color: '#78716c' }}>{entry.metadata ? JSON.stringify(entry.metadata) : '—'}</td></tr>)}</tbody></table></div><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}><span className="section-caption">Page {query.data.page} of {Math.max(1, query.data.pages)} · {query.data.total} records</span><div style={{ display: 'flex', gap: 7 }}><button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="btn btn-secondary btn-sm" disabled={page >= query.data.pages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div></> : <div className="card"><EmptyState title="No events recorded yet" description="Role changes and content publishing events will appear here." icon={<FileClock size={18} />} /></div>}
  </AppShell>;
}
