'use client';

import { useCourseAnalyticsQuery } from '@/store/api';
import { ErrorState, LoadingState, Progress } from '@/components/ui';
import { errorMessage } from '@/lib/utils';

type Analytics = { course: { id: string; title: string }; enrollmentCount: number; attempts: Array<{ score: number | null; student: { id: string; name: string }; quiz: { title: string }; submittedAt: string | null }>; topicMastery: Array<{ id: string; title: string; learnersMeasured: number; averageMastery: number | null }> };

export function CourseAnalyticsCard({ courseId }: { courseId: string }) {
  const query = useCourseAnalyticsQuery(courseId); const data = query.data as Analytics | undefined;
  if (query.isLoading) return <div className="card card-pad"><LoadingState label="Loading course analytics" /></div>;
  if (query.error) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  if (!data) return null;
  return <section className="card card-pad"><div className="section-row" style={{ margin: '0 0 13px' }}><div><h2 className="section-heading">{data.course.title}</h2><p className="section-caption">{data.enrollmentCount} enrolled learners · {data.attempts.length} submitted attempts</p></div></div>
    {data.topicMastery.length ? <div className="grid grid-2">{data.topicMastery.map((topic) => <div key={topic.id}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}><span style={{ fontSize: 11, fontWeight: 600 }}>{topic.title}</span><span className="section-caption">{topic.averageMastery === null ? 'Not measured' : `${Math.round(topic.averageMastery)}% · ${topic.learnersMeasured} learners`}</span></div><Progress value={topic.averageMastery ?? 0} /></div>)}</div> : <p className="section-caption">No topics are available yet.</p>}
    <div className="divider" /><h3 className="section-heading" style={{ fontSize: 13 }}>Recent submitted attempts</h3>{data.attempts.length ? <div className="table-wrap"><table><thead><tr><th>Student</th><th>Quiz</th><th>Score</th></tr></thead><tbody>{data.attempts.slice(0, 8).map((attempt, index) => <tr key={`${attempt.student.id}-${attempt.submittedAt}-${index}`}><td>{attempt.student.name}</td><td>{attempt.quiz.title}</td><td>{attempt.score === null ? '—' : `${Math.round(attempt.score)}%`}</td></tr>)}</tbody></table></div> : <p className="section-caption" style={{ marginTop: 9 }}>Scores appear after students submit a quiz.</p>}
  </section>;
}
