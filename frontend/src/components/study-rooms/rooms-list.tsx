'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, Check, DoorOpen, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/navigation/app-shell';
import { Button, Card, EmptyState, ErrorState, Input, Label, LoadingState, PageHeader, Separator, StatusBadge } from '@/components/ui';
import { useCreateRoomMutation, useDeleteRoomMutation, useRoomsQuery, useUpdateRoomMutation } from '@/store/api';
import { useAppSelector } from '@/store/hooks';
import { errorMessage, formatDate } from '@/lib/utils';
import { Role } from '@/types';

export function RoomsListPage({ roles }: { roles: Role[] }) {
  const user = useAppSelector((state) => state.auth.user);
  const query = useRoomsQuery();
  const [create, createState] = useCreateRoomMutation();
  const [updateRoom] = useUpdateRoomMutation();
  const [deleteRoom] = useDeleteRoomMutation();
  const [title, setTitle] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const createRoom = async (event: React.FormEvent) => {
    event.preventDefault();
    if (title.trim().length < 3) return;
    try {
      const room = await create({ title: title.trim() }).unwrap();
      setTitle('');
      toast.success('Study room created.');
      window.location.assign(`${roles[0] === 'STUDENT' ? '/student' : '/teacher'}/study-rooms/${room.id}`);
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const saveRoom = async (event: React.FormEvent, id: string) => {
    event.preventDefault();
    if (editTitle.trim().length < 3) return;
    try {
      await updateRoom({ id, title: editTitle.trim() }).unwrap();
      setEditingId(null);
      toast.success('Room name updated.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const removeRoom = async (id: string, roomTitle: string) => {
    if (!window.confirm(`Delete “${roomTitle}” and its saved room content?`)) return;
    try { await deleteRoom(id).unwrap(); toast.success('Study room deleted.'); } catch (error) { toast.error(errorMessage(error)); }
  };

  return (
    <AppShell roles={roles}>
      <PageHeader eyebrow="STUDY TOGETHER" title="A room to think out loud." description="Share notes, send live messages, and meet classmates in voice or video calls." />
      <Card as="section" className="card-pad mb-5">
        <form onSubmit={createRoom} className="flex flex-wrap items-end gap-2.5">
          <div className="field m-0 min-w-0 flex-[1_1_220px]">
            <Label htmlFor="room-title">Create a study room</Label>
            <Input id="room-title" minLength={3} maxLength={90} required placeholder="e.g. Fractions study group" value={title} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <Button type="submit" className="max-sm:w-full" disabled={createState.isLoading}>
            <Plus size={15} /> {createState.isLoading ? 'Creating…' : 'Create room'}
          </Button>
        </form>
      </Card>

      <div className="section-row">
        <div>
          <h2 className="section-heading">Your rooms</h2>
          <p className="section-caption">Rejoin a room to load its latest saved state.</p>
        </div>
      </div>

      {query.isLoading ? (
        <div className="grid grid-2"><LoadingState /><LoadingState /></div>
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : query.data?.length ? (
        <div className="grid grid-2">
          {query.data.map((room, index) => {
            const canManage = user?.role === 'ADMIN' || room.createdById === user?.id || (user?.role === 'TEACHER' && room.course?.teacherId === user.id);
            return (
              <Card as="article" className="card-pad" key={room.id}>
                <div className="flex items-start justify-between gap-3">
                  <span className="metric-icon" style={{ background: index % 2 ? '#fef3c7' : undefined, color: index % 2 ? '#92400e' : undefined }}>
                    <Users size={17} />
                  </span>
                  <StatusBadge tone="teal">Version {room.version}</StatusBadge>
                </div>

                {editingId === room.id ? (
                  <form onSubmit={(event) => saveRoom(event, room.id)} className="field mt-3.5">
                    <Label htmlFor={`room-name-${room.id}`}>Room name</Label>
                    <Input id={`room-name-${room.id}`} minLength={3} maxLength={90} required value={editTitle} onChange={(event) => setEditTitle(event.target.value)} />
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" size="sm"><Check size={13} /> Save</Button>
                      <Button variant="outline" size="sm" onClick={() => setEditingId(null)}><X size={13} /> Cancel</Button>
                    </div>
                  </form>
                ) : (
                  <>
                    <h3 className="section-heading mt-3.5">{room.title}</h3>
                    <p className="section-caption">{room.course?.title ?? 'Open study room'} · Updated {formatDate(room.updatedAt)}</p>
                  </>
                )}

                <Separator />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="section-caption inline-flex items-center gap-1.5">
                    <DoorOpen size={13} /> {room._count?.memberships ?? 0} members
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canManage && editingId !== room.id && (
                      <>
                        <Button variant="ghost" size="sm" aria-label={`Edit ${room.title}`} onClick={() => { setEditingId(room.id); setEditTitle(room.title); }}>
                          <Pencil size={13} />
                        </Button>
                        <Button variant="ghost" size="sm" aria-label={`Delete ${room.title}`} onClick={() => removeRoom(room.id, room.title)}>
                          <Trash2 size={13} />
                        </Button>
                      </>
                    )}
                    <Link className="btn btn-secondary btn-sm" href={`${roles[0] === 'STUDENT' ? '/student' : '/teacher'}/study-rooms/${room.id}`}>
                      Open room <ArrowUpRight size={14} />
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <EmptyState
            title="No study rooms yet"
            description="Create one for a study session, then invite an enrolled classmate to join the same room."
            action={<Button variant="outline" onClick={() => document.getElementById('room-title')?.focus()}>Create your first room</Button>}
            icon={<Users size={20} />}
          />
        </Card>
      )}
    </AppShell>
  );
}
