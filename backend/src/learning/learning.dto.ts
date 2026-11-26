import { IsArray, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Max, Min, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class StartAttemptDto {
  @IsString() @MinLength(8) idempotencyKey!: string;
}

export class SubmittedAnswerDto {
  @IsUUID() questionId!: string;
  @IsArray() @IsString({ each: true }) answer!: string[];
  @IsOptional() @IsIn(['LOW', 'MEDIUM', 'HIGH']) confidenceLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
}

export class SubmitQuizDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => SubmittedAnswerDto) answers!: SubmittedAnswerDto[];
}

export class GeneratePlanDto {
  @IsOptional() @IsInt() @Min(5) @Max(240) availableMinutes?: number;
}

export class UpdatePlanItemDto {
  @IsIn(['ACCEPTED', 'DISMISSED', 'COMPLETED']) status!: 'ACCEPTED' | 'DISMISSED' | 'COMPLETED';
}

export class UpdatePreferencesDto {
  @IsOptional() @IsInt() @Min(5) @Max(240) availableStudyMinutes?: number;
  @IsOptional() @IsObject() learningPreferences?: Record<string, unknown>;
}
