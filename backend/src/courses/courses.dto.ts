import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, Min, MinLength, ValidateNested } from 'class-validator';

export class CreateCourseDto {
  @IsString() @MinLength(3) title!: string;
  @IsString() @MinLength(10) description!: string;
}

export class UpdateCourseDto {
  @IsOptional() @IsString() @MinLength(3) title?: string;
  @IsOptional() @IsString() @MinLength(10) description?: string;
  @IsOptional() @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED']) status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
}

export class CreateTopicDto {
  @IsString() @MinLength(2) title!: string;
  @IsString() @MinLength(4) description!: string;
  @IsOptional() @IsInt() @Min(0) order = 0;
  @IsOptional() @IsInt() @Min(1) @Max(100) masteryThreshold = 70;
  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) prerequisiteTopicIds?: string[];
}

export class UpdateTopicDto {
  @IsOptional() @IsString() @MinLength(2) title?: string;
  @IsOptional() @IsString() @MinLength(4) description?: string;
  @IsOptional() @IsInt() @Min(0) order?: number;
  @IsOptional() @IsInt() @Min(1) @Max(100) masteryThreshold?: number;
}

export class CreateLessonDto {
  @IsString() @MinLength(2) title!: string;
  @IsString() @MinLength(10) content!: string;
  @IsInt() @Min(1) @Max(240) estimatedMinutes!: number;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) objectives?: string[];
  @IsOptional() @IsIn(['DRAFT', 'PUBLISHED']) status?: 'DRAFT' | 'PUBLISHED';
}

export class UpdateLessonDto {
  @IsOptional() @IsString() @MinLength(2) title?: string;
  @IsOptional() @IsString() @MinLength(10) content?: string;
  @IsOptional() @IsInt() @Min(1) @Max(240) estimatedMinutes?: number;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) objectives?: string[];
  @IsOptional() @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED']) status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
}

export class QuestionOptionDto {
  @IsString() @MinLength(1) id!: string;
  @IsString() @MinLength(1) text!: string;
}

export class CreateQuestionDto {
  @IsEnum(['SINGLE_CHOICE', 'MULTIPLE_CHOICE']) type!: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE';
  @IsString() @MinLength(4) prompt!: string;
  @IsArray() @ArrayMinSize(2) @ArrayMaxSize(8) @ValidateNested({ each: true }) @Type(() => QuestionOptionDto) options!: QuestionOptionDto[];
  @IsArray() @ArrayMinSize(1) @IsString({ each: true }) correctAnswer!: string[];
  @IsString() @MinLength(4) explanation!: string;
}

export class UpdateQuestionDto {
  @IsOptional() @IsEnum(['SINGLE_CHOICE', 'MULTIPLE_CHOICE']) type?: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE';
  @IsOptional() @IsString() @MinLength(4) prompt?: string;
  @IsOptional() @IsArray() @ArrayMinSize(2) @ArrayMaxSize(8) @ValidateNested({ each: true }) @Type(() => QuestionOptionDto) options?: QuestionOptionDto[];
  @IsOptional() @IsArray() @ArrayMinSize(1) @IsString({ each: true }) correctAnswer?: string[];
  @IsOptional() @IsString() @MinLength(4) explanation?: string;
}

export class CreateQuizDto {
  @IsString() @MinLength(3) title!: string;
  @IsOptional() @IsString() description = '';
  @IsOptional() @IsInt() @Min(1) @Max(10) maxAttempts = 3;
  @IsOptional() @IsInt() @Min(1) @Max(100) questionsPerAttempt?: number;
  @IsOptional() @IsBoolean() showExplanations = true;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsString({ each: true }) questionIds!: string[];
}

export class UpdateQuizDto {
  @IsOptional() @IsString() @MinLength(3) title?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsInt() @Min(1) @Max(10) maxAttempts?: number;
  @IsOptional() @IsInt() @Min(1) @Max(100) questionsPerAttempt?: number;
  @IsOptional() @IsBoolean() showExplanations?: boolean;
  @IsOptional() @IsBoolean() isPublished?: boolean;
  @IsOptional() @IsBoolean() isArchived?: boolean;
  @IsOptional() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsString({ each: true }) questionIds?: string[];
}
