import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const demoPassword = process.env.DEMO_PASSWORD ?? `${randomBytes(18).toString('base64url')}!a1`;
  const passwordHash = await bcrypt.hash(demoPassword, 12);
  const student = await prisma.user.upsert({ where: { email: 'student@edupilot.demo' }, update: { passwordHash }, create: { name: 'Alex Rivera', email: 'student@edupilot.demo', passwordHash, role: 'STUDENT', studentProfile: { create: { availableStudyMinutes: 30, learningPreferences: { explanationLevel: 'intermediate' } } } } });
  await prisma.studentProfile.upsert({ where: { userId: student.id }, update: {}, create: { userId: student.id, availableStudyMinutes: 30, learningPreferences: { explanationLevel: 'intermediate' } } });
  const teacher = await prisma.user.upsert({ where: { email: 'teacher@edupilot.demo' }, update: { passwordHash }, create: { name: 'Jordan Lee', email: 'teacher@edupilot.demo', passwordHash, role: 'TEACHER', teacherProfile: { create: { bio: 'Middle school mathematics teacher' } } } });
  await prisma.teacherProfile.upsert({ where: { userId: teacher.id }, update: {}, create: { userId: teacher.id, bio: 'Middle school mathematics teacher' } });
  const adminEmail = (process.env.DEFAULT_ADMIN_EMAIL ?? 'admin@edupilot.demo').trim().toLowerCase();
  const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD?.trim() || demoPassword;
  const adminPasswordHash = await bcrypt.hash(adminPassword, 12);
  const admin = await prisma.user.upsert({ where: { email: adminEmail }, update: { name: 'EduPilot Admin', passwordHash: adminPasswordHash, role: 'ADMIN' }, create: { name: 'EduPilot Admin', email: adminEmail, passwordHash: adminPasswordHash, role: 'ADMIN' } });

  const course = await prisma.course.upsert({ where: { id: '00000000-0000-4000-8000-000000000001' }, update: { status: 'PUBLISHED' }, create: { id: '00000000-0000-4000-8000-000000000001', teacherId: teacher.id, title: 'Math foundations: numbers to proportions', description: 'A focused learning path that builds number sense, linear equations, and proportional reasoning.', status: 'PUBLISHED' } });
  await prisma.enrollment.upsert({ where: { courseId_studentId: { courseId: course.id, studentId: student.id } }, update: { status: 'ACTIVE' }, create: { courseId: course.id, studentId: student.id } });

  const topicSpecs = [
    { title: 'Number sense and fractions', description: 'Compare fractions, reason about equivalent values, and use number lines.', order: 0, threshold: 70, minutes: 20, lessonTitle: 'Build fraction number sense' },
    { title: 'Linear equations', description: 'Use inverse operations to solve one-step and two-step equations.', order: 1, threshold: 70, minutes: 10, lessonTitle: 'Solve equations one step at a time' },
    { title: 'Proportional reasoning', description: 'Recognize equivalent ratios and use unit rates to solve problems.', order: 2, threshold: 70, minutes: 15, lessonTitle: 'Connect ratios to unit rates' },
    {
      title: 'Smart grocery shopping: compare unit prices',
      description: 'Use price per 100 g and a fixed grocery budget to compare package sizes and make a cost-aware choice.',
      order: 3,
      threshold: 70,
      minutes: 15,
      lessonTitle: 'Compare unit prices and plan a grocery budget',
      lessonContent: 'Unit prices help you compare packages with different sizes. Divide the price by the package weight, then multiply by 100 to find the price per 100 g.\n\nWorked example: A 750 g cereal box costs $3.00. ($3.00 ÷ 750) × 100 = $0.40 per 100 g. An 800 g box costs $3.60, which is $0.45 per 100 g. The 750 g box costs less for the amount of cereal, even though it is not the larger package.\n\nBudget check: If you have $10 and choose the $3.00 cereal, subtract $3.00 from $10.00 to see that $7.00 remains for other items. Compare unit prices first, then check that the total cost fits your budget.',
    },
  ];
  const topics = [] as Array<{ id: string; title: string }>;
  for (const spec of topicSpecs) {
    let topic = await prisma.topic.findFirst({ where: { courseId: course.id, title: spec.title } });
    if (!topic) topic = await prisma.topic.create({ data: { courseId: course.id, title: spec.title, description: spec.description, order: spec.order, masteryThreshold: spec.threshold } });
    topics.push(topic);
    const lesson = await prisma.lesson.findFirst({ where: { topicId: topic.id, title: spec.lessonTitle } });
    if (!lesson) await prisma.lesson.create({ data: { topicId: topic.id, title: spec.lessonTitle, content: ('lessonContent' in spec && spec.lessonContent) || `${spec.description}\n\nWorked example: Start with a simple value, show each operation, and check the result using a second method.\n\nLearning objective: ${spec.description}`, objectives: [spec.description, 'Check your answer with an example'], estimatedMinutes: spec.minutes, status: 'PUBLISHED' } });
  }
  const existingPrerequisite = await prisma.topicPrerequisite.findUnique({ where: { topicId_prerequisiteTopicId: { topicId: topics[2].id, prerequisiteTopicId: topics[0].id } } });
  if (!existingPrerequisite) await prisma.topicPrerequisite.create({ data: { topicId: topics[2].id, prerequisiteTopicId: topics[0].id } });

  const prompts = [
    ['Which fraction is equivalent to 2/4?', topics[0].id, '1/2', '2/3', '3/4'],
    ['Which point is halfway between 1/4 and 3/4?', topics[0].id, '1/2', '1/4', '1'],
    ['What value makes x + 5 = 12 true?', topics[1].id, '7', '17', '6'],
    ['What value makes 3x = 18 true?', topics[1].id, '6', '15', '21'],
    ['If 2 notebooks cost $6, what is the cost per notebook?', topics[2].id, '$3', '$4', '$12'],
    ['Which ratio is equivalent to 3:4?', topics[2].id, '6:8', '4:3', '6:10'],
    ['A 750 g cereal box costs $3.00. What is its price per 100 g?', topics[3].id, '$0.40', '$0.25', '$4.00'],
  ] as const;
  const questions = [] as Array<{ id: string }>;
  for (const [prompt, topicId, correct, wrongA, wrongB] of prompts) {
    let question = await prisma.question.findFirst({ where: { topicId, prompt } });
    if (!question) question = await prisma.question.create({ data: { topicId, createdById: teacher.id, type: 'SINGLE_CHOICE', prompt, options: [{ id: 'a', text: correct }, { id: 'b', text: wrongA }, { id: 'c', text: wrongB }], correctAnswer: ['a'], explanation: `The correct choice is ${correct}. Use the topic's worked example to check why the other options do not fit.`, status: 'PUBLISHED' } });
    questions.push(question);
  }
  const quizDescription = 'A short diagnostic across the four course topics, including a real-world grocery price comparison.';
  let quiz = await prisma.quiz.findFirst({ where: { courseId: course.id, title: 'Starting point check' } });
  if (!quiz) {
    quiz = await prisma.quiz.create({
      data: {
        courseId: course.id,
        title: 'Starting point check',
        description: quizDescription,
        isPublished: true,
        showExplanations: true,
        maxAttempts: 5,
        quizQuestions: {
          create: questions.map((question, order) => ({
            questionId: question.id,
            order,
          })),
        },
      },
    });
  } else {
    await prisma.quiz.update({ where: { id: quiz.id }, data: { description: quizDescription } });
    for (const [order, question] of questions.entries()) {
      const existingQuizQuestion = await prisma.quizQuestion.findUnique({ where: { quizId_questionId: { quizId: quiz.id, questionId: question.id } } });
      if (!existingQuizQuestion) await prisma.quizQuestion.create({ data: { quizId: quiz.id, questionId: question.id, order } });
    }
  }

  const baseline = [35, 82, 48, 52];
  for (const [index, topic] of topics.entries()) {
    await prisma.topicMastery.upsert({ where: { studentId_topicId: { studentId: student.id, topicId: topic.id } }, update: { masteryScore: baseline[index], recentAccuracy: baseline[index], evidenceCount: 20 }, create: { studentId: student.id, topicId: topic.id, masteryScore: baseline[index], recentAccuracy: baseline[index], evidenceCount: 20 } });
  }

  let room = await prisma.studyRoom.findFirst({ where: { createdById: teacher.id, title: 'Foundations study room' } });
  if (!room) {
    room = await prisma.studyRoom.create({ data: { id: '00000000-0000-4000-8000-000000000002', courseId: course.id, createdById: teacher.id, title: 'Foundations study room', state: { activityId: null, notes: '' }, version: 1 } });
    await prisma.roomEvent.create({ data: { roomId: room.id, actorId: teacher.id, eventType: 'room.created', payload: { title: room.title }, version: 1 } });
  }
  await prisma.studyRoomMembership.upsert({ where: { roomId_userId: { roomId: room.id, userId: student.id } }, update: { leftAt: null }, create: { roomId: room.id, userId: student.id } });
  await prisma.studyRoomMembership.upsert({ where: { roomId_userId: { roomId: room.id, userId: teacher.id } }, update: { leftAt: null }, create: { roomId: room.id, userId: teacher.id } });

  console.log(`Seeded EduPilot demo. Student: student@edupilot.demo | Teacher: teacher@edupilot.demo | Admin: ${adminEmail}`);
  console.log('Demo passwords are read from DEMO_PASSWORD; the admin can use DEFAULT_ADMIN_PASSWORD when configured.');
  console.log(`Demo course: ${course.title} | Quiz: ${quiz.title} | Study room: ${room.title} | Admin account id ready.`);
  void admin;
}

main().catch((error: unknown) => { console.error(error); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
