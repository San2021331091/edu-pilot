'use client';

import Link from 'next/link';
import { ArrowRight, FileClock, ShieldCheck, Users } from 'lucide-react';
import { AppShell } from '@/components/navigation/app-shell';
import { Card, EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui';
import { useAdminUsersQuery, useAuditLogsQuery } from '@/store/api';
import { errorMessage, formatDate } from '@/lib/utils';

export default function AdminDashboardPage() {
  const users = useAdminUsersQuery({ page: 1, limit: 10 });
  const logs = useAuditLogsQuery({ page: 1, limit: 8 });

  return (
    <AppShell roles={['ADMIN']}>
      <PageHeader
        eyebrow="PLATFORM OVERSIGHT"
        title="Keep EduPilot accountable."
        description="Manage roles and inspect changes to sensitive platform records."
        action={<Link className="btn btn-primary" href="/admin/users">Manage users <ArrowRight size={15} /></Link>}
      />
      {users.isLoading || logs.isLoading ? (
        <div className="grid grid-2"><LoadingState /><LoadingState /></div>
      ) : users.error ? (
        <ErrorState message={errorMessage(users.error)} onRetry={() => users.refetch()} />
      ) : logs.error ? (
        <ErrorState message={errorMessage(logs.error)} onRetry={() => logs.refetch()} />
      ) : (
        <>
          <div className="grid grid-3">
            <MetricCard label="Registered users" value={users.data?.total ?? 0} note="All platform accounts" icon={<Users size={17} />} />
            <MetricCard label="Audited changes" value={logs.data?.total ?? 0} note="Sensitive actions recorded" icon={<ShieldCheck size={17} />} />
            <MetricCard label="Most recent activity" value={logs.data?.data[0] ? formatDate(logs.data.data[0].createdAt) : '—'} note={logs.data?.data[0]?.action ?? 'No admin activity recorded'} icon={<FileClock size={17} />} />
          </div>
          <div className="section-row">
            <div>
              <h2 className="section-heading">Recent platform activity</h2>
              <p className="section-caption">Role changes and published learning content.</p>
            </div>
            <Link href="/admin/audit-logs" className="btn btn-quiet btn-sm">View all logs <ArrowRight size={14} /></Link>
          </div>
          {logs.data?.data.length ? (
            <Card className="overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Resource</TableHead>
                    <TableHead>Changed by</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.data.data.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell><StatusBadge tone="teal">{entry.action}</StatusBadge></TableCell>
                      <TableCell>{entry.resourceType} · {entry.resourceId.slice(0, 8)}</TableCell>
                      <TableCell>{entry.actor.name}</TableCell>
                      <TableCell>{formatDate(entry.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          ) : (
            <Card><EmptyState title="No audit activity yet" description="Sensitive actions will appear here as administrators and teachers manage records." /></Card>
          )}
        </>
      )}
    </AppShell>
  );
}
