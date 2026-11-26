import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StudyRoomsController } from './study-rooms.controller';
import { StudyRoomsGateway } from './study-rooms.gateway';
import { StudyRoomsService } from './study-rooms.service';

@Module({ imports: [AuthModule], controllers: [StudyRoomsController], providers: [StudyRoomsService, StudyRoomsGateway] })
export class StudyRoomsModule {}
