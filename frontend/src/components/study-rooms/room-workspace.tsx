'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { io, Socket } from 'socket.io-client';
import { ArrowLeft, Check, Circle, CircleAlert, Wifi, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/navigation/app-shell';
import { Avatar, AvatarFallback, Button, Card, ErrorState, Label, LoadingState, PageHeader, Select, Separator, StatusBadge, Textarea } from '@/components/ui';
import { useAppSelector } from '@/store/hooks';
import { useJoinRoomMutation } from '@/store/api';
import { API_BASE_URL } from '@/lib/api-base';
import { errorMessage, initials } from '@/lib/utils';
import { Role, RoomState, StudyRoom } from '@/types';
import { RoomChatPanel } from './room-chat-panel';
import { RoomCallPanel } from './room-call-panel';

type Snapshot = { roomId: string; state: RoomState; version: number; participants?: Array<{ id: string; name: string; role: Role }> };
type UpdateEvent = { roomId: string; eventId: string; state: RoomState; version: number; updatedAt: string };
const activities = [
  { id: null, label: 'Choose a shared activity' },
  { id: 'review', label: 'Review notes together' },
  { id: 'worked-example', label: 'Solve a worked example' },
  { id: 'practice', label: 'Try a practice question' },
];

export function RoomWorkspace({ roles }: { roles: Role[] }) {
  const params = useParams<{ roomId: string }>();
  const router = useRouter();
  const token = useAppSelector((state) => state.auth.accessToken);
  const [joinRoom] = useJoinRoomMutation();
  const [room, setRoom] = useState<StudyRoom | null>(null);
  const [state, setState] = useState<RoomState>({ activityId: null, notes: '' });
  const [version, setVersion] = useState(0);
  const [participants, setParticipants] = useState<Snapshot['participants']>([]);
  const [online, setOnline] = useState(false);
  const [liveSocket, setLiveSocket] = useState<Socket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const versionRef = useRef(0);
  const roomRef = useRef<RoomState>({ activityId: null, notes: '' });
  const socketRef = useRef<Socket | null>(null);

  const applySnapshot = (snapshot: Snapshot) => {
    if (snapshot.version < versionRef.current) return;
    versionRef.current = snapshot.version;
    setVersion(snapshot.version);
    roomRef.current = snapshot.state;
    setState(snapshot.state);
    if (snapshot.participants) setParticipants(snapshot.participants);
  };

  useEffect(() => {
    let active = true;
    let socket: Socket | null = null;
    if (!token) return;
    setLoading(true);
    setError('');
    void joinRoom(params.roomId)
      .unwrap()
      .then((snapshot) => {
        if (!active) return;
        setRoom(snapshot);
        applySnapshot({ roomId: snapshot.id, state: snapshot.state, version: snapshot.version, participants: snapshot.participants });
        const apiUrl = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
        socket = io(`${apiUrl}/rooms`, { auth: { token }, withCredentials: true, reconnection: true, reconnectionAttempts: Infinity, timeout: 8000 });
        socketRef.current = socket;
        setLiveSocket(socket);
        socket.on('connect', () => {
          setOnline(false);
          socket?.timeout(8000).emit(
            'room.join',
            { roomId: params.roomId },
            (timeoutError: Error | null, response?: { ok?: boolean; state?: RoomState; version?: number; participants?: Snapshot['participants'] }) => {
              if (!active) return;
              if (timeoutError || !response?.ok) {
                setOnline(false);
                toast.error('Could not join this room’s live features. Reconnect and try again.');
                return;
              }
              setOnline(true);
              if (response.state && response.version !== undefined) {
                applySnapshot({ roomId: params.roomId, state: response.state, version: response.version, participants: response.participants });
              }
            },
          );
        });
        socket.on('disconnect', () => setOnline(false));
        socket.on('connect_error', () => setOnline(false));
        socket.on('room.sync.required', (snapshotUpdate: Snapshot) => applySnapshot(snapshotUpdate));
        socket.on('room.state.updated', (event: UpdateEvent) => {
          if (event.version <= versionRef.current) return;
          applySnapshot({ roomId: event.roomId, state: event.state, version: event.version });
          toast.message('Shared room updated.');
        });
        socket.on('room.participant.joined', (event: { participants: Snapshot['participants'] }) => {
          if (event.participants) setParticipants(event.participants);
        });
        socket.on('room.participant.left', (event: { participants: Snapshot['participants'] }) => {
          if (event.participants) setParticipants(event.participants);
        });
        socket.on('room.deleted', (event: { roomId: string }) => {
          if (event.roomId !== params.roomId) return;
          toast.error('This study room was deleted.');
          router.replace(roles[0] === 'STUDENT' ? '/student/study-rooms' : '/teacher/study-rooms');
        });
      })
      .catch((reason: unknown) => { if (active) setError(errorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; socket?.disconnect(); socketRef.current = null; setLiveSocket(null); };
  }, [joinRoom, params.roomId, roles, router, token]);

  const saveUpdate = () => {
    const socket = socketRef.current;
    if (!socket || !online) {
      toast.error('Reconnect to the room before saving a shared update.');
      return;
    }
    setSaving(true);
    socket.emit('room.state.update', { roomId: params.roomId, expectedVersion: versionRef.current, state: roomRef.current }, (result: { ok?: boolean; code?: string; state?: RoomState; version?: number }) => {
      setSaving(false);
      if (result?.ok && result.state && result.version !== undefined) {
        applySnapshot({ roomId: params.roomId, state: result.state, version: result.version });
        toast.success('Shared activity saved.');
      } else if (result?.code === 'VERSION_CONFLICT' && result.state && result.version !== undefined) {
        applySnapshot({ roomId: params.roomId, state: result.state, version: result.version });
        toast.warning('Another session changed the room. The latest saved state is loaded.');
      } else {
        toast.error('Could not save the room update. Check your connection and membership.');
      }
    });
  };

  return (
    <AppShell roles={roles}>
      <Link href={roles[0] === 'STUDENT' ? '/student/study-rooms' : '/teacher/study-rooms'} className="btn btn-quiet btn-sm mb-3.5">
        <ArrowLeft size={14} /> Study rooms
      </Link>
      {loading ? (
        <LoadingState label="Joining study room" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => window.location.reload()} />
      ) : room ? (
        <>
          <PageHeader
            eyebrow={room.course?.title ?? 'OPEN STUDY ROOM'}
            title={room.title}
            description="Share notes, message the group, and start peer-to-peer voice or video calls."
            action={
              <StatusBadge tone={online ? 'teal' : 'gold'}>
                {online ? <><Wifi size={12} /> Live · v{version}</> : <><WifiOff size={12} /> Reconnecting · v{version}</>}
              </StatusBadge>
            }
          />
          <div className="split-grid">
            <Card as="section" className="card-pad">
              <div className="section-row mt-0 mb-2">
                <div>
                  <h2 className="section-heading">Shared activity</h2>
                  <p className="section-caption">Change the activity or add a note, then save it for your group.</p>
                </div>
                <StatusBadge>Revision {version}</StatusBadge>
              </div>

              <div className="room-state">
                <div className="field mt-0">
                  <Label htmlFor="room-activity">What are you working on?</Label>
                  <Select
                    id="room-activity"
                    value={state.activityId ?? ''}
                    onChange={(event) => {
                      const next = { ...state, activityId: event.target.value || null };
                      roomRef.current = next;
                      setState(next);
                    }}
                  >
                    <option value="">Choose a shared activity</option>
                    {activities.slice(1).map((activity) => (
                      <option key={activity.id} value={activity.id ?? ''}>{activity.label}</option>
                    ))}
                  </Select>
                </div>
                <div className="field">
                  <Label htmlFor="room-notes">Group notes</Label>
                  <Textarea
                    id="room-notes"
                    maxLength={500}
                    value={state.notes}
                    onChange={(event) => {
                      const next = { ...state, notes: event.target.value };
                      roomRef.current = next;
                      setState(next);
                    }}
                    placeholder="Write a shared note or a question for the group…"
                  />
                  <span className="section-caption text-right">{state.notes.length}/500</span>
                </div>
                <Button onClick={saveUpdate} disabled={!online || saving}>
                  {saving ? 'Saving…' : <><Check size={15} /> Save shared update</>}
                </Button>
              </div>

              <div className="section-row">
                <div>
                  <h2 className="section-heading">Current server state</h2>
                  <p className="section-caption">Revision {version} · reconnecting sessions sync from this snapshot.</p>
                </div>
              </div>
              <div className="room-bubble">
                {activities.find((item) => item.id === state.activityId)?.label ?? 'No activity selected'}
                {state.notes ? `\n\n${state.notes}` : ''}
              </div>
            </Card>

            <Card as="aside" className="card-pad">
              <div className="section-row mt-0 mb-3">
                <div>
                  <h2 className="section-heading">In this room</h2>
                  <p className="section-caption">Connected participants</p>
                </div>
                <Circle size={11} fill={online ? '#10b981' : '#f59e0b'} color={online ? '#10b981' : '#f59e0b'} />
              </div>
              {participants?.length ? (
                participants.map((participant) => (
                  <div className="task-row items-center" key={participant.id}>
                    <Avatar className="size-7 text-[11px]"><AvatarFallback>{initials(participant.name)}</AvatarFallback></Avatar>
                    <div className="task-main">
                      <p className="task-title">{participant.name}</p>
                      <div className="task-detail">{participant.role.toLowerCase()}</div>
                    </div>
                    {participant.id === room.createdById && <StatusBadge>Host</StatusBadge>}
                  </div>
                ))
              ) : (
                <p className="section-caption">You’re the first participant online.</p>
              )}
              <Separator />
              <div className="recommendation">
                <div className="flex items-center gap-2 text-amber-800">
                  <CircleAlert size={15} className="shrink-0" />
                  <strong className="text-xs">Conflict handling</strong>
                </div>
                <p className="recommendation-reason mb-0">
                  A stale version is rejected. The room asks your session to load the newest saved update before trying again.
                </p>
              </div>
            </Card>
          </div>

          <div className="room-communication-grid">
            <RoomChatPanel roomId={room.id} socket={liveSocket} online={online} />
            <RoomCallPanel roomId={room.id} socket={liveSocket} online={online} />
          </div>
        </>
      ) : null}
    </AppShell>
  );
}
