'use client';

import { useState } from 'react';
import { Search, Users } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/navigation/app-shell';
import { Avatar, AvatarFallback, AvatarImage, Button, Card, EmptyState, ErrorState, Input, LoadingState, PageHeader, Select, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui';
import { useAdminUsersQuery, useChangeUserRoleMutation } from '@/store/api';
import { useAppSelector } from '@/store/hooks';
import { errorMessage, formatDate, formatRole, initials } from '@/lib/utils';
import { Role } from '@/types';

export default function AdminUsersPage() {
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const currentUser = useAppSelector((state) => state.auth.user);
  const query = useAdminUsersQuery({ page, limit: 15, q: search });
  const [changeRole, roleState] = useChangeUserRoleMutation();

  const updateRole = async (id: string, role: Role) => {
    try {
      await changeRole({ id, role }).unwrap();
      toast.success('User role updated and recorded in the audit log.');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <AppShell roles={['ADMIN']}>
      <PageHeader eyebrow="ACCESS CONTROL" title="Users and roles." description="Roles are enforced by the API. Every role change is persisted with its previous and new values." />
      <Card as="section" className="card-pad mb-4.5">
        <form onSubmit={(event) => { event.preventDefault(); setSearch(term.trim()); setPage(1); }} className="flex flex-wrap gap-2.5">
          <label className="relative min-w-0 flex-[1_1_220px]">
            <Search size={16} className="pointer-events-none absolute top-3 left-3 text-muted-foreground" />
            <Input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Find a user by name or email" aria-label="Search users" className="pl-9" />
          </label>
          <Button type="submit" className="max-sm:w-full">Search</Button>
        </form>
      </Card>

      {query.isLoading ? (
        <LoadingState label="Loading users" />
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : query.data?.data.length ? (
        <>
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Update role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.data.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-7 text-[11px]"><AvatarImage src={user.avatarUrl ?? undefined} alt="" /><AvatarFallback>{initials(user.name)}</AvatarFallback></Avatar>
                        <div className="min-w-0">
                          <b>{user.name}</b>
                          <span className="section-caption block">{user.email}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={user.role === 'ADMIN' ? 'dark' : user.role === 'TEACHER' ? 'gold' : 'teal'}>
                        {formatRole(user.role)}
                      </StatusBadge>
                    </TableCell>
                    <TableCell>{formatDate(user.createdAt)}</TableCell>
                    <TableCell>
                      <label className="sr-only" htmlFor={`role-${user.id}`}>Set role for {user.name}</label>
                      <div className="w-34">
                        <Select
                          id={`role-${user.id}`}
                          value={user.role}
                          disabled={roleState.isLoading || user.id === currentUser?.id}
                          onChange={(event) => void updateRole(user.id, event.target.value as Role)}
                          className="h-8.5 text-xs"
                        >
                          <option value="STUDENT">Student</option>
                          <option value="TEACHER">Teacher</option>
                          <option value="ADMIN">Admin</option>
                        </Select>
                      </div>
                      {user.id === currentUser?.id && <span className="section-caption block">Use another admin to change this account.</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
            <span className="section-caption">Page {query.data.page} of {Math.max(1, query.data.pages)} · {query.data.total} users</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page >= query.data.pages} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </div>
          </div>
        </>
      ) : (
        <Card><EmptyState title="No users match that search" description="Try searching a different name or email." icon={<Users size={18} />} /></Card>
      )}
    </AppShell>
  );
}
