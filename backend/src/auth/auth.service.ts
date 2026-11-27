import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from '../common/validation';
import { AuthUser } from '../common/auth';
import { accessSecret, refreshSecret } from '../config/secrets';
import { Prisma } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import * as bcrypt from 'bcryptjs';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  async register(input: RegisterDto) {
    const email = input.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(input.password, 12);
    try {
      const shared = { name: input.name.trim(), email, passwordHash };
      return await this.prisma.user.create({
        data: input.role === 'TEACHER'
          ? { ...shared, role: 'TEACHER', teacherProfile: { create: {} } }
          : { ...shared, role: 'STUDENT', studentProfile: { create: {} } },
        select: { id: true, name: true, email: true, role: true, avatarUrl: true },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('An account with this email already exists.');
      throw error;
    }
  }

  async login(emailInput: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: emailInput.trim().toLowerCase() } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new UnauthorizedException('Email or password is incorrect.');
    const authUser: AuthUser = { id: user.id, name: user.name, email: user.email, role: user.role, avatarUrl: user.avatarUrl };
    const accessToken = await this.jwt.signAsync({ sub: user.id, name: user.name, email: user.email, role: user.role }, { secret: accessSecret(), expiresIn: 900 });
    const refreshToken = await this.jwt.signAsync({ sub: user.id, sid: randomUUID() }, { secret: refreshSecret(), expiresIn: 604800 });
    await this.prisma.refreshSession.create({ data: { userId: user.id, tokenHash: hashToken(refreshToken), expiresAt: new Date(Date.now() + 7 * 86400000) } });
    return { user: authUser, accessToken, refreshToken };
  }

  async refresh(token: string) {
    let payload: { sub: string };
    try { payload = await this.jwt.verifyAsync<{ sub: string }>(token, { secret: refreshSecret() }); }
    catch { throw new UnauthorizedException('Your session has expired. Sign in again.'); }
    const tokenHash = hashToken(token);
    const session = await this.prisma.refreshSession.findUnique({ where: { tokenHash }, include: { user: true } });
    if (!session || session.revokedAt || session.expiresAt < new Date() || session.userId !== payload.sub) {
      throw new UnauthorizedException('Your session has expired. Sign in again.');
    }
    const rotated = await this.prisma.refreshSession.updateMany({ where: { id: session.id, revokedAt: null, expiresAt: { gt: new Date() } }, data: { revokedAt: new Date() } });
    if (rotated.count !== 1) throw new UnauthorizedException('Your session has expired. Sign in again.');
    const user = session.user;
    const accessToken = await this.jwt.signAsync({ sub: user.id, name: user.name, email: user.email, role: user.role }, { secret: accessSecret(), expiresIn: 900 });
    const refreshToken = await this.jwt.signAsync({ sub: user.id, sid: randomUUID() }, { secret: refreshSecret(), expiresIn: 604800 });
    await this.prisma.refreshSession.create({ data: { userId: user.id, tokenHash: hashToken(refreshToken), expiresAt: new Date(Date.now() + 7 * 86400000) } });
    return { user: { id: user.id, name: user.name, email: user.email, role: user.role, avatarUrl: user.avatarUrl }, accessToken, refreshToken };
  }

  async logout(token?: string) {
    if (!token) return;
    await this.prisma.refreshSession.updateMany({ where: { tokenHash: hashToken(token), revokedAt: null }, data: { revokedAt: new Date() } });
  }
}
