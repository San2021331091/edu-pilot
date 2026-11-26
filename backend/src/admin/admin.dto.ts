import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaginationDto } from '../common/validation';

export class UpdateRoleDto {
  @IsIn(['STUDENT', 'TEACHER', 'ADMIN']) role!: 'STUDENT' | 'TEACHER' | 'ADMIN';
}

export class AdminUsersQueryDto extends PaginationDto {
  @IsOptional() @IsString() @IsIn(['STUDENT', 'TEACHER', 'ADMIN']) role?: string;
}
