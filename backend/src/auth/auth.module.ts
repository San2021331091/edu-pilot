import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { accessSecret } from '../config/secrets';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard, RolesGuard } from '../common/auth';
import { PrismaModule } from '../prisma/prisma.module';

@Module({ imports: [JwtModule.register({ secret: accessSecret() }), PrismaModule], controllers: [AuthController], providers: [AuthService, JwtAuthGuard, RolesGuard], exports: [AuthService, JwtAuthGuard, RolesGuard, JwtModule] })
export class AuthModule {}
