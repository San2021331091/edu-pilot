'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, BookOpen, ClipboardCheck, Clock3, GraduationCap } from 'lucide-react';
import { AppShell } from '@/components/navigation/app-shell';
import { EmptyState, ErrorState, LoadingState, PageHeader, Progress, StatusBadge } from '@/components/ui';
import { useCourseQuery } from '@/store/api';
import { errorMessage } from '@/lib/utils';

function CourseDetailContent() {
  const params = useParams<{ courseId: string }>();
  const query = useCourseQuery(params.courseId);
  const course = query.data;
  return <AppShell roles={['STUDENT']}>
    <Link href="/student/courses" className="btn btn-quiet btn-sm" style={{ marginBottom: 14 }}><ArrowLeft size={14} /> All courses</Link>
    {query.isLoading ? <LoadingState label="Loading course" /> : query.error ? <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} /> : course ? <>
      <PageHeader eyebrow={course.teacher.name} title={course.title} description={course.description} />
      <div className="grid grid-3" style={{ gridTemplateColumns: 'minmax(0,1.55fr) minmax(260px,.8fr)' }}>
        <section className="card card-pad"><div className="section-row" style={{ margin: '0 0 10px' }}><div><h2 className="section-heading">Course topics</h2><p className="section-caption">Move through the topics at your pace.</p></div><GraduationCap color="#f97316" size={19} /></div>
          {course.topics.length ? course.topics.map((topic, index) => { const mastery = topic.mastery?.[0]; return <article key={topic.id} style={{ borderTop: index ? '1px solid var(--line)' : '0', padding: '17px 0' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}><div><div className="eyebrow">TOPIC {String(index + 1).padStart(2, '0')}</div><h3 style={{ margin: '4px 0', fontSize: 14 }}>{topic.title}</h3><p className="section-caption" style={{ marginTop: 0 }}>{topic.description}</p></div>{mastery && <StatusBadge tone={mastery.masteryScore < topic.masteryThreshold ? 'gold' : 'teal'}>{Math.round(mastery.masteryScore)}% mastery</StatusBadge>}</div>
            {mastery && <div style={{ maxWidth: 420, margin: '10px 0 12px' }}><Progress value={mastery.masteryScore} tone={mastery.masteryScore < topic.masteryThreshold ? 'gold' : undefined} /></div>}
            {topic.lessons.length ? topic.lessons.map((lesson) => <Link href={`/student/lessons/${lesson.id}`} className="task-row" key={lesson.id} style={{ color: 'inherit' }}><span className="metric-icon" style={{ width: 30, height: 30 }}><BookOpen size={15} /></span><div className="task-main"><p className="task-title">{lesson.title}</p><div className="task-detail">{lesson.estimatedMinutes} minutes · Lesson</div></div><ArrowUpRight size={15} color="#78716c" /></Link>) : <p className="section-caption">Lessons for this topic are being prepared.</p>}
          </article>; }) : <EmptyState title="This course has no topics yet" description="Check back soon for new learning material." />}
        </section>
        <section className="card card-pad"><div className="section-row" style={{ margin: '0 0 11px' }}><div><h2 className="section-heading">Quizzes</h2><p className="section-caption">Check your understanding.</p></div><ClipboardCheck size={18} color="#f97316" /></div>
          {course.quizzes.length ? course.quizzes.map((quiz) => <div key={quiz.id} className="recommendation" style={{ marginBottom: 11, background: 'var(--white)' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><h3 style={{ margin: 0, fontSize: 13 }}>{quiz.title}</h3><StatusBadge tone="teal">{quiz.questionsPerAttempt ? `${quiz.questionsPerAttempt} random questions` : `${quiz._count.quizQuestions} questions`}</StatusBadge></div><p className="section-caption" style={{ margin: '8px 0 12px' }}>{quiz.description || 'Practice and get feedback on the topics in this course.'}</p><div className="course-meta"><span><Clock3 size={13} />{quiz.maxAttempts} attempts</span></div><Link className="btn btn-primary btn-sm" href={`/student/quizzes/${quiz.id}`}>Open quiz <ArrowUpRight size={14} /></Link></div>) : <EmptyState title="No quizzes published yet" description="Your teacher can add a diagnostic or practice quiz here." />}
        </section>
      </div>
    </> : null}
  </AppShell>;
}

export default function StudentCoursePage() { return <CourseDetailContent />; }
