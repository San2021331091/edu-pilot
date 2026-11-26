'use client';

import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { AppShell } from '@/components/navigation/app-shell';
import { CourseCard } from '@/components/courses/course-card';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui';
import { useCoursesQuery } from '@/store/api';
import { errorMessage } from '@/lib/utils';

function CoursesContent() {
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'enrolled'>('all');
  const query = useCoursesQuery({ page: 1, limit: 30, q: search, sort: 'title' });
  const courses = useMemo(() => query.data?.data.filter((course) => filter === 'all' || course.enrollments?.some((item) => item.status === 'ACTIVE')) ?? [], [query.data, filter]);
  return <AppShell roles={['STUDENT']}>
    <PageHeader eyebrow="COURSE LIBRARY" title="Find your next subject." description="Browse published courses and build a learning path that fits you." />
    <div className="card card-pad" style={{ marginBottom: 22 }}><form onSubmit={(event) => { event.preventDefault(); setSearch(term.trim()); }} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><label style={{ position: 'relative', flex: '1 1 260px' }}><span style={{ position: 'absolute', left: 12, top: 11, color: '#78716c' }}><Search size={16} /></span><input className="input" aria-label="Search courses" placeholder="Search by course or topic" value={term} onChange={(event) => setTerm(event.target.value)} style={{ paddingLeft: 37 }} /></label><label className="sr-only" htmlFor="course-filter">Course filter</label><div style={{ position: 'relative', minWidth: 160 }}><SlidersHorizontal size={14} style={{ position: 'absolute', left: 11, top: 12, color: '#7c898f', pointerEvents: 'none' }} /><select id="course-filter" className="select" value={filter} onChange={(event) => setFilter(event.target.value as 'all' | 'enrolled')} style={{ paddingLeft: 32 }}><option value="all">All courses</option><option value="enrolled">My courses</option></select></div><button className="btn btn-primary">Search</button></form></div>
    {query.isLoading ? <div className="grid grid-3"><LoadingState /><LoadingState /><LoadingState /></div> : query.error ? <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} /> : courses.length ? <><p className="section-caption" style={{ marginBottom: 12 }}>{query.data?.total ?? 0} published {query.data?.total === 1 ? 'course' : 'courses'}</p><div className="grid grid-3">{courses.map((course, index) => <CourseCard key={course.id} course={course} index={index} />)}</div></> : <div className="card"><EmptyState title={filter === 'enrolled' ? 'No enrolled courses yet' : 'No courses match this search'} description={filter === 'enrolled' ? 'Explore the library and enroll in a course to begin.' : 'Try another search term or clear the filter.'} action={filter === 'enrolled' ? <button className="btn btn-secondary" onClick={() => setFilter('all')}>Browse all courses</button> : undefined} /></div>}
  </AppShell>;
}

export default function StudentCoursesPage() { return <CoursesContent />; }
