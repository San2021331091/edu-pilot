'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, ClipboardList, Users } from 'lucide-react';
import { AppShell } from '@/components/navigation/app-shell';
import { CourseCard } from '@/components/courses/course-card';
import { Card, EmptyState, ErrorState, LoadingState, MetricCard, PageHeader } from '@/components/ui';
import { useCoursesQuery } from '@/store/api';
import { errorMessage } from '@/lib/utils';

export default function TeacherDashboardPage() {
  const query = useCoursesQuery({ page: 1, limit: 30 });
  const courses = query.data?.data ?? [];
  const learners = courses.reduce((sum, course) => sum + (course._count?.enrollments ?? 0), 0);
  const topics = courses.reduce((sum, course) => sum + (course._count?.topics ?? 0), 0);

  return (
    <AppShell roles={['TEACHER']}>
      <PageHeader
        eyebrow="TEACHER WORKSPACE"
        title="Make learning easier to follow."
        description="Create course materials, publish practice, and see how enrolled learners are progressing."
        action={<Link className="btn btn-primary" href="/teacher/courses">Manage courses <ArrowRight size={15} /></Link>}
      />
      {query.isLoading ? (
        <div className="grid grid-3"><LoadingState /><LoadingState /><LoadingState /></div>
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : (
        <>
          <div className="grid grid-3">
            <MetricCard label="Your courses" value={courses.length} note="Draft and published" icon={<BookOpen size={17} />} />
            <MetricCard label="Course enrollments" value={learners} note="Across your courses" icon={<Users size={17} />} />
            <MetricCard label="Topics created" value={topics} note="Ordered learning content" icon={<ClipboardList size={17} />} />
          </div>
          <div className="section-row">
            <div>
              <h2 className="section-heading">Your courses</h2>
              <p className="section-caption">Open a course to add lessons, questions, and quizzes.</p>
            </div>
            <Link className="btn btn-secondary btn-sm" href="/teacher/courses">All courses <ArrowRight size={14} /></Link>
          </div>
          {courses.length ? (
            <div className="grid grid-3">{courses.slice(0, 6).map((course, index) => <CourseCard key={course.id} course={course} student={false} index={index} />)}</div>
          ) : (
            <Card>
              <EmptyState
                title="Your first course is one step away"
                description="Create a course, add ordered topics and lessons, then publish it for students."
                action={<Link className="btn btn-primary" href="/teacher/courses">Create a course</Link>}
              />
            </Card>
          )}
        </>
      )}
    </AppShell>
  );
}
