import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../common/auth';
import { PaginationDto } from '../common/validation';
import { CoursesService } from './courses.service';
import { CreateCourseDto, CreateLessonDto, CreateQuestionDto, CreateQuizDto, CreateTopicDto, UpdateCourseDto, UpdateLessonDto, UpdateQuestionDto, UpdateQuizDto, UpdateTopicDto } from './courses.dto';

@ApiTags('courses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class CoursesController {
  constructor(private readonly courses: CoursesService) {}

  @Get('courses') list(@CurrentUser() user: AuthUser, @Query() query: PaginationDto) { return this.courses.list(user, query); }
  @Get('courses/:courseId') get(@Param('courseId') id: string, @CurrentUser() user: AuthUser) { return this.courses.get(id, user); }
  @Get('lessons/:lessonId') lessonDetail(@Param('lessonId') id: string, @CurrentUser() user: AuthUser) { return this.courses.getLesson(id, user); }
  @Post('courses') @Roles('TEACHER', 'ADMIN') create(@CurrentUser() user: AuthUser, @Body() dto: CreateCourseDto) { return this.courses.create(user, dto); }
  @Patch('courses/:courseId') @Roles('TEACHER', 'ADMIN') update(@Param('courseId') id: string, @CurrentUser() user: AuthUser, @Body() dto: UpdateCourseDto) { return this.courses.update(id, user, dto); }
  @Delete('courses/:courseId') @Roles('TEACHER', 'ADMIN') archive(@Param('courseId') id: string, @CurrentUser() user: AuthUser) { return this.courses.archive(id, user); }
  @Post('courses/:courseId/enroll') @Roles('STUDENT') enroll(@Param('courseId') id: string, @CurrentUser() user: AuthUser) { return this.courses.enroll(id, user); }
  @Post('courses/:courseId/topics') @Roles('TEACHER', 'ADMIN') topic(@Param('courseId') id: string, @CurrentUser() user: AuthUser, @Body() dto: CreateTopicDto) { return this.courses.createTopic(id, user, dto); }
  @Patch('topics/:topicId') @Roles('TEACHER', 'ADMIN') updateTopic(@Param('topicId') id: string, @CurrentUser() user: AuthUser, @Body() dto: UpdateTopicDto) { return this.courses.updateTopic(id, user, dto); }
  @Delete('topics/:topicId') @Roles('TEACHER', 'ADMIN') deleteTopic(@Param('topicId') id: string, @CurrentUser() user: AuthUser) { return this.courses.deleteTopic(id, user); }
  @Post('topics/:topicId/lessons') @Roles('TEACHER', 'ADMIN') lesson(@Param('topicId') id: string, @CurrentUser() user: AuthUser, @Body() dto: CreateLessonDto) { return this.courses.createLesson(id, user, dto); }
  @Patch('lessons/:lessonId') @Roles('TEACHER', 'ADMIN') updateLesson(@Param('lessonId') id: string, @CurrentUser() user: AuthUser, @Body() dto: UpdateLessonDto) { return this.courses.updateLesson(id, user, dto); }
  @Delete('lessons/:lessonId') @Roles('TEACHER', 'ADMIN') archiveLesson(@Param('lessonId') id: string, @CurrentUser() user: AuthUser) { return this.courses.archiveLesson(id, user); }
  @Post('topics/:topicId/questions') @Roles('TEACHER', 'ADMIN') question(@Param('topicId') id: string, @CurrentUser() user: AuthUser, @Body() dto: CreateQuestionDto) { return this.courses.createQuestion(id, user, dto); }
  @Patch('questions/:questionId') @Roles('TEACHER', 'ADMIN') updateQuestion(@Param('questionId') id: string, @CurrentUser() user: AuthUser, @Body() dto: UpdateQuestionDto) { return this.courses.updateQuestion(id, user, dto); }
  @Delete('questions/:questionId') @Roles('TEACHER', 'ADMIN') archiveQuestion(@Param('questionId') id: string, @CurrentUser() user: AuthUser) { return this.courses.archiveQuestion(id, user); }
  @Get('courses/:courseId/questions') @Roles('TEACHER', 'ADMIN') questions(@Param('courseId') id: string, @CurrentUser() user: AuthUser) { return this.courses.listQuestions(id, user); }
  @Post('courses/:courseId/quizzes') @Roles('TEACHER', 'ADMIN') quiz(@Param('courseId') id: string, @CurrentUser() user: AuthUser, @Body() dto: CreateQuizDto) { return this.courses.createQuiz(id, user, dto); }
  @Patch('quizzes/:quizId') @Roles('TEACHER', 'ADMIN') updateQuiz(@Param('quizId') id: string, @CurrentUser() user: AuthUser, @Body() dto: UpdateQuizDto) { return this.courses.updateQuiz(id, user, dto); }
  @Delete('quizzes/:quizId') @Roles('TEACHER', 'ADMIN') archiveQuiz(@Param('quizId') id: string, @CurrentUser() user: AuthUser) { return this.courses.archiveQuiz(id, user); }
  @Post('quizzes/:quizId/restore') @Roles('TEACHER', 'ADMIN') restoreQuiz(@Param('quizId') id: string, @CurrentUser() user: AuthUser) { return this.courses.restoreQuiz(id, user); }
  @Post('quizzes/:quizId/publish') @Roles('TEACHER', 'ADMIN') publishQuiz(@Param('quizId') id: string, @CurrentUser() user: AuthUser) { return this.courses.publishQuiz(id, user); }
  @Post('questions/:questionId/approve') @Roles('TEACHER', 'ADMIN') approveQuestion(@Param('questionId') id: string, @CurrentUser() user: AuthUser) { return this.courses.approveQuestion(id, user); }
}
