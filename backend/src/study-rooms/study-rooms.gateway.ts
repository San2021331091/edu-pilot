import { randomUUID } from 'node:crypto';
import { ConnectedSocket, MessageBody, OnGatewayDisconnect, OnGatewayInit, SubscribeMessage, WebSocketGateway, WebSocketServer, WsException } from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Namespace, Socket } from 'socket.io';
import { accessSecret } from '../config/secrets';
import { AuthUser } from '../common/auth';
import { RoomVersionConflict, StudyRoomsService } from './study-rooms.service';
import { PrismaService } from '../prisma/prisma.service';
import { z } from 'zod';

type RoomSocket = Socket & { data: { user?: AuthUser } };
type PublicUser = Pick<AuthUser, 'id' | 'name' | 'role'>;
type CallMode = 'audio' | 'video';
type ActiveRoomCall = { id: string; roomId: string; hostId: string; mode: CallMode; members: Map<string, PublicUser> };

const updateSchema = z.object({ roomId: z.string().uuid(), expectedVersion: z.number().int().positive(), state: z.unknown() }).strict();
const joinSchema = z.object({ roomId: z.string().uuid() }).strict();
const messageSchema = z.object({ roomId: z.string().uuid(), body: z.string().trim().min(1).max(2000) }).strict();
const editMessageSchema = z.object({ roomId: z.string().uuid(), messageId: z.string().uuid(), body: z.string().trim().min(1).max(2000) }).strict();
const deleteMessageSchema = z.object({ roomId: z.string().uuid(), messageId: z.string().uuid() }).strict();
const startCallSchema = z.object({ roomId: z.string().uuid(), mode: z.enum(['audio', 'video']) }).strict();
const callSchema = z.object({ roomId: z.string().uuid(), callId: z.string().uuid() }).strict();
const descriptionSchema = z.object({ type: z.enum(['offer', 'answer']), sdp: z.string().min(1).max(150000) }).strict();
const candidateSchema = z.object({
  candidate: z.string().max(10000),
  sdpMid: z.string().nullable().optional(),
  sdpMLineIndex: z.number().int().nullable().optional(),
  usernameFragment: z.string().nullable().optional(),
}).strict();
const signalSchema = z.object({
  roomId: z.string().uuid(),
  callId: z.string().uuid(),
  toUserId: z.string().uuid(),
  description: descriptionSchema.optional(),
  candidate: candidateSchema.optional(),
}).strict().refine((signal) => Boolean(signal.description) !== Boolean(signal.candidate));

@WebSocketGateway({ namespace: '/rooms', cors: { origin: (process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000').split(',').map((item) => item.trim()), credentials: true } })
export class StudyRoomsGateway implements OnGatewayInit<Namespace>, OnGatewayDisconnect {
  @WebSocketServer() server!: Namespace;
  private readonly socketRoomIds = new Map<string, Set<string>>();
  private readonly activeCalls = new Map<string, ActiveRoomCall>();

  constructor(private readonly jwt: JwtService, private readonly rooms: StudyRoomsService, private readonly prisma: PrismaService) {}

  async closeDeletedRoom(roomId: string) {
    const sockets = await this.server.in(roomId).fetchSockets();
    this.activeCalls.delete(roomId);
    this.server.to(roomId).emit('room.deleted', { roomId });
    for (const socket of sockets) this.socketRoomIds.get(socket.id)?.delete(roomId);
    await this.server.in(roomId).socketsLeave(roomId);
  }

  afterInit(namespace: Namespace) {
    namespace.use((socket, next) => {
      void this.authenticate(socket as RoomSocket).then(() => next()).catch(() => next(new Error('Unauthorized')));
    });
  }

  private async authenticate(client: RoomSocket) {
    const token = client.handshake.auth?.token ?? client.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (typeof token !== 'string') throw new Error('Unauthorized');
    const payload = await this.jwt.verifyAsync<{ sub: string }>(token, { secret: accessSecret() });
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, email: true, name: true, role: true } });
    if (!user) throw new Error('Unauthorized');
    client.data.user = user;
  }

  async handleDisconnect(client: RoomSocket) {
    const user = client.data.user;
    if (!user) return;
    const roomIds = this.socketRoomIds.get(client.id) ?? [...client.rooms].filter(isUuid);
    this.socketRoomIds.delete(client.id);
    for (const roomId of roomIds) {
      const stillConnected = await this.userHasRoomSocket(roomId, user.id);
      if (stillConnected) continue;
      this.removeCallMember(roomId, user.id, 'participant-disconnected');
      const participants = await this.participants(roomId);
      this.server.to(roomId).emit('room.participant.left', { roomId, userId: user.id, participants });
    }
  }

  @SubscribeMessage('room.join')
  async join(@ConnectedSocket() client: RoomSocket, @MessageBody() body: unknown) {
    const parsed = joinSchema.safeParse(body);
    const user = client.data.user;
    if (!parsed.success || !user) throw new WsException('Invalid room join request.');
    try {
      const snapshot = await this.rooms.join(parsed.data.roomId, user);
      await client.join(parsed.data.roomId);
      const roomIds = this.socketRoomIds.get(client.id) ?? new Set<string>();
      roomIds.add(parsed.data.roomId);
      this.socketRoomIds.set(client.id, roomIds);
      const participants = await this.participants(parsed.data.roomId);
      client.emit('room.sync.required', { roomId: snapshot.id, state: snapshot.state, version: snapshot.version, participants });
      client.to(parsed.data.roomId).emit('room.participant.joined', { roomId: snapshot.id, participant: this.publicUser(user), participants });
      const call = this.activeCalls.get(parsed.data.roomId);
      if (call && !call.members.has(user.id)) client.emit('room.call.incoming', this.callInvitation(call));
      return { ok: true, state: snapshot.state, version: snapshot.version, participants };
    } catch (error) { throw new WsException(error instanceof Error ? error.message : 'Room access denied.'); }
  }

  @SubscribeMessage('room.leave')
  async leave(@ConnectedSocket() client: RoomSocket, @MessageBody() body: unknown) {
    const parsed = joinSchema.safeParse(body);
    const user = client.data.user;
    if (!parsed.success || !user) throw new WsException('Invalid room leave request.');
    await this.rooms.leave(parsed.data.roomId, user);
    this.removeCallMember(parsed.data.roomId, user.id, 'participant-left');
    await client.leave(parsed.data.roomId);
    this.socketRoomIds.get(client.id)?.delete(parsed.data.roomId);
    const participants = await this.participants(parsed.data.roomId);
    this.server.to(parsed.data.roomId).emit('room.participant.left', { roomId: parsed.data.roomId, userId: user.id, participants });
    return { ok: true };
  }

  @SubscribeMessage('room.state.update')
  async update(@ConnectedSocket() client: RoomSocket, @MessageBody() body: unknown) {
    const parsed = updateSchema.safeParse(body);
    const user = client.data.user;
    if (!parsed.success || !user) throw new WsException('Invalid room update request.');
    try {
      const result = await this.rooms.updateState(parsed.data.roomId, user.id, parsed.data.expectedVersion, parsed.data.state);
      const event = { roomId: result.room.id, eventId: result.event.id, state: result.room.state, version: result.room.version, updatedAt: result.room.updatedAt };
      this.server.to(parsed.data.roomId).emit('room.state.updated', event);
      return { ok: true, ...event };
    } catch (error) {
      if (error instanceof RoomVersionConflict) {
        const latest = await this.rooms.get(parsed.data.roomId, user);
        client.emit('room.sync.required', { roomId: latest.id, state: latest.state, version: latest.version });
        return { ok: false, code: 'VERSION_CONFLICT', state: latest.state, version: latest.version };
      }
      throw new WsException(error instanceof Error ? error.message : 'Room update failed.');
    }
  }

  @SubscribeMessage('room.message.send')
  async sendMessage(@ConnectedSocket() client: RoomSocket, @MessageBody() body: unknown) {
    const parsed = messageSchema.safeParse(body);
    const user = client.data.user;
    if (!parsed.success || !user) return { ok: false, error: 'Enter a message of up to 2,000 characters.' };
    try {
      await this.assertRoomSession(client, parsed.data.roomId, user);
      const message = await this.rooms.createMessage(parsed.data.roomId, user.id, parsed.data.body);
      this.server.to(parsed.data.roomId).emit('room.message.created', message);
      return { ok: true, message };
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Message could not be sent.' }; }
  }

  @SubscribeMessage('room.message.edit')
  async editMessage(@ConnectedSocket() client: RoomSocket, @MessageBody() body: unknown) {
    const parsed = editMessageSchema.safeParse(body);
    const user = client.data.user;
    if (!parsed.success || !user) return { ok: false, error: 'Invalid message edit.' };
    try {
      await this.assertRoomSession(client, parsed.data.roomId, user);
      const message = await this.rooms.updateMessage(parsed.data.roomId, parsed.data.messageId, user, parsed.data.body);
      this.server.to(parsed.data.roomId).emit('room.message.updated', message);
      return { ok: true, message };
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Message could not be updated.' }; }
  }

  @SubscribeMessage('room.message.delete')
  async deleteMessage(@ConnectedSocket() client: RoomSocket, @MessageBody() body: unknown) {
    const parsed = deleteMessageSchema.safeParse(body);
    const user = client.data.user;
    if (!parsed.success || !user) return { ok: false, error: 'Invalid message delete request.' };
    try {
      await this.assertRoomSession(client, parsed.data.roomId, user);
      const result = await this.rooms.deleteMessage(parsed.data.roomId, parsed.data.messageId, user);
      this.server.to(parsed.data.roomId).emit('room.message.deleted', { roomId: parsed.data.roomId, messageId: result.id });
      return { ok: true, messageId: result.id };
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Message could not be deleted.' }; }
  }

  @SubscribeMessage('room.call.start')
  async startCall(@ConnectedSocket() client: RoomSocket, @MessageBody() body: unknown) {
    const parsed = startCallSchema.safeParse(body);
    const user = client.data.user;
    if (!parsed.success || !user) return { ok: false, error: 'Invalid call request.' };
    try {
      await this.assertRoomSession(client, parsed.data.roomId, user);
      if (this.activeCalls.has(parsed.data.roomId)) return { ok: false, code: 'CALL_ACTIVE', error: 'There is already a call in this room.' };
      const call: ActiveRoomCall = { id: randomUUID(), roomId: parsed.data.roomId, hostId: user.id, mode: parsed.data.mode, members: new Map([[user.id, this.publicUser(user)]]) };
      this.activeCalls.set(parsed.data.roomId, call);
      client.to(parsed.data.roomId).emit('room.call.incoming', this.callInvitation(call));
      return { ok: true, callId: call.id, mode: call.mode, hostId: call.hostId, participants: [...call.members.values()] };
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Call could not be started.' }; }
  }

  @SubscribeMessage('room.call.accept')
  async acceptCall(@ConnectedSocket() client: RoomSocket, @MessageBody() body: unknown) {
    const parsed = callSchema.safeParse(body);
    const user = client.data.user;
    if (!parsed.success || !user) return { ok: false, error: 'Invalid call request.' };
    try {
      await this.assertRoomSession(client, parsed.data.roomId, user);
      const call = this.activeCalls.get(parsed.data.roomId);
      if (!call || call.id !== parsed.data.callId) return { ok: false, error: 'This call has already ended.' };
      call.members.set(user.id, this.publicUser(user));
      const participants = [...call.members.values()];
      this.server.to(parsed.data.roomId).emit('room.call.member.joined', { callId: call.id, participant: this.publicUser(user), participants });
      return { ok: true, callId: call.id, mode: call.mode, hostId: call.hostId, participants };
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Could not join the call.' }; }
  }

  @SubscribeMessage('room.call.decline')
  async declineCall(@ConnectedSocket() client: RoomSocket, @MessageBody() body: unknown) {
    const parsed = callSchema.safeParse(body);
    const user = client.data.user;
    if (!parsed.success || !user) return { ok: false, error: 'Invalid call request.' };
    try {
      await this.assertRoomSession(client, parsed.data.roomId, user);
      const call = this.activeCalls.get(parsed.data.roomId);
      if (call?.id !== parsed.data.callId) return { ok: false, error: 'This call has already ended.' };
      const targets = await this.server.in(parsed.data.roomId).fetchSockets();
      for (const target of targets) if ((target.data as { user?: AuthUser }).user?.id === call.hostId) this.server.to(target.id).emit('room.call.declined', { callId: call.id, user: this.publicUser(user) });
      return { ok: true };
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Could not decline the call.' }; }
  }

  @SubscribeMessage('room.call.end')
  async endCall(@ConnectedSocket() client: RoomSocket, @MessageBody() body: unknown) {
    const parsed = callSchema.safeParse(body);
    const user = client.data.user;
    if (!parsed.success || !user) return { ok: false, error: 'Invalid call request.' };
    try {
      await this.assertRoomSession(client, parsed.data.roomId, user);
      const call = this.activeCalls.get(parsed.data.roomId);
      if (!call || call.id !== parsed.data.callId || !call.members.has(user.id)) return { ok: false, error: 'You are not in this call.' };
      this.removeCallMember(parsed.data.roomId, user.id, user.id === call.hostId ? 'host-ended' : 'participant-left');
      return { ok: true };
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Could not leave the call.' }; }
  }

  @SubscribeMessage('room.rtc.signal')
  async relaySignal(@ConnectedSocket() client: RoomSocket, @MessageBody() body: unknown) {
    const parsed = signalSchema.safeParse(body);
    const user = client.data.user;
    if (!parsed.success || !user) return { ok: false, error: 'Invalid WebRTC signal.' };
    try {
      await this.assertRoomSession(client, parsed.data.roomId, user);
      const call = this.activeCalls.get(parsed.data.roomId);
      if (!call || call.id !== parsed.data.callId || !call.members.has(user.id) || !call.members.has(parsed.data.toUserId)) return { ok: false, error: 'The other participant is not in this call.' };
      const targets = await this.server.in(parsed.data.roomId).fetchSockets();
      const recipients = targets.filter((target) => (target.data as { user?: AuthUser }).user?.id === parsed.data.toUserId);
      if (!recipients.length) return { ok: false, error: 'The other participant disconnected.' };
      const signal = { callId: call.id, from: this.publicUser(user), ...(parsed.data.description ? { description: parsed.data.description } : {}), ...(parsed.data.candidate ? { candidate: parsed.data.candidate } : {}) };
      for (const target of recipients) this.server.to(target.id).emit('room.rtc.signal', signal);
      return { ok: true };
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'WebRTC signal could not be relayed.' }; }
  }

  private async assertRoomSession(client: RoomSocket, roomId: string, user: AuthUser) {
    await this.rooms.requireActiveMember(roomId, user.id);
    if (client.rooms.has(roomId)) return;
    await client.join(roomId);
    const roomIds = this.socketRoomIds.get(client.id) ?? new Set<string>();
    roomIds.add(roomId);
    this.socketRoomIds.set(client.id, roomIds);
    const participants = await this.participants(roomId);
    client.to(roomId).emit('room.participant.joined', { roomId, participant: this.publicUser(user), participants });
    const call = this.activeCalls.get(roomId);
    if (call && !call.members.has(user.id)) client.emit('room.call.incoming', this.callInvitation(call));
  }

  private async userHasRoomSocket(roomId: string, userId: string) {
    const sockets = await this.server.in(roomId).fetchSockets();
    return sockets.some((socket) => (socket.data as { user?: AuthUser }).user?.id === userId);
  }

  private removeCallMember(roomId: string, userId: string, reason: string) {
    const call = this.activeCalls.get(roomId);
    if (!call || !call.members.has(userId)) return;
    if (call.hostId === userId) {
      this.activeCalls.delete(roomId);
      this.server.to(roomId).emit('room.call.ended', { callId: call.id, reason });
      return;
    }
    call.members.delete(userId);
    this.server.to(roomId).emit('room.call.member.left', { callId: call.id, userId, participants: [...call.members.values()], reason });
  }

  private callInvitation(call: ActiveRoomCall) {
    return { roomId: call.roomId, callId: call.id, mode: call.mode, host: call.members.get(call.hostId) };
  }

  private publicUser(user: AuthUser): PublicUser { return { id: user.id, name: user.name, role: user.role }; }

  private async participants(roomId: string) {
    const sockets = await this.server.in(roomId).fetchSockets();
    return sockets.flatMap((socket) => {
      const user = (socket.data as { user?: AuthUser }).user;
      return user ? [this.publicUser(user)] : [];
    }).filter((user, index, rows) => rows.findIndex((item) => item.id === user.id) === index);
  }
}

function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
