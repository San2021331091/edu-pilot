import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';

export class TutorHistoryDto {
  @IsIn(['user', 'assistant']) role!: 'user' | 'assistant';
  @IsString() @MinLength(1) @MaxLength(2000) content!: string;
}

export class TutorChatDto {
  @IsOptional() @IsUUID() courseId?: string;
  @IsOptional() @IsUUID() lessonId?: string;
  @IsString() @MinLength(1) @MaxLength(1500) message!: string;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => TutorHistoryDto) history?: TutorHistoryDto[];
}

export class VoiceAgentHistoryDto {
  @IsIn(['user', 'assistant']) role!: 'user' | 'assistant';
  @IsString() @MinLength(1) @MaxLength(1200) content!: string;
}

export class VoiceAgentChatDto {
  @IsString() @MinLength(1) @MaxLength(1200) message!: string;
  @IsOptional() @IsArray() @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => VoiceAgentHistoryDto) history?: VoiceAgentHistoryDto[];
}

export class VoiceAgentSpeechDto {
  @IsString() @MinLength(1) @MaxLength(1200) text!: string;
}

export class CourseDraftDto {
  @IsString() @MinLength(3) @MaxLength(100) title!: string;
  @IsString() @MinLength(10) @MaxLength(1000) description!: string;
  @IsIn(['beginner', 'intermediate', 'advanced']) difficulty: 'beginner' | 'intermediate' | 'advanced' = 'intermediate';
  @IsInt() @Min(2) @Max(4) topicCount = 3;
  @IsInt() @Min(1) @Max(2) lessonsPerTopic = 1;
}

export class ExplanationDto {
  @IsUUID() topicId!: string;
  @IsOptional() @IsUUID() lessonId?: string;
  @IsOptional() @IsIn(['beginner', 'intermediate', 'advanced']) readingLevel?: 'beginner' | 'intermediate' | 'advanced';
}

export class QuestionDraftDto {
  @IsUUID() lessonId!: string;
  @IsOptional() @IsInt() @Min(1) @Max(5) count = 3;
  @IsOptional() @IsIn(['beginner', 'intermediate', 'advanced']) difficulty?: 'beginner' | 'intermediate' | 'advanced';
}

export class QuizAnswerExplanationDto {
  @IsUUID() attemptId!: string;
}

export class TeachBackDto {
  @IsUUID() lessonId!: string;
  @IsString() @MinLength(20) @MaxLength(1800) explanation!: string;
}

export class LearningMediaDto {
  @IsUUID() lessonId!: string;
  @IsIn(['IMAGE', 'VIDEO']) type!: 'IMAGE' | 'VIDEO';
  @IsIn(['CONCEPT_DIAGRAM', 'WORKED_EXAMPLE', 'REAL_WORLD_APPLICATION']) purpose!: 'CONCEPT_DIAGRAM' | 'WORKED_EXAMPLE' | 'REAL_WORLD_APPLICATION';
}
