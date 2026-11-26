'use client';

import { Activity, Brain, Target } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart, Cell } from 'recharts';
import { AppShell } from '@/components/navigation/app-shell';
import { Card, EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, Progress, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui';
import { useAnalyticsQuery } from '@/store/api';
import { formatDate, errorMessage } from '@/lib/utils';

function AnalyticsContent() {
  const query = useAnalyticsQuery();
  const data = query.data;
  const history = data?.quizHistory
    .filter((item) => item.score !== null && item.submittedAt)
    .map((item) => ({ name: formatDate(item.submittedAt), score: item.score, quiz: item.quiz.title })) ?? [];
  const mastery = data?.mastery.map((item) => ({ name: item.topic.title, score: Math.round(item.masteryScore), target: item.topic.masteryThreshold })) ?? [];

  return (
    <AppShell roles={['STUDENT']}>
      <PageHeader eyebrow="YOUR PROGRESS" title="See what’s taking shape." description="Progress is calculated from persisted quiz attempts, answer records, and completed activities." />
      {query.isLoading ? (
        <div className="grid grid-3"><LoadingState /><LoadingState /><LoadingState /></div>
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : data ? (
        <>
          <div className="grid grid-3">
            <MetricCard label="Average quiz score" value={data.measured.averageQuizScore === null ? '—' : `${data.measured.averageQuizScore}%`} note={`${data.measured.submittedAttempts} submitted quizzes`} icon={<Brain size={17} />} />
            <MetricCard label="Topics on track" value={data.measured.strengths.length} note="At or above the course mastery target" icon={<Target size={17} />} />
            <MetricCard label="Completed activities" value={data.measured.completedActivities} note={`${data.measured.activeEnrollments} active course enrollments`} icon={<Activity size={17} />} />
          </div>

          <div className="grid grid-2 mt-5">
            <Card as="section" className="card-pad">
              <div className="section-row mt-0 mb-2">
                <div>
                  <h2 className="section-heading">Quiz scores over time</h2>
                  <p className="section-caption">Each point is a submitted quiz attempt.</p>
                </div>
              </div>
              {history.length ? (
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={history} margin={{ top: 15, right: 10, left: -18, bottom: 3 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#78716c' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#78716c' }} />
                      <Tooltip formatter={(value) => [`${value}%`, 'Score']} labelFormatter={(label) => `Submitted ${label}`} />
                      <Line type="monotone" dataKey="score" stroke="#f97316" strokeWidth={2.5} dot={{ r: 4, fill: '#f97316', stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="chart-empty">Quiz score history will appear after your first submission.</div>
              )}
            </Card>

            <Card as="section" className="card-pad">
              <div className="section-row mt-0 mb-2">
                <div>
                  <h2 className="section-heading">Topic mastery</h2>
                  <p className="section-caption">Measured score compared with the course target.</p>
                </div>
              </div>
              {mastery.length ? (
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={mastery} layout="vertical" margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e7e5e4" />
                      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: '#78716c' }} />
                      <YAxis type="category" dataKey="name" width={96} tick={{ fontSize: 10, fill: '#78716c' }} />
                      <Tooltip formatter={(value) => [`${value}%`, 'Mastery']} />
                      <Bar dataKey="score" radius={[0, 5, 5, 0]} barSize={16}>
                        {mastery.map((item) => <Cell key={item.name} fill={item.score < item.target ? '#f59e0b' : '#f97316'} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="chart-empty">Topic mastery will appear after you complete a quiz.</div>
              )}
            </Card>
          </div>

          <div className="section-row">
            <div>
              <h2 className="section-heading">Topic overview</h2>
              <p className="section-caption">Strengths and practice areas use each course’s mastery threshold.</p>
            </div>
          </div>
          {data.mastery.length ? (
            <Card className="overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Topic</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Mastery</TableHead>
                    <TableHead>Recent accuracy</TableHead>
                    <TableHead>Evidence</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.mastery.map((item) => (
                    <TableRow key={item.topic.id}>
                      <TableCell className="font-semibold">{item.topic.title}</TableCell>
                      <TableCell>{item.topic.course.title}</TableCell>
                      <TableCell className="min-w-34">
                        <div className="flex items-center gap-2">
                          <div className="flex-1"><Progress value={item.masteryScore} tone={item.masteryScore < item.topic.masteryThreshold ? 'gold' : undefined} /></div>
                          <span>{Math.round(item.masteryScore)}%</span>
                        </div>
                      </TableCell>
                      <TableCell>{item.recentAccuracy === null ? 'Not measured' : `${Math.round(item.recentAccuracy)}%`}</TableCell>
                      <TableCell>{item.evidenceCount} answers</TableCell>
                      <TableCell>
                        <StatusBadge tone={item.masteryScore >= item.topic.masteryThreshold ? 'teal' : 'gold'}>
                          {item.masteryScore >= item.topic.masteryThreshold ? 'On track' : 'Practice recommended'}
                        </StatusBadge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          ) : (
            <Card><EmptyState title="No topic data yet" description="Complete a course quiz to see measured mastery and accuracy here." /></Card>
          )}

          <div className="section-row">
            <div>
              <h2 className="section-heading">Quiz history</h2>
              <p className="section-caption">Your saved attempts, oldest to newest.</p>
            </div>
          </div>
          {data.quizHistory.length ? (
            <Card className="overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quiz</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Score</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...data.quizHistory].reverse().map((attempt, index) => (
                    <TableRow key={`${attempt.quiz.id}-${attempt.submittedAt}-${index}`}>
                      <TableCell className="font-semibold">{attempt.quiz.title}</TableCell>
                      <TableCell>{attempt.quiz.course.title}</TableCell>
                      <TableCell>{formatDate(attempt.submittedAt)}</TableCell>
                      <TableCell>
                        <StatusBadge tone={(attempt.score ?? 0) >= 70 ? 'teal' : 'gold'}>
                          {attempt.score === null ? '—' : `${Math.round(attempt.score)}%`}
                        </StatusBadge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          ) : (
            <Card><EmptyState title="No quiz attempts yet" description="Once you submit your first quiz, your progress history will be saved here." /></Card>
          )}
        </>
      ) : null}
    </AppShell>
  );
}

export default function StudentAnalyticsPage() { return <AnalyticsContent />; }
