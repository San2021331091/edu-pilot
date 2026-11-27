import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthUser } from '../common/auth';
import { PaginationDto } from '../common/validation';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async users(query: PaginationDto & { role?: string }) {
    const where = {
      ...(query.q?.trim() ? { OR: [{ name: { contains: query.q.trim(), mode: 'insensitive' as const } }, { email: { contains: query.q.trim(), mode: 'insensitive' as const } }] } : {}),
      ...(query.role && ['STUDENT', 'TEACHER', 'ADMIN'].includes(query.role) ? { role: query.role as 'STUDENT' | 'TEACHER' | 'ADMIN' } : {}),
    };
    const [total, data] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({ where, select: { id: true, name: true, email: true, role: true, avatarUrl: true, createdAt: true, updatedAt: true }, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit }),
    ]);
    return { data, page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) };
  }

  async changeRole(actor: AuthUser, userId: string, role: 'STUDENT' | 'TEACHER' | 'ADMIN') {
    if (actor.id === userId) throw new BadRequestException('Use another administrator account to change your own role.');
    const target = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
    if (!target) throw new NotFoundException('User not found.');
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({ where: { id: userId }, data: { role }, select: { id: true, name: true, email: true, role: true, avatarUrl: true } });
      if (role === 'TEACHER') await tx.teacherProfile.upsert({ where: { userId }, create: { userId }, update: {} });
      if (role === 'STUDENT') await tx.studentProfile.upsert({ where: { userId }, create: { userId }, update: {} });
      await tx.auditLog.create({ data: { actorId: actor.id, action: 'user.role_changed', resourceType: 'User', resourceId: userId, metadata: { previousRole: target.role, nextRole: role } } });
      return user;
    });
  }

  async auditLogs(query: PaginationDto) {
    const [total, data] = await this.prisma.$transaction([
      this.prisma.auditLog.count(),
      this.prisma.auditLog.findMany({ include: { actor: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit }),
    ]);
    return { data, page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) };
  }
}
