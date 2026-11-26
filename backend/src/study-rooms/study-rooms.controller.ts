import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, JwtAuthGuard, RolesGuard } from '../common/auth';
import { CreateStudyRoomDto, UpdateStudyRoomDto } from './study-rooms.dto';
import { StudyRoomsService } from './study-rooms.service';
import { StudyRoomsGateway } from './study-rooms.gateway';

@ApiTags('study-rooms')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('study-rooms')
export class StudyRoomsController {
  constructor(private readonly rooms: StudyRoomsService, private readonly gateway: StudyRoomsGateway) {}
  @Post() create(@CurrentUser() user: AuthUser, @Body() dto: CreateStudyRoomDto) { return this.rooms.create(user, dto); }
  @Patch(':roomId') update(@Param('roomId') id: string, @CurrentUser() user: AuthUser, @Body() dto: UpdateStudyRoomDto) { return this.rooms.update(id, user, dto); }
  @Delete(':roomId') async delete(@Param('roomId') id: string, @CurrentUser() user: AuthUser) { const result = await this.rooms.delete(id, user); await this.gateway.closeDeletedRoom(id); return result; }
  @Get() list(@CurrentUser() user: AuthUser) { return this.rooms.list(user); }
  @Get(':roomId') get(@Param('roomId') id: string, @CurrentUser() user: AuthUser) { return this.rooms.get(id, user); }
  @Post(':roomId/join') join(@Param('roomId') id: string, @CurrentUser() user: AuthUser) { return this.rooms.join(id, user); }
  @Post(':roomId/leave') leave(@Param('roomId') id: string, @CurrentUser() user: AuthUser) { return this.rooms.leave(id, user); }
  @Get(':roomId/messages') messages(@Param('roomId') id: string, @CurrentUser() user: AuthUser) { return this.rooms.messages(id, user); }
  @Get(':roomId/events') events(@Param('roomId') id: string, @CurrentUser() user: AuthUser, @Query('afterVersion') after?: string) { return this.rooms.events(id, user, Number.isFinite(Number(after)) ? Number(after) : 0); }
}
