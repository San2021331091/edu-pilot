import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../common/auth';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCourseDto, CreateLessonDto, CreateQuestionDto, CreateQuizDto, CreateTopicDto, UpdateCourseDto, UpdateLessonDto, UpdateQuestionDto, UpdateQuizDto, UpdateTopicDto } from './courses.dto';

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic() {
    return this.prisma.course.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { updatedAt: 'desc' },
      take: 20,
      select: {
        id: true,
        title: true,
        description: true,
        updatedAt: true,
        _count: { select: { enrollments: true, topics: true } },
      },
    });
  }

  async list(user: AuthUser, input: { page: number; limit: number; q?: string; sort?: string }) {
    const where: Prisma.CourseWhereInput = {
      ...(user.role === 'STUDENT' ? { status: 'PUBLISHED' as const } : user.role === 'TEACHER' ? { teacherId: user.id } : {}),
      ...(input.q?.trim() ? { OR: [{ title: { contains: input.q.trim(), mode: 'insensitive' } }, { description: { contains: input.q.trim(), mode: 'insensitive' } }] } : {}),
    };
    const [total, data] = await this.prisma.$transaction([
      this.prisma.course.count({ where }),
      this.prisma.course.findMany({ where, orderBy: input.sort === 'title' ? { title: 'asc' } : { updatedAt: 'desc' }, skip: (input.page - 1) * input.limit, take: input.limit, include: { teacher: { select: { id: true, name: true } }, _count: { select: { enrollments: true, topics: true } }, ...(user.role === 'STUDENT' ? { enrollments: { where: { studentId: user.id }, select: { id: true, status: true } } } : {}) } }),
    ]);
    return { data, page: input.page, limit: input.limit, total, pages: Math.ceil(total / input.limit) };
  }

  async get(courseId: string, user: AuthUser) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: { teacher: { select: { id: true, name: true } }, topics: { orderBy: { order: 'asc' }, include: { lessons: { where: user.role === 'STUDENT' ? { status: 'PUBLISHED' } : {}, orderBy: { createdAt: 'asc' }, select: { id: true, title: true, content: true, objectives: true, estimatedMinutes: true, status: true } }, prerequisites: { select: { prerequisiteTopicId: true } }, ...(user.role === 'STUDENT' ? { mastery: { where: { studentId: user.id }, select: { masteryScore: true, recentAccuracy: true, evidenceCount: true } } } : {}) } }, quizzes: { where: user.role === 'STUDENT' ? { isPublished: true, isArchived: false } : {}, select: { id: true, title: true, description: true, isPublished: true, isArchived: true, maxAttempts: true, questionsPerAttempt: true, _count: { select: { quizQuestions: true } } }, orderBy: { createdAt: 'desc' } } },
    });
    if (!course) throw new NotFoundException('Course not found.');
    if (user.role === 'STUDENT' && course.status !== 'PUBLISHED') throw new NotFoundException('Course not found.');
    if (user.role === 'STUDENT') {
      const enrollment = await this.prisma.enrollment.findUnique({ where: { courseId_studentId: { courseId, studentId: user.id } }, select: { status: true } });
      if (enrollment?.status !== 'ACTIVE') throw new ForbiddenException('Enroll in this course before opening course materials.');
    }
    if (user.role === 'TEACHER' && course.teacherId !== user.id) throw new ForbiddenException('You can only view your own courses.');
    return course;
  }

  async getLesson(lessonId: string, user: AuthUser) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId }, include: { topic: { include: { course: { select: { id: true, title: true, status: true, teacherId: true } } } } } });
    if (!lesson || (user.role === 'STUDENT' && lesson.status !== 'PUBLISHED')) throw new NotFoundException('Lesson not found.');
    if (user.role === 'STUDENT') {
      const enrollment = await this.prisma.enrollment.findUnique({ where: { courseId_studentId: { courseId: lesson.topic.course.id, studentId: user.id } }, select: { status: true } });
      if (enrollment?.status !== 'ACTIVE') throw new ForbiddenException('Enroll in this course before opening lessons.');
    } else if (user.role === 'TEACHER' && lesson.topic.course.teacherId !== user.id) throw new ForbiddenException('You can only view your own course content.');
    return { id: lesson.id, title: lesson.title, content: lesson.content, objectives: lesson.objectives, estimatedMinutes: lesson.estimatedMinutes, topic: { id: lesson.topic.id, title: lesson.topic.title, description: lesson.topic.description }, course: { id: lesson.topic.course.id, title: lesson.topic.course.title } };
  }

  async create(user: AuthUser, input: CreateCourseDto) {
    return this.prisma.course.create({ data: { ...input, teacherId: user.id } });
  }

  async update(courseId: string, user: AuthUser, input: UpdateCourseDto) {
    const course = await this.requireOwner(courseId, user);
    if (input.status === 'PUBLISHED' && course) {
      return this.prisma.$transaction(async (tx) => {
        const updated = await tx.course.update({ where: { id: courseId }, data: input });
        await tx.auditLog.create({ data: { actorId: user.id, action: 'course.published', resourceType: 'Course', resourceId: courseId, metadata: { title: updated.title } } });
        return updated;
      });
    }
    return this.prisma.course.update({ where: { id: courseId }, data: input });
  }

  async archive(courseId: string, user: AuthUser) {
    await this.requireOwner(courseId, user);
    return this.prisma.course.update({ where: { id: courseId }, data: { status: 'ARCHIVED' } });
  }

  async enroll(courseId: string, user: AuthUser) {
    const course = await this.prisma.course.findFirst({ where: { id: courseId, status: 'PUBLISHED' }, select: { id: true } });
    if (!course) throw new NotFoundException('Published course not found.');
    return this.prisma.enrollment.upsert({ where: { courseId_studentId: { courseId, studentId: user.id } }, create: { courseId, studentId: user.id }, update: { status: 'ACTIVE' }, select: { id: true, courseId: true, status: true, enrolledAt: true } });
  }

  async createTopic(courseId: string, user: AuthUser, input: CreateTopicDto) {
    await this.requireOwner(courseId, user);
    const prerequisiteIds = [...new Set(input.prerequisiteTopicIds ?? [])];
    if (prerequisiteIds.length) {
      const prerequisites = await this.prisma.topic.findMany({ where: { id: { in: prerequisiteIds }, courseId }, select: { id: true } });
      if (prerequisites.length !== prerequisiteIds.length) throw new ForbiddenException('Prerequisites must belong to this course.');
    }
    return this.prisma.topic.create({ data: { courseId, title: input.title, description: input.description, order: input.order, masteryThreshold: input.masteryThreshold, prerequisites: { create: prerequisiteIds.map((prerequisiteTopicId) => ({ prerequisiteTopicId })) } }, include: { prerequisites: true } });
  }

  async updateTopic(topicId: string, user: AuthUser, input: UpdateTopicDto) {
    const topic = await this.prisma.topic.findUnique({ where: { id: topicId }, include: { course: { select: { teacherId: true } } } });
    if (!topic) throw new NotFoundException('Topic not found.');
    if (topic.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only edit your own course content.');
    return this.prisma.topic.update({ where: { id: topicId }, data: input });
  }

  async deleteTopic(topicId: string, user: AuthUser) {
    const topic = await this.prisma.topic.findUnique({ where: { id: topicId }, include: { course: { select: { teacherId: true } } } });
    if (!topic) throw new NotFoundException('Topic not found.');
    if (topic.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only edit your own course content.');
    const [masteryCount, planItemCount, usedQuestionCount] = await Promise.all([
      this.prisma.topicMastery.count({ where: { topicId } }),
      this.prisma.studyPlanItem.count({ where: { topicId } }),
      this.prisma.question.count({ where: { topicId, OR: [{ quizQuestions: { some: {} } }, { attemptSelections: { some: {} } }, { answers: { some: {} } }] } }),
    ]);
    if (masteryCount || planItemCount || usedQuestionCount) throw new ConflictException('This topic has student progress or quiz history, so it cannot be deleted. Edit it or archive its lessons instead.');
    await this.prisma.topic.delete({ where: { id: topicId } });
    return { success: true };
  }

  async createLesson(topicId: string, user: AuthUser, input: CreateLessonDto) {
    const topic = await this.prisma.topic.findUnique({ where: { id: topicId }, include: { course: { select: { teacherId: true } } } });
    if (!topic) throw new NotFoundException('Topic not found.');
    if (topic.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only edit your own course content.');
    return this.prisma.lesson.create({ data: { topicId, title: input.title, content: input.content, estimatedMinutes: input.estimatedMinutes, objectives: input.objectives ?? [], status: input.status ?? 'DRAFT' } });
  }

  async updateLesson(lessonId: string, user: AuthUser, input: UpdateLessonDto) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId }, include: { topic: { include: { course: { select: { teacherId: true } } } } } });
    if (!lesson) throw new NotFoundException('Lesson not found.');
    if (lesson.topic.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only edit your own course content.');
    return this.prisma.lesson.update({ where: { id: lessonId }, data: { ...input, ...(input.objectives ? { objectives: input.objectives } : {}) } });
  }

  async archiveLesson(lessonId: string, user: AuthUser) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId }, include: { topic: { include: { course: { select: { teacherId: true } } } } } });
    if (!lesson) throw new NotFoundException('Lesson not found.');
    if (lesson.topic.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only edit your own course content.');
    return this.prisma.lesson.update({ where: { id: lessonId }, data: { status: 'ARCHIVED' } });
  }

  async createQuestion(topicId: string, user: AuthUser, input: CreateQuestionDto) {
    const topic = await this.prisma.topic.findUnique({ where: { id: topicId }, include: { course: { select: { teacherId: true } } } });
    if (!topic) throw new NotFoundException('Topic not found.');
    if (topic.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only edit your own course content.');
    const optionIds = input.options.map((option) => option.id);
    if (new Set(optionIds).size !== optionIds.length || input.correctAnswer.some((answer) => !optionIds.includes(answer)) || (input.type === 'SINGLE_CHOICE' && input.correctAnswer.length !== 1)) {
      throw new BadRequestException('Answer keys must reference valid, unique options.');
    }
    return this.prisma.question.create({ data: { topicId, createdById: user.id, type: input.type, prompt: input.prompt, options: input.options as unknown as Prisma.InputJsonValue, correctAnswer: input.correctAnswer, explanation: input.explanation, status: 'PUBLISHED' }, select: { id: true, topicId: true, type: true, prompt: true, options: true, explanation: true, status: true } });
  }

  async listQuestions(courseId: string, user: AuthUser) {
    await this.requireOwner(courseId, user);
    return this.prisma.question.findMany({ where: { topic: { courseId } }, orderBy: { topic: { order: 'asc' } }, select: { id: true, topicId: true, type: true, prompt: true, options: true, correctAnswer: true, explanation: true, status: true, isAiGenerated: true } });
  }

  async updateQuestion(questionId: string, user: AuthUser, input: UpdateQuestionDto) {
    const question = await this.prisma.question.findUnique({ where: { id: questionId }, include: { topic: { include: { course: { select: { teacherId: true } } } } } });
    if (!question) throw new NotFoundException('Question not found.');
    if (question.topic.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only edit your own course content.');
    if (await this.prisma.quizAnswer.count({ where: { questionId } }) || await this.prisma.quizAttemptQuestion.count({ where: { questionId } })) throw new ConflictException('This question has quiz history and can no longer be edited.');
    const options = input.options ?? question.options as unknown as Array<{ id: string; text: string }>;
    const correctAnswer = input.correctAnswer ?? question.correctAnswer as unknown as string[];
    const type = input.type ?? question.type;
    const optionIds = options.map((option) => option.id);
    if (new Set(optionIds).size !== optionIds.length || correctAnswer.some((answer) => !optionIds.includes(answer)) || new Set(correctAnswer).size !== correctAnswer.length || (type === 'SINGLE_CHOICE' && correctAnswer.length !== 1)) throw new BadRequestException('Answer keys must reference valid, unique options.');
    return this.prisma.question.update({ where: { id: questionId }, data: { ...input, options: options as unknown as Prisma.InputJsonValue, correctAnswer: correctAnswer as unknown as Prisma.InputJsonValue } });
  }

  async archiveQuestion(questionId: string, user: AuthUser) {
    const question = await this.prisma.question.findUnique({ where: { id: questionId }, include: { topic: { include: { course: { select: { teacherId: true } } } } } });
    if (!question) throw new NotFoundException('Question not found.');
    if (question.topic.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only edit your own course content.');
    return this.prisma.question.update({ where: { id: questionId }, data: { status: 'ARCHIVED' } });
  }

  async createQuiz(courseId: string, user: AuthUser, input: CreateQuizDto) {
    await this.requireOwner(courseId, user);
    const questionIds = [...new Set(input.questionIds)];
    if (questionIds.length !== input.questionIds.length) throw new ForbiddenException('A question may only appear once in a quiz.');
    const questions = await this.prisma.question.findMany({ where: { id: { in: questionIds }, status: 'PUBLISHED', topic: { courseId } }, select: { id: true, isAiGenerated: true } });
    if (questions.length !== questionIds.length) throw new ForbiddenException('All quiz questions must be published questions from this course.');
    if (questions.some((question) => !question.isAiGenerated)) throw new BadRequestException('New quizzes use AI-generated questions that a teacher has approved. Generate and approve questions in the question bank first.');
    const questionsPerAttempt = input.questionsPerAttempt ?? questionIds.length;
    if (questionsPerAttempt > questionIds.length) throw new BadRequestException('Questions per attempt cannot exceed the selected AI question pool.');
    return this.prisma.quiz.create({ data: { courseId, title: input.title, description: input.description, maxAttempts: input.maxAttempts, questionsPerAttempt, showExplanations: input.showExplanations, quizQuestions: { create: questionIds.map((questionId, order) => ({ questionId, order })) } }, include: { _count: { select: { quizQuestions: true } } } });
  }

  async publishQuiz(quizId: string, user: AuthUser) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id: quizId }, include: { course: { select: { teacherId: true } } } });
    if (!quiz) throw new NotFoundException('Quiz not found.');
    if (quiz.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only publish quizzes for your own courses.');
    if (quiz.isArchived) throw new ConflictException('Restore this quiz before publishing it.');
    return this.prisma.quiz.update({ where: { id: quizId }, data: { isPublished: true } });
  }

  async updateQuiz(quizId: string, user: AuthUser, input: UpdateQuizDto) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id: quizId }, include: { course: { select: { id: true, teacherId: true } }, _count: { select: { attempts: true, quizQuestions: true } } } });
    if (!quiz) throw new NotFoundException('Quiz not found.');
    if (quiz.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only manage quizzes for your own courses.');
    if (input.isPublished && (quiz.isArchived || input.isArchived)) throw new ConflictException('Restore this quiz before publishing it.');
    if (input.questionIds && quiz._count.attempts > 0) throw new ConflictException('The question pool cannot be changed after students have started this quiz.');
    const questionIds = input.questionIds ? [...new Set(input.questionIds)] : undefined;
    if (questionIds && questionIds.length !== input.questionIds?.length) throw new BadRequestException('A question may only appear once in a quiz.');
    if (questionIds) {
      const valid = await this.prisma.question.findMany({ where: { id: { in: questionIds }, topic: { courseId: quiz.course.id }, status: 'PUBLISHED', isAiGenerated: true }, select: { id: true } });
      if (valid.length !== questionIds.length) throw new BadRequestException('The quiz pool must contain published AI questions from this course.');
    }
    const poolSize = questionIds?.length ?? await this.prisma.quizQuestion.count({ where: { quizId, question: { status: 'PUBLISHED' } } });
    const questionsPerAttempt = input.questionsPerAttempt ?? quiz.questionsPerAttempt ?? poolSize;
    if (questionsPerAttempt > poolSize) throw new BadRequestException('Questions per attempt cannot exceed the quiz question pool.');
    return this.prisma.$transaction(async (tx) => {
      if (questionIds) {
        await tx.quizQuestion.deleteMany({ where: { quizId } });
        await tx.quizQuestion.createMany({ data: questionIds.map((questionId, order) => ({ quizId, questionId, order })) });
      }
      return tx.quiz.update({ where: { id: quizId }, data: { ...input, questionsPerAttempt, ...(input.isArchived ? { isPublished: false } : {}), ...(input.isArchived === false ? { isPublished: false } : {}) } });
    });
  }

  async archiveQuiz(quizId: string, user: AuthUser) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id: quizId }, include: { course: { select: { teacherId: true } } } });
    if (!quiz) throw new NotFoundException('Quiz not found.');
    if (quiz.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only manage quizzes for your own courses.');
    return this.prisma.quiz.update({ where: { id: quizId }, data: { isPublished: false, isArchived: true } });
  }

  async restoreQuiz(quizId: string, user: AuthUser) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id: quizId }, include: { course: { select: { teacherId: true } } } });
    if (!quiz) throw new NotFoundException('Quiz not found.');
    if (quiz.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only manage quizzes for your own courses.');
    return this.prisma.quiz.update({ where: { id: quizId }, data: { isArchived: false, isPublished: false } });
  }

  async approveQuestion(questionId: string, user: AuthUser) {
    const question = await this.prisma.question.findUnique({ where: { id: questionId }, include: { topic: { include: { course: { select: { id: true, title: true, teacherId: true } } } } } });
    if (!question) throw new NotFoundException('Question not found.');
    if (question.topic.course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('Only the course owner can approve this question.');
    if (question.status !== 'DRAFT') throw new ConflictException('Only draft questions need approval.');
    return this.prisma.$transaction(async (tx) => {
      const published = await tx.question.update({ where: { id: questionId }, data: { status: 'PUBLISHED' }, select: { id: true, topicId: true, type: true, prompt: true, options: true, explanation: true, status: true, isAiGenerated: true } });
      await tx.auditLog.create({ data: { actorId: user.id, action: question.isAiGenerated ? 'question.ai_approved' : 'question.published', resourceType: 'Question', resourceId: questionId, metadata: { courseId: question.topic.course.id, courseTitle: question.topic.course.title } } });
      return published;
    });
  }

  async requireOwner(courseId: string, user: AuthUser) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId }, select: { id: true, teacherId: true } });
    if (!course) throw new NotFoundException('Course not found.');
    if (course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only manage your own courses.');
    return course;
  }
}
