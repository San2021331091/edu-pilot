'use client';

import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { AppShell } from '@/components/navigation/app-shell';
import { CourseCard } from '@/components/courses/course-card';
import { Button, Card, EmptyState, ErrorState, Input, LoadingState, PageHeader, Select } from '@/components/ui';
import { useCoursesQuery } from '@/store/api';
import { errorMessage } from '@/lib/utils';

function CoursesContent() {
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'enrolled'>('all');
  const query = useCoursesQuery({ page: 1, limit: 30, q: search, sort: 'title' });
  const courses = useMemo(
    () => query.data?.data.filter((course) => filter === 'all' || course.enrollments?.some((item) => item.status === 'ACTIVE')) ?? [],
    [query.data, filter],
  );

  return (
    <AppShell roles={['STUDENT']}>
      <PageHeader eyebrow="COURSE LIBRARY" title="Find your next subject." description="Browse published courses and build a learning path that fits you." />
      <Card className="card-pad mb-5">
        <form onSubmit={(event) => { event.preventDefault(); setSearch(term.trim()); }} className="flex flex-wrap gap-2.5">
          <label className="relative min-w-0 flex-[1_1_220px]">
            <Search size={16} className="pointer-events-none absolute top-3 left-3 text-muted-foreground" />
            <Input aria-label="Search courses" placeholder="Search by course or topic" value={term} onChange={(event) => setTerm(event.target.value)} className="pl-9" />
          </label>
          <label className="sr-only" htmlFor="course-filter">Course filter</label>
          <div className="relative min-w-0 flex-[1_1_150px] sm:max-w-[185px]">
            <SlidersHorizontal size={14} className="pointer-events-none absolute top-3 left-3 z-10 text-muted-foreground" />
            <Select id="course-filter" value={filter} onChange={(event) => setFilter(event.target.value as 'all' | 'enrolled')} className="pl-8">
              <option value="all">All courses</option>
              <option value="enrolled">My courses</option>
            </Select>
          </div>
          <Button type="submit" className="max-sm:w-full">Search</Button>
        </form>
      </Card>

      {query.isLoading ? (
        <div className="grid grid-3"><LoadingState /><LoadingState /><LoadingState /></div>
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : courses.length ? (
        <>
          <p className="section-caption mb-3">{query.data?.total ?? 0} published {query.data?.total === 1 ? 'course' : 'courses'}</p>
          <div className="grid grid-3">{courses.map((course, index) => <CourseCard key={course.id} course={course} index={index} />)}</div>
        </>
      ) : (
        <Card>
          <EmptyState
            title={filter === 'enrolled' ? 'No enrolled courses yet' : 'No courses match this search'}
            description={filter === 'enrolled' ? 'Explore the library and enroll in a course to begin.' : 'Try another search term or clear the filter.'}
            action={filter === 'enrolled' ? <Button variant="outline" onClick={() => setFilter('all')}>Browse all courses</Button> : undefined}
          />
        </Card>
      )}
    </AppShell>
  );
}

export default function StudentCoursesPage() { return <CoursesContent />; }
