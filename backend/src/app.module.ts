import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { HealthController } from './health/health.controller';
import { PrismaService } from './prisma/prisma.service';
import { PrismaModule } from './prisma/prisma.module';
import { CoursesModule } from './courses/courses.module';
import { LearningModule } from './learning/learning.module';
import { StudyRoomsModule } from './study-rooms/study-rooms.module';
import { AiModule } from './ai/ai.module';
import { AdminModule } from './admin/admin.module';
import { ProfileModule } from './profile/profile.module';

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]), JwtModule.register({}), PrismaModule, AuthModule, CoursesModule, LearningModule, StudyRoomsModule, AiModule, AdminModule, ProfileModule],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
  exports: [JwtModule],
})
export class AppModule {}
