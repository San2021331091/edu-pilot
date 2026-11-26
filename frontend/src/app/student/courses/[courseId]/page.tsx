'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, BookOpen, ClipboardCheck, Clock3, GraduationCap } from 'lucide-react';
import { AppShell } from '@/components/navigation/app-shell';
import { Card, EmptyState, ErrorState, LoadingState, PageHeader, Progress, StatusBadge } from '@/components/ui';
import { useCourseQuery } from '@/store/api';
import { errorMessage } from '@/lib/utils';

function CourseDetailContent() {
  const params = useParams<{ courseId: string }>();
  const query = useCourseQuery(params.courseId);
  const course = query.data;

  return (
    <AppShell roles={['STUDENT']}>
      <Link href="/student/courses" className="btn btn-quiet btn-sm mb-3.5"><ArrowLeft size={14} /> All courses</Link>
      {query.isLoading ? (
        <LoadingState label="Loading course" />
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : course ? (
        <>
          <PageHeader eyebrow={course.teacher.name} title={course.title} description={course.description} />
          <div className="split-grid">
            <Card as="section" className="card-pad">
              <div className="section-row mt-0 mb-2.5">
                <div>
                  <h2 className="section-heading">Course topics</h2>
                  <p className="section-caption">Move through the topics at your pace.</p>
                </div>
                <GraduationCap className="shrink-0 text-orange-500" size={19} />
              </div>
              {course.topics.length ? (
                course.topics.map((topic, index) => {
                  const mastery = topic.mastery?.[0];
                  return (
                    <article key={topic.id} className={index ? 'border-t border-border py-4' : 'py-4'}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="eyebrow">TOPIC {String(index + 1).padStart(2, '0')}</div>
                          <h3 className="my-1 text-sm font-semibold">{topic.title}</h3>
                          <p className="section-caption mt-0">{topic.description}</p>
                        </div>
                        {mastery && (
                          <StatusBadge tone={mastery.masteryScore < topic.masteryThreshold ? 'gold' : 'teal'}>
                            {Math.round(mastery.masteryScore)}% mastery
                          </StatusBadge>
                        )}
                      </div>
                      {mastery && (
                        <div className="my-3 max-w-md">
                          <Progress value={mastery.masteryScore} tone={mastery.masteryScore < topic.masteryThreshold ? 'gold' : undefined} />
                        </div>
                      )}
                      {topic.lessons.length ? (
                        topic.lessons.map((lesson) => (
                          <Link href={`/student/lessons/${lesson.id}`} className="task-row items-center" key={lesson.id}>
                            <span className="metric-icon !size-7.5"><BookOpen size={15} /></span>
                            <div className="task-main">
                              <p className="task-title">{lesson.title}</p>
                              <div className="task-detail">{lesson.estimatedMinutes} minutes · Lesson</div>
                            </div>
                            <ArrowUpRight size={15} className="shrink-0 text-muted-foreground" />
                          </Link>
                        ))
                      ) : (
                        <p className="section-caption">Lessons for this topic are being prepared.</p>
                      )}
                    </article>
                  );
                })
              ) : (
                <EmptyState title="This course has no topics yet" description="Check back soon for new learning material." />
              )}
            </Card>

            <Card as="section" className="card-pad">
              <div className="section-row mt-0 mb-3">
                <div>
                  <h2 className="section-heading">Quizzes</h2>
                  <p className="section-caption">Check your understanding.</p>
                </div>
                <ClipboardCheck size={18} className="shrink-0 text-orange-500" />
              </div>
              {course.quizzes.length ? (
                course.quizzes.map((quiz) => (
                  <div key={quiz.id} className="recommendation mb-3 !bg-white">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="m-0 text-[13px] font-semibold">{quiz.title}</h3>
                      <StatusBadge tone="teal">
                        {quiz.questionsPerAttempt ? `${quiz.questionsPerAttempt} random questions` : `${quiz._count.quizQuestions} questions`}
                      </StatusBadge>
                    </div>
                    <p className="section-caption my-2">{quiz.description || 'Practice and get feedback on the topics in this course.'}</p>
                    <div className="course-meta !mt-0 !mb-3">
                      <span><Clock3 size={13} /> {quiz.maxAttempts} attempts</span>
                    </div>
                    <Link className="btn btn-primary btn-sm" href={`/student/quizzes/${quiz.id}`}>
                      Open quiz <ArrowUpRight size={14} />
                    </Link>
                  </div>
                ))
              ) : (
                <EmptyState title="No quizzes published yet" description="Your teacher can add a diagnostic or practice quiz here." />
              )}
            </Card>
          </div>
        </>
      ) : null}
    </AppShell>
  );
}

export default function StudentCoursePage() { return <CourseDetailContent />; }
