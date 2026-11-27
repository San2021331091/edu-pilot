'use client';

import { useCourseAnalyticsQuery } from '@/store/api';
import { Card, ErrorState, LoadingState, Progress, Separator, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui';
import { errorMessage } from '@/lib/utils';

type Analytics = {
  course: { id: string; title: string };
  enrollmentCount: number;
  attempts: Array<{ score: number | null; student: { id: string; name: string }; quiz: { title: string }; submittedAt: string | null }>;
  topicMastery: Array<{ id: string; title: string; learnersMeasured: number; averageMastery: number | null }>;
};

export function CourseAnalyticsCard({ courseId }: { courseId: string }) {
  const query = useCourseAnalyticsQuery(courseId);
  const data = query.data as Analytics | undefined;

  if (query.isLoading) return <Card className="card-pad"><LoadingState label="Loading course analytics" /></Card>;
  if (query.error) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  if (!data) return null;

  return (
    <Card as="section" className="card-pad">
      <div className="section-row mt-0 mb-3">
        <div>
          <h2 className="section-heading">{data.course.title}</h2>
          <p className="section-caption">{data.enrollmentCount} enrolled learners · {data.attempts.length} submitted attempts</p>
        </div>
      </div>

      {data.topicMastery.length ? (
        <div className="grid grid-2">
          {data.topicMastery.map((topic) => (
            <div key={topic.id} className="min-w-0">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold">{topic.title}</span>
                <span className="section-caption">
                  {topic.averageMastery === null ? 'Not measured' : `${Math.round(topic.averageMastery)}% · ${topic.learnersMeasured} learners`}
                </span>
              </div>
              <Progress value={topic.averageMastery ?? 0} />
            </div>
          ))}
        </div>
      ) : (
        <p className="section-caption">No topics are available yet.</p>
      )}

      <Separator />
      <h3 className="section-heading mb-2 text-[13px]">Recent submitted attempts</h3>
      {data.attempts.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead>Quiz</TableHead>
              <TableHead>Score</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.attempts.slice(0, 8).map((attempt, index) => (
              <TableRow key={`${attempt.student.id}-${attempt.submittedAt}-${index}`}>
                <TableCell>{attempt.student.name}</TableCell>
                <TableCell>{attempt.quiz.title}</TableCell>
                <TableCell>{attempt.score === null ? '—' : `${Math.round(attempt.score)}%`}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="section-caption mt-2">Scores appear after students submit a quiz.</p>
      )}
    </Card>
  );
}
