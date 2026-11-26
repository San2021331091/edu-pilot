'use client';

import { useState } from 'react';
import { Search, Users } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/navigation/app-shell';
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useAdminUsersQuery, useChangeUserRoleMutation } from '@/store/api';
import { useAppSelector } from '@/store/hooks';
import { errorMessage, formatDate, formatRole, initials } from '@/lib/utils';
import { Role } from '@/types';

export default function AdminUsersPage() {
  const [term, setTerm] = useState(''); const [search, setSearch] = useState(''); const [page, setPage] = useState(1);
  const currentUser = useAppSelector((state) => state.auth.user); const query = useAdminUsersQuery({ page, limit: 15, q: search }); const [changeRole, roleState] = useChangeUserRoleMutation();
  const updateRole = async (id: string, role: Role) => { try { await changeRole({ id, role }).unwrap(); toast.success('User role updated and recorded in the audit log.'); } catch (error) { toast.error(errorMessage(error)); } };
  return <AppShell roles={['ADMIN']}><PageHeader eyebrow="ACCESS CONTROL" title="Users and roles." description="Roles are enforced by the API. Every role change is persisted with its previous and new values." />
    <section className="card card-pad" style={{ marginBottom: 17 }}><form onSubmit={(event) => { event.preventDefault(); setSearch(term.trim()); setPage(1); }} style={{ display: 'flex', gap: 9 }}><label style={{ position: 'relative', flex: 1 }}><span style={{ position: 'absolute', left: 11, top: 10, color: '#78716c' }}><Search size={16} /></span><input className="input" value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Find a user by name or email" aria-label="Search users" style={{ paddingLeft: 36 }} /></label><button className="btn btn-primary">Search</button></form></section>
    {query.isLoading ? <LoadingState label="Loading users" /> : query.error ? <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} /> : query.data?.data.length ? <><div className="card table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Joined</th><th>Update role</th></tr></thead><tbody>{query.data.data.map((user) => <tr key={user.id}><td><div style={{ display: 'flex', gap: 9, alignItems: 'center' }}><span className="avatar small">{initials(user.name)}</span><span><b>{user.name}</b><span className="section-caption" style={{ display: 'block' }}>{user.email}</span></span></div></td><td><StatusBadge tone={user.role === 'ADMIN' ? 'dark' : user.role === 'TEACHER' ? 'gold' : 'teal'}>{formatRole(user.role)}</StatusBadge></td><td>{formatDate(user.createdAt)}</td><td><label className="sr-only" htmlFor={`role-${user.id}`}>Set role for {user.name}</label><select id={`role-${user.id}`} className="select" value={user.role} disabled={roleState.isLoading || user.id === currentUser?.id} onChange={(event) => void updateRole(user.id, event.target.value as Role)} style={{ width: 135, padding: '7px 9px' }}><option value="STUDENT">Student</option><option value="TEACHER">Teacher</option><option value="ADMIN">Admin</option></select>{user.id === currentUser?.id && <span className="section-caption" style={{ display: 'block' }}>Use another admin to change this account.</span>}</td></tr>)}</tbody></table></div><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}><span className="section-caption">Page {query.data.page} of {Math.max(1, query.data.pages)} · {query.data.total} users</span><div style={{ display: 'flex', gap: 7 }}><button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="btn btn-secondary btn-sm" disabled={page >= query.data.pages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div></> : <div className="card"><EmptyState title="No users match that search" description="Try searching a different name or email." icon={<Users size={18} />} /></div>}
  </AppShell>;
}
