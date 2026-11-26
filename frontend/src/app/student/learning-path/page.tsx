'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, BadgeCheck, CalendarDays, Clock3, Lightbulb, ListChecks, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/navigation/app-shell';
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, Progress, Select, Separator, StatusBadge } from '@/components/ui';
import { useCurrentPlanQuery, useGeneratePlanMutation, useUpdatePlanItemMutation } from '@/store/api';
import { errorMessage } from '@/lib/utils';

function LearningPathContent() {
  const plan = useCurrentPlanQuery();
  const [generate, generation] = useGeneratePlanMutation();
  const [update, updateResult] = useUpdatePlanItemMutation();
  const [minutes, setMinutes] = useState(30);

  const makePlan = async () => {
    try {
      await generate({ availableMinutes: minutes }).unwrap();
      toast.success('Study plan updated with your time budget.');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const changeStatus = async (id: string, status: 'ACCEPTED' | 'DISMISSED' | 'COMPLETED') => {
    try {
      await update({ id, status }).unwrap();
      toast.success(status === 'ACCEPTED' ? 'Added to your focus list.' : status === 'DISMISSED' ? 'Activity dismissed.' : 'Activity completed.');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const items = plan.data?.items ?? [];
  const recommended = items.filter((item) => item.status !== 'DEFERRED');
  const deferred = items.filter((item) => item.status === 'DEFERRED');

  return (
    <AppShell roles={['STUDENT']}>
      <PageHeader
        eyebrow="PERSONAL STUDY PLAN"
        title="A practical next step."
        description="Your plan ranks activities by mastery evidence, recent answers, prerequisites, and time available."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="minutes">Available study time</label>
            <div className="w-34">
              <Select id="minutes" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>60 minutes</option>
              </Select>
            </div>
            <Button onClick={makePlan} disabled={generation.isLoading}>
              <Sparkles size={15} /> {generation.isLoading ? 'Planning…' : 'Refresh plan'}
            </Button>
          </div>
        }
      />

      {plan.isLoading ? (
        <LoadingState label="Loading your study plan" />
      ) : plan.error ? (
        <ErrorState message={errorMessage(plan.error)} onRetry={() => plan.refetch()} />
      ) : plan.data ? (
        <>
          <Card as="section" className="card-pad mb-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="metric-icon"><CalendarDays size={17} /></span>
                <div className="min-w-0">
                  <div className="section-heading">Version {plan.data.version} · today’s time budget</div>
                  <div className="section-caption">Your plan is saved and can be updated as your learning changes.</div>
                </div>
              </div>
              <div className="min-w-0 w-full sm:w-56">
                <div className="mb-1.5 flex justify-between text-[11px] font-medium">
                  <span>{plan.data.usedMinutes} min planned</span>
                  <span>{plan.data.budgetMinutes} min</span>
                </div>
                <Progress value={plan.data.budgetMinutes ? (100 * plan.data.usedMinutes) / plan.data.budgetMinutes : 0} />
              </div>
            </div>
          </Card>

          <div className="grid grid-2 items-start">
            <Card as="section" className="card-pad">
              <div className="section-row mt-0 mb-2">
                <div>
                  <h2 className="section-heading">Recommended activities</h2>
                  <p className="section-caption">Sorted by the engine’s explicit priority score.</p>
                </div>
                <ListChecks size={18} className="shrink-0 text-orange-500" />
              </div>
              {recommended.length ? (
                recommended.map((item) => (
                  <article key={item.id} className="task-row items-start">
                    <span className="metric-icon mt-0.5 !size-7.5"><Lightbulb size={15} /></span>
                    <div className="task-main">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="task-title">{item.lesson?.title ?? item.topic.title}</h3>
                        <StatusBadge tone={item.status === 'COMPLETED' ? 'teal' : item.status === 'DISMISSED' ? 'red' : item.status === 'ACCEPTED' ? 'gold' : 'neutral'}>
                          {item.status.toLowerCase()}
                        </StatusBadge>
                      </div>
                      <div className="task-detail">{item.topic.course.title} · {item.topic.title} · priority {item.priorityScore.toFixed(1)} · {item.estimatedMinutes} min</div>
                      <p className="recommendation-reason mb-2">{item.reason}</p>
                      <div className="text-[11px] text-muted-foreground">
                        Evidence: mastery {item.evidence.mastery ?? '—'}% · recent accuracy {item.evidence.recentAccuracy ?? 'not measured'} · target {item.evidence.target}%
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {item.lessonId && item.status !== 'COMPLETED' && item.status !== 'DISMISSED' && (
                          <Link className="btn btn-secondary btn-sm" href={`/student/lessons/${item.lessonId}?planItemId=${item.id}`}>
                            Open lesson <ArrowRight size={13} />
                          </Link>
                        )}
                        {item.status === 'PENDING' && (
                          <Button variant="ghost" size="sm" disabled={updateResult.isLoading} onClick={() => changeStatus(item.id, 'ACCEPTED')}>
                            Add to focus list
                          </Button>
                        )}
                        {(item.status === 'PENDING' || item.status === 'ACCEPTED') && (
                          <Button variant="ghost" size="sm" disabled={updateResult.isLoading} onClick={() => changeStatus(item.id, 'DISMISSED')}>
                            Dismiss
                          </Button>
                        )}
                        {item.status === 'COMPLETED' && (
                          <span className="section-caption inline-flex items-center gap-1">
                            <BadgeCheck size={13} /> Completed
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="task-time inline-flex items-center gap-1">
                      <Clock3 size={12} /> {item.estimatedMinutes}m
                    </span>
                  </article>
                ))
              ) : (
                <EmptyState
                  title="No activities fit this plan yet"
                  description="Enroll in a published course with lessons to get recommendations based on real topic evidence."
                  action={<Link className="btn btn-secondary" href="/student/courses">Browse courses</Link>}
                />
              )}
            </Card>

            <Card as="aside" className="card-pad">
              <div className="section-row mt-0 mb-2">
                <div>
                  <h2 className="section-heading">Deferred for now</h2>
                  <p className="section-caption">The planner explains what it held back.</p>
                </div>
                <Clock3 size={17} className="shrink-0 text-amber-700" />
              </div>
              {deferred.length ? (
                deferred.map((item) => (
                  <div key={item.id} className="recommendation mb-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="m-0 text-xs font-semibold">{item.lesson?.title ?? item.topic.title}</h3>
                      <StatusBadge tone="gold">{item.estimatedMinutes}m</StatusBadge>
                    </div>
                    <div className="task-detail">{item.topic.title} · priority {item.priorityScore.toFixed(1)}</div>
                    <p className="recommendation-reason mb-0">{item.reason}</p>
                  </div>
                ))
              ) : (
                <EmptyState title="Nothing deferred" description="Your current activities fit the selected window and prerequisites." />
              )}
              <Separator />
              <p className="section-caption">A new quiz updates mastery evidence. Generate a fresh plan to recalculate rankings.</p>
            </Card>
          </div>
        </>
      ) : (
        <Card>
          <EmptyState
            title="Your plan starts with a course"
            description="Enroll in a course, then generate an adaptive study plan from saved mastery data."
            action={<Link className="btn btn-primary" href="/student/courses">Explore courses</Link>}
          />
        </Card>
      )}
    </AppShell>
  );
}

export default function LearningPathPage() { return <LearningPathContent />; }
