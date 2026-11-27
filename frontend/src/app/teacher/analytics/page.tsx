'use client';

import { AppShell } from '@/components/navigation/app-shell';
import { CourseAnalyticsCard } from '@/components/teacher/course-analytics-card';
import { Card, EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui';
import { useCoursesQuery } from '@/store/api';
import { errorMessage } from '@/lib/utils';

export default function TeacherAnalyticsPage() {
  const query = useCoursesQuery({ page: 1, limit: 30 });
  return (
    <AppShell roles={['TEACHER']}>
      <PageHeader
        eyebrow="CLASS PROGRESS"
        title="Progress in your courses."
        description="Class-level mastery is aggregated from saved learner quiz results. Individual attempts stay scoped to your courses."
      />
      {query.isLoading ? (
        <LoadingState label="Loading course list" />
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : query.data?.data.length ? (
        <div className="grid gap-4">{query.data.data.map((course) => <CourseAnalyticsCard key={course.id} courseId={course.id} />)}</div>
      ) : (
        <Card><EmptyState title="No course data yet" description="Create a course and invite students to see measured class progress." /></Card>
      )}
    </AppShell>
  );
}
