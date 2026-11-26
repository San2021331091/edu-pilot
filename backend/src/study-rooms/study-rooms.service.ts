import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthUser } from '../common/auth';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStudyRoomDto, UpdateStudyRoomDto } from './study-rooms.dto';
import { z } from 'zod';

export const roomStateSchema = z.object({
  activityId: z.string().max(100).nullable(),
  notes: z.string().max(500).default(''),
}).strict();

export class RoomVersionConflict extends Error {}

@Injectable()
export class StudyRoomsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(user: AuthUser, input: CreateStudyRoomDto) {
    if (input.courseId) await this.assertCourseAccess(input.courseId, user);
    return this.prisma.$transaction(async (tx) => {
      const room = await tx.studyRoom.create({ data: { title: input.title, courseId: input.courseId, createdById: user.id, state: { activityId: null, notes: '' }, version: 1 } });
      await tx.studyRoomMembership.create({ data: { roomId: room.id, userId: user.id } });
      await tx.roomEvent.create({ data: { roomId: room.id, actorId: user.id, eventType: 'room.created', payload: { title: input.title }, version: 1 } });
      return room;
    });
  }

  async update(roomId: string, user: AuthUser, input: UpdateStudyRoomDto) {
    const room = await this.findRoom(roomId);
    if (!this.canManageRoom(room, user)) throw new ForbiddenException('Only the room owner or its course teacher can edit this room.');
    return this.prisma.studyRoom.update({ where: { id: roomId }, data: { title: input.title } });
  }

  async delete(roomId: string, user: AuthUser) {
    const room = await this.findRoom(roomId);
    if (!this.canManageRoom(room, user)) throw new ForbiddenException('Only the room owner or its course teacher can delete this room.');
    await this.prisma.studyRoom.delete({ where: { id: roomId } });
    return { success: true };
  }

  async list(user: AuthUser) {
    const where = user.role === 'ADMIN' ? {} : { OR: [{ createdById: user.id }, { memberships: { some: { userId: user.id, leftAt: null } } }] };
    return this.prisma.studyRoom.findMany({ where, orderBy: { updatedAt: 'desc' }, include: { course: { select: { id: true, title: true, teacherId: true } }, _count: { select: { memberships: true } } } });
  }

  async get(roomId: string, user: AuthUser) {
    const room = await this.findRoom(roomId);
    await this.assertCanView(room, user);
    const members = await this.prisma.studyRoomMembership.findMany({ where: { roomId, leftAt: null }, include: { user: { select: { id: true, name: true, role: true } } } });
    return { ...room, participants: members.map(({ user: member }) => member) };
  }

  async join(roomId: string, user: AuthUser) {
    const room = await this.findRoom(roomId);
    if (room.courseId) await this.assertCourseAccess(room.courseId, user);
    await this.prisma.studyRoomMembership.upsert({ where: { roomId_userId: { roomId, userId: user.id } }, create: { roomId, userId: user.id }, update: { joinedAt: new Date(), leftAt: null } });
    return this.get(roomId, user);
  }

  async leave(roomId: string, user: AuthUser) {
    const member = await this.prisma.studyRoomMembership.findUnique({ where: { roomId_userId: { roomId, userId: user.id } } });
    if (!member || member.leftAt) return { success: true };
    await this.prisma.studyRoomMembership.update({ where: { id: member.id }, data: { leftAt: new Date() } });
    return { success: true };
  }

  async events(roomId: string, user: AuthUser, afterVersion = 0) {
    const room = await this.findRoom(roomId);
    await this.assertCanView(room, user);
    return this.prisma.roomEvent.findMany({ where: { roomId, version: { gt: afterVersion } }, orderBy: { version: 'asc' }, take: 100 });
  }

  async messages(roomId: string, user: AuthUser) {
    const room = await this.findRoom(roomId);
    await this.assertCanView(room, user);
    const messages = await this.prisma.roomMessage.findMany({
      where: { roomId, type: 'TEXT' },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { author: { select: { id: true, name: true, role: true } } },
    });
    return messages.reverse();
  }

  async createMessage(roomId: string, userId: string, body: string) {
    await this.requireActiveMember(roomId, userId);
    return this.prisma.roomMessage.create({
      data: { roomId, authorId: userId, type: 'TEXT', body, metadata: {} },
      include: { author: { select: { id: true, name: true, role: true } } },
    });
  }

  async updateMessage(roomId: string, messageId: string, user: AuthUser, body: string) {
    await this.requireActiveMember(roomId, user.id);
    const message = await this.prisma.roomMessage.findFirst({ where: { id: messageId, roomId, type: 'TEXT' } });
    if (!message) throw new NotFoundException('Message not found.');
    if (message.authorId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only edit your own messages.');
    return this.prisma.roomMessage.update({ where: { id: messageId }, data: { body }, include: { author: { select: { id: true, name: true, role: true } } } });
  }

  async deleteMessage(roomId: string, messageId: string, user: AuthUser) {
    await this.requireActiveMember(roomId, user.id);
    const [room, message] = await Promise.all([
      this.findRoom(roomId),
      this.prisma.roomMessage.findFirst({ where: { id: messageId, roomId, type: 'TEXT' } }),
    ]);
    if (!message) throw new NotFoundException('Message not found.');
    const mayModerate = this.canManageRoom(room, user);
    if (message.authorId !== user.id && !mayModerate) throw new ForbiddenException('You can only delete your own messages.');
    await this.prisma.roomMessage.delete({ where: { id: messageId } });
    return { success: true, id: messageId };
  }

  async updateState(roomId: string, userId: string, expectedVersion: number, input: unknown) {
    const parsed = roomStateSchema.safeParse(input);
    if (!parsed.success) throw new ConflictException('Room state is invalid. Use an activityId and notes up to 500 characters.');
    await this.requireActiveMember(roomId, userId);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.studyRoom.updateMany({ where: { id: roomId, version: expectedVersion }, data: { state: parsed.data, version: { increment: 1 } } });
      if (updated.count !== 1) throw new RoomVersionConflict('Room state changed in another session. Sync the latest version and try again.');
      const room = await tx.studyRoom.findUniqueOrThrow({ where: { id: roomId }, select: { id: true, state: true, version: true, updatedAt: true } });
      const event = await tx.roomEvent.create({ data: { roomId, actorId: userId, eventType: 'room.state.updated', payload: parsed.data, version: room.version } });
      return { room, event };
    });
  }

  async requireActiveMember(roomId: string, userId: string) {
    const membership = await this.prisma.studyRoomMembership.findUnique({ where: { roomId_userId: { roomId, userId } }, select: { leftAt: true } });
    if (!membership || membership.leftAt) throw new ForbiddenException('Join this study room before sending updates.');
  }

  async findRoom(roomId: string) {
    const room = await this.prisma.studyRoom.findUnique({ where: { id: roomId }, include: { course: { select: { id: true, title: true, teacherId: true } } } });
    if (!room) throw new NotFoundException('Study room not found.');
    return room;
  }

  async canJoin(roomId: string, user: AuthUser) {
    const room = await this.findRoom(roomId);
    if (room.courseId) await this.assertCourseAccess(room.courseId, user);
    const membership = await this.prisma.studyRoomMembership.findUnique({ where: { roomId_userId: { roomId, userId: user.id } }, select: { leftAt: true } });
    if (!membership || membership.leftAt) throw new ForbiddenException('Join this study room before connecting.');
    return this.get(roomId, user);
  }

  private async assertCanView(room: Awaited<ReturnType<StudyRoomsService['findRoom']>>, user: AuthUser) {
    if (user.role === 'ADMIN' || room.createdById === user.id || (room.course?.teacherId === user.id)) return;
    await this.requireActiveMember(room.id, user.id);
  }

  private canManageRoom(room: Awaited<ReturnType<StudyRoomsService['findRoom']>>, user: AuthUser) {
    return user.role === 'ADMIN' || room.createdById === user.id || room.course?.teacherId === user.id;
  }

  private async assertCourseAccess(courseId: string, user: AuthUser) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId }, select: { id: true, teacherId: true, status: true } });
    if (!course) throw new NotFoundException('Course not found.');
    if (user.role === 'ADMIN' || (user.role === 'TEACHER' && course.teacherId === user.id)) return;
    if (user.role === 'STUDENT' && course.status === 'PUBLISHED') {
      const enrollment = await this.prisma.enrollment.findUnique({ where: { courseId_studentId: { courseId, studentId: user.id } }, select: { status: true } });
      if (enrollment?.status === 'ACTIVE') return;
    }
    throw new ForbiddenException('Enroll in this course before joining its study room.');
  }
}
