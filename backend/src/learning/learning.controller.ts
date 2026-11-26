import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../common/auth';
import { GeneratePlanDto, StartAttemptDto, SubmitQuizDto, UpdatePlanItemDto, UpdatePreferencesDto } from './learning.dto';
import { LearningService } from './learning.service';

@ApiTags('learning')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class LearningController {
  constructor(private readonly learning: LearningService) {}

  @Get('quizzes/:quizId') @Roles('STUDENT', 'TEACHER', 'ADMIN') quiz(@Param('quizId') id: string, @CurrentUser() user: AuthUser) { return this.learning.getQuiz(id, user); }
  @Post('quizzes/:quizId/attempts') @Roles('STUDENT') start(@Param('quizId') id: string, @CurrentUser() user: AuthUser, @Body() dto: StartAttemptDto) { return this.learning.startAttempt(id, user, dto.idempotencyKey); }
  @Post('attempts/:attemptId/submit') @Roles('STUDENT') submit(@Param('attemptId') id: string, @CurrentUser() user: AuthUser, @Body() dto: SubmitQuizDto) { return this.learning.submitAttempt(id, user, dto.answers); }
  @Get('attempts/:attemptId/result') @Roles('STUDENT') result(@Param('attemptId') id: string, @CurrentUser() user: AuthUser) { return this.learning.result(id, user); }
  @Get('students/me/analytics') @Roles('STUDENT') analytics(@CurrentUser() user: AuthUser) { return this.learning.analytics(user); }
  @Get('students/me/mastery') @Roles('STUDENT') mastery(@CurrentUser() user: AuthUser) { return this.learning.mastery(user); }
  @Patch('students/me/preferences') @Roles('STUDENT') preferences(@CurrentUser() user: AuthUser, @Body() dto: UpdatePreferencesDto) { return this.learning.updatePreferences(user, dto); }
  @Post('students/me/study-plans/generate') @Roles('STUDENT') plan(@CurrentUser() user: AuthUser, @Body() dto: GeneratePlanDto) { return this.learning.generatePlan(user, dto); }
  @Get('students/me/study-plans/current') @Roles('STUDENT') currentPlan(@CurrentUser() user: AuthUser) { return this.learning.currentPlan(user.id); }
  @Patch('study-plan-items/:itemId/status') @Roles('STUDENT') planStatus(@Param('itemId') id: string, @CurrentUser() user: AuthUser, @Body() dto: UpdatePlanItemDto) { return this.learning.updatePlanItem(id, user, dto.status); }
  @Get('courses/:courseId/analytics') @Roles('TEACHER', 'ADMIN') courseAnalytics(@Param('courseId') id: string, @CurrentUser() user: AuthUser) { return this.learning.courseAnalytics(id, user); }
}
