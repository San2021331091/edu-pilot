import { ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AuthUser } from '../common/auth';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { rankActivities, ActivityCandidate } from '../recommendations/decision-engine';
import { GeneratePlanDto, SubmittedAnswerDto } from './learning.dto';
import { randomInt } from 'node:crypto';

const publicQuestion = (question: { id: string; type: string; prompt: string; options: unknown }, points: number) => ({ id: question.id, type: question.type, prompt: question.prompt, options: question.options, points });

function chooseRandom<T>(items: T[], count: number) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, count);
}

@Injectable()
export class LearningService {
  private readonly logger = new Logger(LearningService.name);
  constructor(private readonly prisma: PrismaService) {}

  async getQuiz(quizId: string, user: AuthUser) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id: quizId }, include: { course: { select: { id: true, title: true, teacherId: true } }, quizQuestions: { where: { question: { status: 'PUBLISHED' } }, select: { questionId: true } } } });
    if (!quiz || !quiz.isPublished || quiz.isArchived) throw new NotFoundException('Published quiz not found.');
    await this.assertCourseAccess(quiz.course.id, quiz.course.teacherId, user);
    return { id: quiz.id, title: quiz.title, description: quiz.description, course: quiz.course.title, maxAttempts: quiz.maxAttempts, questionCount: Math.min(quiz.questionsPerAttempt ?? quiz.quizQuestions.length, quiz.quizQuestions.length), randomized: quiz.questionsPerAttempt !== null, questions: [] };
  }

  async startAttempt(quizId: string, user: AuthUser, idempotencyKey: string) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id: quizId }, include: { course: { select: { id: true, teacherId: true } }, quizQuestions: { where: { question: { status: 'PUBLISHED' } }, orderBy: { order: 'asc' }, include: { question: { select: { id: true, type: true, prompt: true, options: true } } } } } });
    if (!quiz || !quiz.isPublished || quiz.isArchived) throw new NotFoundException('Published quiz not found.');
    await this.assertCourseAccess(quiz.course.id, quiz.course.teacherId, user);
    const existing = await this.prisma.quizAttempt.findUnique({ where: { studentId_idempotencyKey: { studentId: user.id, idempotencyKey } } });
    if (existing) {
      if (existing.quizId !== quizId) throw new ConflictException('This idempotency key was already used for another quiz.');
      if (existing.status === 'SUBMITTED') throw new ConflictException('This attempt has already been submitted.');
      const assigned = await this.prisma.quizAttemptQuestion.findMany({ where: { attemptId: existing.id }, orderBy: { order: 'asc' }, include: { question: { select: { id: true, type: true, prompt: true, options: true } } } });
      const selection = assigned.length ? assigned : quiz.quizQuestions;
      const expiresAt = new Date(existing.startedAt.getTime() + selection.length * 60_000);
      return { id: existing.id, status: existing.status, startedAt: existing.startedAt, expiresAt, questions: selection.map((item) => publicQuestion(item.question, item.points)) };
    }
    const submittedCount = await this.prisma.quizAttempt.count({ where: { quizId, studentId: user.id } });
    if (submittedCount >= quiz.maxAttempts) throw new ConflictException('You have reached the attempt limit for this quiz.');
    const selected = chooseRandom(quiz.quizQuestions, quiz.questionsPerAttempt ?? quiz.quizQuestions.length);
    if (!selected.length) throw new ConflictException('This quiz has no approved questions yet.');
    const attempt = await this.prisma.$transaction(async (tx) => {
      const created = await tx.quizAttempt.create({ data: { quizId, studentId: user.id, idempotencyKey } });
      await tx.quizAttemptQuestion.createMany({ data: selected.map((item, order) => ({ attemptId: created.id, questionId: item.questionId, order, points: item.points })) });
      return created;
    });
    const expiresAt = new Date(attempt.startedAt.getTime() + selected.length * 60_000);
    return { id: attempt.id, status: attempt.status, startedAt: attempt.startedAt, expiresAt, questions: selected.map((item) => publicQuestion(item.question, item.points)) };
  }

  async submitAttempt(attemptId: string, user: AuthUser, answers: SubmittedAnswerDto[]) {
    const attempt = await this.prisma.quizAttempt.findUnique({ where: { id: attemptId }, include: { questionSelections: { include: { question: true }, orderBy: { order: 'asc' } }, quiz: { include: { course: { select: { id: true, teacherId: true } }, quizQuestions: { include: { question: true } } } } } });
    if (!attempt || attempt.studentId !== user.id) throw new NotFoundException('Attempt not found.');
    if (attempt.status !== 'IN_PROGRESS') throw new ConflictException('This attempt has already been submitted.');
    await this.assertCourseAccess(attempt.quiz.course.id, attempt.quiz.course.teacherId, user);
    const byQuestion = new Map(answers.map((answer) => [answer.questionId, answer.answer]));
    const selectedQuestions = attempt.questionSelections.length ? attempt.questionSelections : attempt.quiz.quizQuestions;
    if (byQuestion.size !== answers.length || byQuestion.size !== selectedQuestions.length || selectedQuestions.some((row) => !byQuestion.has(row.questionId))) {
      throw new ConflictException('Submit one answer for every question. Leave skipped answers as an empty list.');
    }
    const graded = selectedQuestions.map(({ question, points }) => {
      const chosen = byQuestion.get(question.id)!;
      const options = question.options as Array<{ id: string; text: string }>;
      const validIds = new Set(options.map((option) => option.id));
      if (new Set(chosen).size !== chosen.length || chosen.some((id) => !validIds.has(id)) || (question.type === 'SINGLE_CHOICE' && chosen.length > 1)) {
        throw new ConflictException('An answer contains an invalid or duplicate option.');
      }
      const expected = question.correctAnswer as string[];
      const correct = [...expected].sort().join('|') === [...chosen].sort().join('|');
      return { questionId: question.id, topicId: question.topicId, answer: chosen, confidenceLevel: answers.find((item) => item.questionId === question.id)?.confidenceLevel ?? null, correct, points, explanation: question.explanation, expected };
    });
    const totalPoints = selectedQuestions.reduce((sum, row) => sum + row.points, 0);
    const awarded = graded.reduce((sum, row) => sum + (row.correct ? row.points : 0), 0);
    const score = totalPoints ? (awarded / totalPoints) * 100 : 0;
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.quizAttempt.updateMany({ where: { id: attemptId, studentId: user.id, status: 'IN_PROGRESS' }, data: { status: 'SUBMITTED', submittedAt: new Date(), score } });
      if (claimed.count !== 1) throw new ConflictException('This attempt has already been submitted.');
      await tx.quizAnswer.createMany({ data: graded.map((row) => ({ attemptId, questionId: row.questionId, submittedAnswer: row.answer, confidenceLevel: row.confidenceLevel, isCorrect: row.correct, awardedScore: row.correct ? row.points : 0 })) });
      const allAnswers = await tx.quizAnswer.findMany({ where: { attempt: { studentId: user.id, status: 'SUBMITTED' } }, orderBy: { attempt: { submittedAt: 'desc' } }, select: { isCorrect: true, question: { select: { topicId: true } }, attempt: { select: { submittedAt: true } } } });
      const grouped = new Map<string, { correct: number; total: number; recentCorrect: number; recentTotal: number }>();
      for (const item of allAnswers) {
        const topicId = item.question.topicId;
        const group = grouped.get(topicId) ?? { correct: 0, total: 0, recentCorrect: 0, recentTotal: 0 };
        group.correct += item.isCorrect ? 1 : 0;
        group.total += 1;
        if (group.recentTotal < 10) { group.recentTotal += 1; group.recentCorrect += item.isCorrect ? 1 : 0; }
        grouped.set(topicId, group);
      }
      await Promise.all([...grouped.entries()].map(([topicId, value]) => tx.topicMastery.upsert({
        where: { studentId_topicId: { studentId: user.id, topicId } },
        create: { studentId: user.id, topicId, masteryScore: (value.correct / value.total) * 100, recentAccuracy: value.recentTotal ? (value.recentCorrect / value.recentTotal) * 100 : null, evidenceCount: value.total },
        update: { masteryScore: (value.correct / value.total) * 100, recentAccuracy: value.recentTotal ? (value.recentCorrect / value.recentTotal) * 100 : null, evidenceCount: value.total },
      })));
    });
    try { await this.generatePlan(user, {}); } catch (error) { this.logger.warn(`Automatic study-plan refresh skipped: ${error instanceof Error ? error.message : 'unknown error'}`); }
    return { attemptId, score: Math.round(score * 10) / 10, correct: graded.filter((item) => item.correct).length, total: graded.length, status: 'SUBMITTED' };
  }

  async result(attemptId: string, user: AuthUser) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: { select: { title: true, showExplanations: true } },
        answers: { include: { question: { select: { id: true, prompt: true, options: true, correctAnswer: true, explanation: true, topic: { select: { id: true, title: true } } } } } },
      },
    });
    if (!attempt || attempt.studentId !== user.id) throw new NotFoundException('Attempt not found.');
    if (attempt.status !== 'SUBMITTED') throw new ConflictException('Submit the quiz before viewing results.');
    return { id: attempt.id, quizTitle: attempt.quiz.title, score: attempt.score, submittedAt: attempt.submittedAt, answers: attempt.answers.map((answer) => ({ questionId: answer.question.id, prompt: answer.question.prompt, options: answer.question.options, selected: answer.submittedAnswer, confidenceLevel: answer.confidenceLevel, correctAnswer: answer.question.correctAnswer, isCorrect: answer.isCorrect, topic: answer.question.topic, ...(attempt.quiz.showExplanations ? { explanation: answer.question.explanation } : {}) })) };
  }

  async generatePlan(user: AuthUser, input: GeneratePlanDto) {
    const profile = await this.prisma.studentProfile.findUnique({ where: { userId: user.id } });
    const availableMinutes = input.availableMinutes ?? profile?.availableStudyMinutes ?? 30;
    if (input.availableMinutes && profile) await this.prisma.studentProfile.update({ where: { userId: user.id }, data: { availableStudyMinutes: input.availableMinutes } });
    const topics = await this.prisma.topic.findMany({
      where: { course: { enrollments: { some: { studentId: user.id, status: 'ACTIVE' } }, status: 'PUBLISHED' } },
      orderBy: [{ courseId: 'asc' }, { order: 'asc' }],
      include: { mastery: { where: { studentId: user.id } }, prerequisites: { select: { prerequisiteTopicId: true, prerequisiteTopic: { select: { id: true, title: true, masteryThreshold: true, mastery: { where: { studentId: user.id }, select: { masteryScore: true } } } } } }, lessons: { where: { status: 'PUBLISHED' }, orderBy: { estimatedMinutes: 'asc' }, select: { id: true, title: true, estimatedMinutes: true } } },
    });
    const recent = new Date(Date.now() - 30 * 86400000);
    const completedItems = await this.prisma.studyPlanItem.findMany({ where: { status: 'COMPLETED', updatedAt: { gte: recent }, studyPlan: { studentId: user.id } }, select: { lessonId: true, topicId: true } });
    const completedLessonIds = new Set(completedItems.flatMap((item) => item.lessonId ? [item.lessonId] : []));
    const completedTopicIds = new Set(completedItems.map((item) => item.topicId));
    const candidates: ActivityCandidate[] = topics.flatMap((topic) => {
      const mastery = topic.mastery[0];
      const lesson = topic.lessons.find((item) => !completedLessonIds.has(item.id));
      const fallback = topic.lessons[0];
      const selected = lesson ?? fallback;
      if (!selected) return [];
      return [{ topicId: topic.id, topicTitle: topic.title, threshold: topic.masteryThreshold, mastery: mastery?.masteryScore ?? 0, recentAccuracy: mastery?.recentAccuracy ?? null, failedAnswers: Math.max(0, (mastery?.evidenceCount ?? 0) - Math.round(((mastery?.masteryScore ?? 0) / 100) * (mastery?.evidenceCount ?? 0))), estimatedMinutes: selected.estimatedMinutes, activityType: 'LESSON', activityId: selected.id, activityTitle: selected.title, prerequisiteIds: topic.prerequisites.map((item) => item.prerequisiteTopicId), prerequisiteEvidence: topic.prerequisites.map((item) => ({ topicId: item.prerequisiteTopic.id, topicTitle: item.prerequisiteTopic.title, mastery: item.prerequisiteTopic.mastery[0]?.masteryScore ?? 0, threshold: item.prerequisiteTopic.masteryThreshold })), completedRecently: completedTopicIds.has(topic.id) && !lesson }];
    });
    const ranked = rankActivities(candidates, availableMinutes);
    const previous = await this.prisma.studyPlan.findFirst({ where: { studentId: user.id }, orderBy: { version: 'desc' }, select: { version: true } });
    const version = (previous?.version ?? 0) + 1;
    const all = [
      ...ranked.recommended.map((item, order) => ({ item, order, status: 'PENDING' as const, reason: item.reason })),
      ...ranked.deferred.map((item, index) => ({ item, order: ranked.recommended.length + index, status: 'DEFERRED' as const, reason: item.deferralReason })),
    ];
    await this.prisma.$transaction(async (tx) => {
      await tx.studyPlan.updateMany({ where: { studentId: user.id, status: 'ACTIVE' }, data: { status: 'SUPERSEDED' } });
      await tx.studyPlan.create({ data: { studentId: user.id, version, budgetMinutes: availableMinutes, plannedMinutes: ranked.usedMinutes, items: { create: all.map(({ item, order, status, reason }) => ({ topicId: item.topicId, lessonId: item.activityId, activityType: item.activityType, estimatedMinutes: item.estimatedMinutes, priorityScore: item.priorityScore, reason, evidence: item.evidence, status, order })) } } });
    });
    return this.currentPlan(user.id, { availableMinutes, usedMinutes: ranked.usedMinutes, remainingMinutes: ranked.remainingMinutes });
  }

  async currentPlan(studentId: string, budget?: { availableMinutes: number; usedMinutes?: number; remainingMinutes?: number }) {
    const plan = await this.prisma.studyPlan.findFirst({
      where: { studentId, status: 'ACTIVE' }, orderBy: { version: 'desc' },
      include: { items: { orderBy: { order: 'asc' }, include: { topic: { select: { id: true, title: true, course: { select: { title: true } } } }, lesson: { select: { id: true, title: true } } } } },
    });
    if (!plan) return null;
    const usedMinutes = budget?.usedMinutes ?? plan.plannedMinutes;
    return { ...plan, budgetMinutes: plan.budgetMinutes, usedMinutes, remainingMinutes: budget?.remainingMinutes ?? Math.max(0, plan.budgetMinutes - usedMinutes), deferredCount: plan.items.filter((item) => item.status === 'DEFERRED').length };
  }

  async updatePlanItem(itemId: string, user: AuthUser, status: 'ACCEPTED' | 'DISMISSED' | 'COMPLETED') {
    const item = await this.prisma.studyPlanItem.findFirst({ where: { id: itemId, studyPlan: { studentId: user.id, status: 'ACTIVE' } }, include: { studyPlan: true } });
    if (!item) throw new NotFoundException('Active study-plan item not found.');
    if (item.status === 'DEFERRED') throw new ConflictException('This activity is deferred. Generate a new plan after reviewing the prerequisite or study-time limit.');
    const allowed = item.status === 'PENDING' ? ['ACCEPTED', 'DISMISSED', 'COMPLETED'] : item.status === 'ACCEPTED' ? ['DISMISSED', 'COMPLETED'] : [];
    if (!allowed.includes(status)) throw new ConflictException(`Cannot change an item in ${item.status.toLowerCase()} status to ${status.toLowerCase()}.`);
    return this.prisma.studyPlanItem.update({ where: { id: item.id }, data: { status } });
  }

  async analytics(user: AuthUser) {
    const [attempts, mastery, completedActivities, activeEnrollments] = await Promise.all([
      this.prisma.quizAttempt.findMany({ where: { studentId: user.id, status: 'SUBMITTED' }, select: { score: true, submittedAt: true, quiz: { select: { id: true, title: true, course: { select: { title: true } } } } }, orderBy: { submittedAt: 'asc' } }),
      this.prisma.topicMastery.findMany({ where: { studentId: user.id }, include: { topic: { select: { id: true, title: true, masteryThreshold: true, course: { select: { title: true } } } } }, orderBy: { calculatedAt: 'desc' } }),
      this.prisma.studyPlanItem.count({ where: { status: 'COMPLETED', studyPlan: { studentId: user.id } } }),
      this.prisma.enrollment.count({ where: { studentId: user.id, status: 'ACTIVE' } }),
    ]);
    const averageScore = attempts.length ? attempts.reduce((sum, item) => sum + (item.score ?? 0), 0) / attempts.length : null;
    return { measured: { submittedAttempts: attempts.length, averageQuizScore: averageScore === null ? null : Math.round(averageScore * 10) / 10, completedActivities, activeEnrollments, strengths: mastery.filter((item) => item.masteryScore >= item.topic.masteryThreshold).map((item) => ({ topic: item.topic.title, score: item.masteryScore })), needsPractice: mastery.filter((item) => item.masteryScore < item.topic.masteryThreshold).map((item) => ({ topic: item.topic.title, score: item.masteryScore, target: item.topic.masteryThreshold })) }, mastery, quizHistory: attempts };
  }

  async mastery(user: AuthUser) {
    return this.prisma.topicMastery.findMany({ where: { studentId: user.id }, include: { topic: { select: { id: true, title: true, masteryThreshold: true, course: { select: { title: true } } } } }, orderBy: { calculatedAt: 'desc' } });
  }

  async updatePreferences(user: AuthUser, input: { availableStudyMinutes?: number; learningPreferences?: Record<string, unknown> }) {
    const preferences = input.learningPreferences as Prisma.InputJsonObject | undefined;
    const update: Prisma.StudentProfileUpdateInput = {
      ...(input.availableStudyMinutes !== undefined ? { availableStudyMinutes: input.availableStudyMinutes } : {}),
      ...(preferences !== undefined ? { learningPreferences: preferences } : {}),
    };
    return this.prisma.studentProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, availableStudyMinutes: input.availableStudyMinutes ?? 30, learningPreferences: preferences ?? {} }, update, select: { availableStudyMinutes: true, learningPreferences: true } });
  }

  async courseAnalytics(courseId: string, user: AuthUser) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId }, select: { id: true, teacherId: true, title: true } });
    if (!course) throw new NotFoundException('Course not found.');
    if (course.teacherId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('You can only view analytics for your own courses.');
    const [enrollments, attempts, topics] = await Promise.all([
      this.prisma.enrollment.findMany({ where: { courseId, status: 'ACTIVE' }, select: { studentId: true } }),
      this.prisma.quizAttempt.findMany({ where: { status: 'SUBMITTED', quiz: { courseId } }, select: { score: true, student: { select: { id: true, name: true } }, quiz: { select: { title: true } }, submittedAt: true }, orderBy: { submittedAt: 'desc' } }),
      this.prisma.topic.findMany({ where: { courseId }, include: { mastery: { select: { masteryScore: true } } }, orderBy: { order: 'asc' } }),
    ]);
    return { course: { id: course.id, title: course.title }, enrollmentCount: enrollments.length, attempts, topicMastery: topics.map((topic) => ({ id: topic.id, title: topic.title, learnersMeasured: topic.mastery.length, averageMastery: topic.mastery.length ? topic.mastery.reduce((sum, item) => sum + item.masteryScore, 0) / topic.mastery.length : null })) };
  }

  private async assertCourseAccess(courseId: string, teacherId: string, user: AuthUser) {
    if (user.role === 'ADMIN' || (user.role === 'TEACHER' && teacherId === user.id)) return;
    if (user.role === 'STUDENT') {
      const enrollment = await this.prisma.enrollment.findUnique({ where: { courseId_studentId: { courseId, studentId: user.id } }, select: { status: true } });
      if (enrollment?.status === 'ACTIVE') return;
    }
    throw new ForbiddenException('Enroll in this course before accessing its quizzes.');
  }
}
