'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, AudioLines, Image, LoaderCircle, Play, Sparkles, Video } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/navigation/app-shell';
import { Button, Card, EmptyState, ErrorState, Label, LoadingState, PageHeader, Select, StatusBadge } from '@/components/ui';
import { errorMessage } from '@/lib/utils';
import { useAppSelector } from '@/store/hooks';
import { useCourseQuery, useCoursesQuery, useCreateLearningMediaMutation, useLearningMediaProjectQuery, useLearningMediaQuery } from '@/store/api';
import { LearningMedia, LearningMediaPurpose, LearningMediaType } from '@/types';

const purposeLabels: Record<LearningMediaPurpose, string> = {
  CONCEPT_DIAGRAM: 'Explain a concept',
  WORKED_EXAMPLE: 'Show a worked example',
  REAL_WORLD_APPLICATION: 'Connect it to everyday life',
};

function isFinished(status: string) {
  return ['complete', 'error', 'canceled', 'draft', 'submission_unknown'].includes(status);
}

function MediaProjectCard({ project }: { project: LearningMedia }) {
  const [pollingInterval, setPollingInterval] = useState(isFinished(project.status) ? 0 : 5000);
  const current = useLearningMediaProjectQuery(project.id, { pollingInterval });
  const media = current.data ?? project;

  useEffect(() => {
    if (current.data && isFinished(current.data.status)) setPollingInterval(0);
  }, [current.data]);

  const tone = media.status === 'complete' ? 'teal' : ['error', 'canceled'].includes(media.status) ? 'red' : 'gold';
  const firstDownload = media.downloads[0];

  return (
    <Card as="article" className="media-project-card">
      <div className="media-project-info">
        <div className="media-project-icon">{media.type === 'VIDEO' ? <Video size={17} /> : <Image size={17} />}</div>
        <div className="media-project-text">
          <h3>{media.lesson.title}</h3>
          <p>{media.lesson.topic.title} · {media.lesson.topic.course.title} · {purposeLabels[media.purpose]}</p>
        </div>
        <StatusBadge tone={tone}>{media.status}</StatusBadge>
      </div>
      {current.isFetching && !media.downloads.length && !isFinished(media.status) && (
        <div className="media-project-progress"><LoaderCircle size={14} className="spin" /> Magic Hour is creating your lesson visual…</div>
      )}
      {current.error && (
        <div className="media-project-error" role="alert">
          {errorMessage(current.error, 'Could not refresh this project status.')}{' '}
          <Button variant="ghost" size="sm" onClick={() => void current.refetch()}>Retry status</Button>
        </div>
      )}
      {media.status === 'submission_unknown' && (
        <p className="media-project-error">Check your Magic Hour dashboard before retrying, to avoid creating a duplicate project.</p>
      )}
      {media.error && <p className="media-project-error">{media.error}</p>}
      {media.status === 'complete' && firstDownload && (
        <div className="media-project-output">
          {media.type === 'IMAGE' ? (
            <img src={firstDownload.url} alt={`Educational visual for ${media.lesson.title}`} />
          ) : (
            <video src={firstDownload.url} controls playsInline preload="metadata" aria-label={`Educational video for ${media.lesson.title}`} />
          )}
          <a className="btn btn-secondary btn-sm" href={firstDownload.url} target="_blank" rel="noreferrer">Open generated file</a>
        </div>
      )}
      <div className="media-project-footer">
        {media.creditsCharged !== null && <span>{media.creditsCharged} Magic Hour credits charged or estimated</span>}
        <time dateTime={media.createdAt}>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(media.createdAt))}</time>
      </div>
    </Card>
  );
}

function MediaStudio() {
  const user = useAppSelector((state) => state.auth.user);
  const courses = useCoursesQuery({ page: 1, limit: 100 });
  const media = useLearningMediaQuery();
  const [createMedia, createState] = useCreateLearningMediaMutation();
  const [courseId, setCourseId] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [type, setType] = useState<LearningMediaType>('IMAGE');
  const [purpose, setPurpose] = useState<LearningMediaPurpose>('CONCEPT_DIAGRAM');

  const selectableCourses = useMemo(
    () => (courses.data?.data ?? []).filter((course) => user?.role !== 'STUDENT' || course.enrollments?.some((enrollment) => enrollment.status === 'ACTIVE')),
    [courses.data, user?.role],
  );

  useEffect(() => {
    if (!courseId && selectableCourses.length) setCourseId(selectableCourses[0].id);
    else if (courseId && !selectableCourses.some((course) => course.id === courseId)) {
      setCourseId(selectableCourses[0]?.id ?? '');
      setLessonId('');
    }
  }, [courseId, selectableCourses]);

  const selectedCourse = useCourseQuery(courseId, { skip: !courseId });
  const lessons = useMemo(
    () => (selectedCourse.data?.topics ?? []).flatMap((topic) => topic.lessons.filter((lesson) => lesson.status === 'PUBLISHED').map((lesson) => ({ ...lesson, topicTitle: topic.title }))),
    [selectedCourse.data],
  );

  useEffect(() => {
    if (!lessonId && lessons.length) setLessonId(lessons[0].id);
    else if (lessonId && !lessons.some((lesson) => lesson.id === lessonId)) setLessonId(lessons[0]?.id ?? '');
  }, [lessonId, lessons]);

  const generate = async () => {
    if (!lessonId) return;
    try {
      const result = await createMedia({ lessonId, type, purpose }).unwrap();
      toast.success(`Learning visual queued${result.creditsCharged === null ? '' : ` · ${result.creditsCharged} credits`}.`);
    } catch (error) {
      toast.error(errorMessage(error, 'Magic Hour could not start this generation.'));
    }
  };

  return (
    <AppShell roles={['STUDENT', 'TEACHER']}>
      {user?.role === 'STUDENT' && (
        <Card as="section" className="mb-6 overflow-hidden border-orange-200/80 bg-[radial-gradient(circle_at_85%_10%,rgba(255,237,213,.9),transparent_35%),linear-gradient(125deg,#fff_0%,#fff7ed_58%,#ffedd5_100%)] p-5 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/20"><AudioLines size={21} /></span>
              <div>
                <p className="m-0 text-[10px] font-bold uppercase tracking-[.16em] text-orange-700">Talk it through</p>
                <h2 className="mb-1 mt-1 text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">Meet your live AI learning companion</h2>
                <p className="m-0 max-w-2xl text-sm leading-relaxed text-slate-600">Ask a question by voice or text, see your words transcribed, and hear a spoken reply from your animated study buddy.</p>
              </div>
            </div>
            <Link href="/ai-studio/live-chat" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-5 text-sm font-bold text-white shadow-md shadow-orange-600/20 transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-300">
              Live Chat With AI <ArrowRight size={17} />
            </Link>
          </div>
        </Card>
      )}
      <PageHeader eyebrow="EDUPILOT AI · MAGIC HOUR" title="Learning media studio" description="Turn a published EduPilot lesson into a clear visual aid or a short teaching animation." />
      <div className="media-studio-layout">
        <Card as="section" className="card-pad media-studio-form">
          <div className="section-row mt-0 mb-3.5">
            <div>
              <h2 className="section-heading">Create from a lesson</h2>
              <p className="section-caption">Choose curriculum context and the learning job for your visual.</p>
            </div>
            <Sparkles size={18} className="shrink-0 text-orange-600" />
          </div>
          {courses.isLoading ? (
            <LoadingState label="Loading your courses" />
          ) : courses.error ? (
            <ErrorState message={errorMessage(courses.error)} onRetry={() => void courses.refetch()} />
          ) : !selectableCourses.length ? (
            <EmptyState title={user?.role === 'STUDENT' ? 'Enroll in a course first' : 'Create a course first'} description="EduPilot creates learning media from published lesson content, not free-form prompts." />
          ) : (
            <>
              <div className="field">
                <Label htmlFor="media-course">Course</Label>
                <Select id="media-course" value={courseId} onChange={(event) => { setCourseId(event.target.value); setLessonId(''); }}>
                  {selectableCourses.map((course) => <option value={course.id} key={course.id}>{course.title}</option>)}
                </Select>
              </div>
              <div className="field">
                <Label htmlFor="media-lesson">Published lesson</Label>
                <Select id="media-lesson" value={lessonId} onChange={(event) => setLessonId(event.target.value)} disabled={selectedCourse.isLoading || !lessons.length}>
                  <option value="">{selectedCourse.isLoading ? 'Loading lessons…' : 'Choose a lesson'}</option>
                  {lessons.map((lesson) => <option value={lesson.id} key={lesson.id}>{lesson.topicTitle} · {lesson.title}</option>)}
                </Select>
              </div>
              {selectedCourse.error && <ErrorState message={errorMessage(selectedCourse.error)} onRetry={() => void selectedCourse.refetch()} />}
              {!selectedCourse.isLoading && selectedCourse.data && !lessons.length && (
                <p className="media-studio-hint">This course has no published lessons yet. Publish a lesson before creating media.</p>
              )}
              <div className="field">
                <Label>Media format</Label>
                <div className="media-kind-options" role="group" aria-label="Media format">
                  <button type="button" className={`media-kind-option${type === 'IMAGE' ? ' selected' : ''}`} onClick={() => setType('IMAGE')} aria-pressed={type === 'IMAGE'}>
                    <Image size={17} className="shrink-0" />
                    <span><strong>Image</strong><small>One 640px lesson visual</small></span>
                  </button>
                  <button type="button" className={`media-kind-option${type === 'VIDEO' ? ' selected' : ''}`} onClick={() => setType('VIDEO')} aria-pressed={type === 'VIDEO'}>
                    <Video size={17} className="shrink-0" />
                    <span><strong>Video</strong><small>One silent 5-second clip</small></span>
                  </button>
                </div>
              </div>
              <div className="field">
                <Label htmlFor="media-purpose">Learning purpose</Label>
                <Select id="media-purpose" value={purpose} onChange={(event) => setPurpose(event.target.value as LearningMediaPurpose)}>
                  {Object.entries(purposeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </Select>
              </div>
              <div className="media-education-note">
                <strong>Lesson-bound by design</strong>
                <p>The prompt is built on this lesson’s objectives and published material. Custom prompts and unrelated generation are not accepted. Review the result for accuracy before using it to study.</p>
              </div>
              <p className="media-credit-note">Generation uses credits from the configured Magic Hour account. The API reports the charge or estimate when the job is accepted.</p>
              <Button className="w-full" disabled={!lessonId || !lessons.length || createState.isLoading} onClick={() => void generate()}>
                {createState.isLoading ? <><LoaderCircle size={15} className="spin" /> Starting generation…</> : <><Sparkles size={15} /> Generate learning {type === 'IMAGE' ? 'image' : 'video'}</>}
              </Button>
            </>
          )}
        </Card>

        <section className="media-projects-section">
          <div className="section-row mt-0 mb-3">
            <div>
              <h2 className="section-heading">Your generated study aids</h2>
              <p className="section-caption">Image and video jobs stay linked to their lessons.</p>
            </div>
            <Play size={17} className="shrink-0 text-orange-600" />
          </div>
          {media.isLoading ? (
            <LoadingState label="Loading your study aids" />
          ) : media.error ? (
            <ErrorState message={errorMessage(media.error)} onRetry={() => void media.refetch()} />
          ) : media.data?.length ? (
            <div className="media-project-list">{media.data.map((project) => <MediaProjectCard key={project.id} project={project} />)}</div>
          ) : (
            <Card>
              <EmptyState title="Your study aids will appear here" description="Select a published lesson to create an educational image or short video." icon={<Image size={19} />} />
            </Card>
          )}
        </section>
      </div>
    </AppShell>
  );
}

export default function AiStudioPage() { return <MediaStudio />; }
