import { IsOptional, IsString, MinLength } from 'class-validator';

export class CreateStudyRoomDto {
  @IsString() @MinLength(3) title!: string;
  @IsOptional() @IsString() courseId?: string;
}

export class UpdateStudyRoomDto {
  @IsString() @MinLength(3) title!: string;
}

