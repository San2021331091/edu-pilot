'use client';

import { useState } from 'react';
import { FileClock } from 'lucide-react';
import { AppShell } from '@/components/navigation/app-shell';
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui';
import { useAuditLogsQuery } from '@/store/api';
import { errorMessage, formatDate } from '@/lib/utils';

export default function AdminAuditLogsPage() {
  const [page, setPage] = useState(1);
  const query = useAuditLogsQuery({ page, limit: 20 });

  return (
    <AppShell roles={['ADMIN']}>
      <PageHeader
        eyebrow="AUDITABILITY"
        title="Platform audit log."
        description="Each entry records who changed a sensitive resource, the action, and safe metadata about the change."
      />
      {query.isLoading ? (
        <LoadingState label="Loading audit log" />
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : query.data?.data.length ? (
        <>
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.data.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="whitespace-nowrap">{formatDate(entry.createdAt)}</TableCell>
                    <TableCell><StatusBadge tone="teal">{entry.action}</StatusBadge></TableCell>
                    <TableCell className="whitespace-nowrap">{entry.resourceType} · {entry.resourceId.slice(0, 8)}</TableCell>
                    <TableCell>
                      {entry.actor.name}
                      <span className="section-caption block">{entry.actor.email}</span>
                    </TableCell>
                    <TableCell className="min-w-44 max-w-75 break-words text-muted-foreground">
                      {entry.metadata ? JSON.stringify(entry.metadata) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
            <span className="section-caption">Page {query.data.page} of {Math.max(1, query.data.pages)} · {query.data.total} records</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page >= query.data.pages} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </div>
          </div>
        </>
      ) : (
        <Card>
          <EmptyState
            title="No events recorded yet"
            description="Role changes and content publishing events will appear here."
            icon={<FileClock size={18} />}
          />
        </Card>
      )}
    </AppShell>
  );
}
