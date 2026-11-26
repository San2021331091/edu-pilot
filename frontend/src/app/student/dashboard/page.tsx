'use client';

import Link from 'next/link';
import { Activity, ArrowRight, BookOpenCheck, Brain, CheckCircle2, Clock3, Sparkles, Target } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/navigation/app-shell';
import { CourseCard } from '@/components/courses/course-card';
import { Button, Card, EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, Progress, Separator, StatusBadge } from '@/components/ui';
import { useAnalyticsQuery, useCoursesQuery, useCurrentPlanQuery, useGeneratePlanMutation } from '@/store/api';
import { errorMessage } from '@/lib/utils';
import { PlanItem } from '@/types';

function DashboardContent() {
  const analytics = useAnalyticsQuery();
  const courses = useCoursesQuery({ page: 1, limit: 6 });
  const plan = useCurrentPlanQuery();
  const [generate, generation] = useGeneratePlanMutation();
  const enrolledCourses = courses.data?.data.filter((course) => course.enrollments?.some((enrollment) => enrollment.status === 'ACTIVE')) ?? [];
  const recommended = plan.data?.items.filter((item) => item.status !== 'DEFERRED' && item.status !== 'DISMISSED' && item.status !== 'COMPLETED') ?? [];
  const focus = recommended[0] as PlanItem | undefined;
  const makePlan = async () => {
    try {
      await generate({}).unwrap();
      toast.success('Your study plan is ready.');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  const metrics = analytics.data?.measured;

  return (
    <AppShell roles={['STUDENT']}>
      <PageHeader
        eyebrow="YOUR LEARNING SPACE"
        title="A good day to make progress."
        description="Your next step is shaped by what you’ve already learned."
        action={
          <div className="flex flex-wrap gap-2">
            <Link className="btn btn-primary" href="/student/ai-chat"><Sparkles size={15} /> Chat with AI</Link>
            <Link className="btn btn-secondary" href="/student/learning-path"><Activity size={15} /> View study plan</Link>
          </div>
        }
      />

      {analytics.isLoading ? (
        <div className="grid grid-4"><LoadingState /><LoadingState /><LoadingState /><LoadingState /></div>
      ) : analytics.error ? (
        <ErrorState message={errorMessage(analytics.error)} onRetry={() => analytics.refetch()} />
      ) : (
        <div className="grid grid-4">
          <MetricCard label="Average quiz score" value={metrics?.averageQuizScore === null ? '—' : `${metrics?.averageQuizScore ?? 0}%`} note={`${metrics?.submittedAttempts ?? 0} submitted attempts`} icon={<Brain size={17} />} />
          <MetricCard label="Topics to revisit" value={metrics?.needsPractice.length ?? 0} note="Based on saved quiz evidence" icon={<Target size={17} />} accent />
          <MetricCard label="Learning activities" value={metrics?.completedActivities ?? 0} note="Marked complete" icon={<CheckCircle2 size={17} />} />
          <MetricCard label="Active courses" value={metrics?.activeEnrollments ?? 0} note="Your current learning paths" icon={<BookOpenCheck size={17} />} />
        </div>
      )}

      <div className="split-grid mt-6">
        <Card as="section" className="card-pad">
          <div className="section-row mt-0 mb-3">
            <div>
              <h2 className="section-heading">Your next step</h2>
              <p className="section-caption">A focused activity picked from your recent progress</p>
            </div>
            <Sparkles size={17} className="shrink-0 text-orange-600" />
          </div>
          {plan.isLoading ? (
            <LoadingState label="Building your plan" />
          ) : plan.error ? (
            <ErrorState message={errorMessage(plan.error)} onRetry={() => plan.refetch()} />
          ) : focus ? (
            <div className="recommendation">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="eyebrow">{focus.topic.course.title}</div>
                  <h3 className="mt-1.5 text-[17px] font-bold leading-snug text-foreground">{focus.lesson?.title ?? focus.topic.title}</h3>
                </div>
                <StatusBadge tone="teal">{focus.estimatedMinutes} min</StatusBadge>
              </div>
              <p className="recommendation-reason">{focus.reason}</p>
              <div className="recommendation-reason">
                <b>Why this:</b> Priority score {focus.priorityScore.toFixed(1)} · mastery evidence {focus.evidence.mastery ?? 0}% · target {focus.evidence.target ?? 70}%
              </div>
              <Link className="btn btn-primary btn-sm" href={focus.lessonId ? `/student/lessons/${focus.lessonId}?planItemId=${focus.id}` : '/student/courses'}>
                Start activity <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <EmptyState
              title="Let’s make a study plan"
              description="Enroll in a course, then get a short plan based on topic mastery and the time you have."
              action={<Button onClick={makePlan} disabled={generation.isLoading}>{generation.isLoading ? 'Making your plan…' : 'Generate study plan'}</Button>}
              icon={<Sparkles size={20} />}
            />
          )}
        </Card>

        <Card as="section" className="card-pad">
          <div className="section-row mt-0 mb-2">
            <div>
              <h2 className="section-heading">Today’s focus</h2>
              <p className="section-caption">A small set of helpful next steps</p>
            </div>
            <Clock3 size={17} className="shrink-0 text-orange-600" />
          </div>
          {plan.isLoading ? (
            <LoadingState label="Loading recommendations" />
          ) : recommended.length ? (
            recommended.slice(0, 3).map((item) => (
              <div className="task-row" key={item.id}>
                <span className="metric-icon !size-7"><BookOpenCheck size={14} /></span>
                <div className="task-main">
                  <p className="task-title">{item.lesson?.title ?? item.topic.title}</p>
                  <div className="task-detail">{item.topic.title}</div>
                </div>
                <span className="task-time">{item.estimatedMinutes}m</span>
              </div>
            ))
          ) : (
            <EmptyState
              title="Your focus list is clear"
              description="Generate a plan to see activities ranked by your learning evidence."
              action={<Button variant="outline" size="sm" onClick={makePlan} disabled={generation.isLoading}>Generate plan</Button>}
            />
          )}
          {plan.data && plan.data.deferredCount > 0 && (
            <>
              <Separator />
              <p className="section-caption">{plan.data.deferredCount} activities are deferred to respect prerequisites or your study-time limit.</p>
            </>
          )}
        </Card>
      </div>

      <div className="section-row">
        <div>
          <h2 className="section-heading">Continue learning</h2>
          <p className="section-caption">Courses you’re enrolled in</p>
        </div>
        <Link className="btn btn-quiet btn-sm" href="/student/courses">Browse courses <ArrowRight size={14} /></Link>
      </div>
      {courses.isLoading ? (
        <div className="grid grid-3"><LoadingState /><LoadingState /><LoadingState /></div>
      ) : courses.error ? (
        <ErrorState message={errorMessage(courses.error)} onRetry={() => courses.refetch()} />
      ) : enrolledCourses.length ? (
        <div className="grid grid-3">{enrolledCourses.slice(0, 3).map((course, index) => <CourseCard key={course.id} course={course} index={index} />)}</div>
      ) : (
        <Card>
          <EmptyState
            title="Your learning starts with a course"
            description="Choose a published course. Your quiz results and study plan will be saved to your profile."
            action={<Link className="btn btn-primary" href="/student/courses">Explore courses</Link>}
          />
        </Card>
      )}

      <div className="section-row">
        <div>
          <h2 className="section-heading">Topic mastery</h2>
          <p className="section-caption">Measured from your submitted answers</p>
        </div>
        <Link href="/student/analytics" className="btn btn-quiet btn-sm">See progress <ArrowRight size={14} /></Link>
      </div>
      <Card className="card-pad">
        {analytics.isLoading ? (
          <LoadingState />
        ) : analytics.error ? (
          <ErrorState message={errorMessage(analytics.error)} />
        ) : analytics.data?.mastery.length ? (
          <div className="grid grid-2">
            {analytics.data.mastery.slice(0, 6).map((item) => (
              <div key={item.topic.id} className="min-w-0">
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <span className="truncate text-xs font-semibold">{item.topic.title}</span>
                  <span className="section-caption shrink-0">{Math.round(item.masteryScore)}%</span>
                </div>
                <Progress value={item.masteryScore} tone={item.masteryScore < item.topic.masteryThreshold ? 'gold' : undefined} />
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No mastery data yet"
            description="Take a quiz to create your first topic-level progress record."
            action={<Link className="btn btn-secondary" href="/student/courses">Find a quiz</Link>}
          />
        )}
      </Card>
    </AppShell>
  );
}

export default function StudentDashboardPage() { return <DashboardContent />; }
