import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../common/auth';
import { AiService } from './ai.service';
import { CourseDraftDto, ExplanationDto, QuestionDraftDto, QuizAnswerExplanationDto, TeachBackDto, TutorChatDto } from './ai.dto';

@ApiTags('ai')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}
  @Post('course-drafts') @Roles('TEACHER') @Throttle({ default: { limit: 3, ttl: 60000 } }) generateCourse(@CurrentUser() user: AuthUser, @Body() dto: CourseDraftDto) { return this.ai.generateCourseDraft(user, dto); }
  @Post('chat') @Roles('STUDENT') @Throttle({ default: { limit: 12, ttl: 60000 } }) chat(@CurrentUser() user: AuthUser, @Body() dto: TutorChatDto) { return this.ai.chat(user, dto); }
  @Post('explanations') @Roles('STUDENT', 'TEACHER', 'ADMIN') @Throttle({ default: { limit: 10, ttl: 60000 } }) explain(@CurrentUser() user: AuthUser, @Body() dto: ExplanationDto) { return this.ai.explanation(user, dto); }
  @Post('quiz-answer-explanations') @Roles('STUDENT') @Throttle({ default: { limit: 3, ttl: 60000 } }) explainQuizAnswers(@CurrentUser() user: AuthUser, @Body() dto: QuizAnswerExplanationDto) { return this.ai.quizAnswerExplanations(user, dto.attemptId); }
  @Post('teach-back') @Roles('STUDENT') @Throttle({ default: { limit: 6, ttl: 60000 } }) teachBack(@CurrentUser() user: AuthUser, @Body() dto: TeachBackDto) { return this.ai.teachBack(user, dto); }
  @Post('question-drafts') @Roles('TEACHER', 'ADMIN') @Throttle({ default: { limit: 5, ttl: 60000 } }) questions(@CurrentUser() user: AuthUser, @Body() dto: QuestionDraftDto) { return this.ai.questionDrafts(user, dto); }
}
