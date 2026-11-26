import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../common/auth';
import { PaginationDto } from '../common/validation';
import { AdminUsersQueryDto, UpdateRoleDto } from './admin.dto';
import { AdminService } from './admin.service';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}
  @Get('users') users(@Query() query: AdminUsersQueryDto) { return this.admin.users(query); }
  @Patch('users/:userId/role') changeRole(@CurrentUser() actor: AuthUser, @Param('userId') userId: string, @Body() dto: UpdateRoleDto) { return this.admin.changeRole(actor, userId, dto.role); }
  @Get('audit-logs') logs(@Query() query: PaginationDto) { return this.admin.auditLogs(query); }
}
