import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UploadedFile, UseGuards, UseInterceptors, Res, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../common/auth';
import { AiService, UploadedAudioFile } from './ai.service';
import { CourseDraftDto, ExplanationDto, LearningMediaDto, QuestionDraftDto, QuizAnswerExplanationDto, TeachBackDto, TutorChatDto, VoiceAgentChatDto, VoiceAgentSpeechDto } from './ai.dto';

@ApiTags('ai')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}
  @Post('course-drafts') @Roles('TEACHER') @Throttle({ default: { limit: 3, ttl: 60000 } }) generateCourse(@CurrentUser() user: AuthUser, @Body() dto: CourseDraftDto) { return this.ai.generateCourseDraft(user, dto); }
  @Post('chat') @Roles('STUDENT') @Throttle({ default: { limit: 12, ttl: 60000 } }) chat(@CurrentUser() user: AuthUser, @Body() dto: TutorChatDto) { return this.ai.chat(user, dto); }
  @Post('voice/stt-token') @Roles('STUDENT') @Throttle({ default: { limit: 12, ttl: 60000 } }) voiceSttToken() { return this.ai.createCartesiaSttToken(); }
  @Post('voice/transcribe') @Roles('STUDENT') @Throttle({ default: { limit: 8, ttl: 60000 } }) @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('audio', { limits: { fileSize: 25 * 1024 * 1024 } }))
  transcribeVoice(@UploadedFile() file?: UploadedAudioFile) {
    if (!file) throw new BadRequestException('Choose an audio recording first.');
    return this.ai.transcribeVoice(file);
  }
  @Post('voice/chat') @Roles('STUDENT') @Throttle({ default: { limit: 10, ttl: 60000 } }) voiceChat(@CurrentUser() user: AuthUser, @Body() dto: VoiceAgentChatDto) { return this.ai.voiceChat(user, dto); }
  @Post('voice/speak') @Roles('STUDENT') @Throttle({ default: { limit: 8, ttl: 60000 } }) @ApiProduces('audio/wav', 'audio/mpeg')
  async voiceSpeak(@Body() dto: VoiceAgentSpeechDto, @Res() response: Response) {
    const audio = await this.ai.voiceSpeak(dto.text);
    response.status(200).set({ 'Content-Type': audio.contentType, 'Content-Length': String(audio.bytes.byteLength), 'Cache-Control': 'no-store', 'Content-Disposition': 'inline; filename="edupilot-reply.mp3"' }).send(audio.bytes);
  }
  @Post('explanations') @Roles('STUDENT', 'TEACHER', 'ADMIN') @Throttle({ default: { limit: 10, ttl: 60000 } }) explain(@CurrentUser() user: AuthUser, @Body() dto: ExplanationDto) { return this.ai.explanation(user, dto); }
  @Post('quiz-answer-explanations') @Roles('STUDENT') @Throttle({ default: { limit: 3, ttl: 60000 } }) explainQuizAnswers(@CurrentUser() user: AuthUser, @Body() dto: QuizAnswerExplanationDto) { return this.ai.quizAnswerExplanations(user, dto.attemptId); }
  @Post('teach-back') @Roles('STUDENT') @Throttle({ default: { limit: 6, ttl: 60000 } }) teachBack(@CurrentUser() user: AuthUser, @Body() dto: TeachBackDto) { return this.ai.teachBack(user, dto); }
  @Post('question-drafts') @Roles('TEACHER', 'ADMIN') @Throttle({ default: { limit: 5, ttl: 60000 } }) questions(@CurrentUser() user: AuthUser, @Body() dto: QuestionDraftDto) { return this.ai.questionDrafts(user, dto); }
  @Post('learning-media') @Roles('STUDENT', 'TEACHER') @Throttle({ default: { limit: 2, ttl: 60000 } }) createLearningMedia(@CurrentUser() user: AuthUser, @Body() dto: LearningMediaDto) { return this.ai.createLearningMedia(user, dto); }
  @Get('learning-media') @Roles('STUDENT', 'TEACHER') listLearningMedia(@CurrentUser() user: AuthUser) { return this.ai.listLearningMedia(user); }
  @Get('learning-media/:id') @Roles('STUDENT', 'TEACHER') getLearningMedia(@CurrentUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string) { return this.ai.getLearningMedia(user, id); }
}
