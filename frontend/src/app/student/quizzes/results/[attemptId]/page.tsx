'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { AppShell } from '@/components/navigation/app-shell';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useQuizAnswerExplanationsMutation, useResultQuery } from '@/store/api';
import { errorMessage } from '@/lib/utils';

function ResultContent() {
  const params = useParams<{ attemptId: string }>();
  const query = useResultQuery(params.attemptId);
  const result = query.data;
  const [requestExplanations, explanationState] = useQuizAnswerExplanationsMutation();
  const [aiExplanations, setAiExplanations] = useState<{ label: string; explanations: Array<{ questionId: string; explanation: string }> } | null>(null);
  const requestedAttempt = useRef<string | null>(null);

  useEffect(() => {
    if (!result || requestedAttempt.current === result.id) return;
    requestedAttempt.current = result.id;
    void requestExplanations({ attemptId: result.id }).unwrap().then(setAiExplanations).catch(() => { requestedAttempt.current = null; });
  }, [requestExplanations, result]);

  const explanationByQuestion = new Map(aiExplanations?.explanations.map((item) => [item.questionId, item.explanation]) ?? []);
  const confidenceRatings = result?.answers.filter((answer) => answer.confidenceLevel) ?? [];
  const confidentMisses = confidenceRatings.filter((answer) => answer.confidenceLevel === 'HIGH' && !answer.isCorrect).length;
  const hesitantCorrect = confidenceRatings.filter((answer) => answer.confidenceLevel === 'LOW' && answer.isCorrect).length;

  return (
    <AppShell roles={['STUDENT']}>
      <Link href="/student/courses" className="btn btn-quiet btn-sm mb-3.5"><ArrowLeft size={14} /> Courses</Link>
      {query.isLoading ? (
        <LoadingState label="Loading quiz result" />
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : result ? (
        <>
          <PageHeader
            eyebrow="QUIZ COMPLETE"
            title={result.quizTitle}
            description="Your answers are saved. Topic mastery and your study plan have been updated from this attempt."
            action={<StatusBadge tone={(result.score ?? 0) >= 70 ? 'teal' : 'gold'}>{Math.round(result.score ?? 0)}% score</StatusBadge>}
          />

          <Card as="section" className="card-pad mb-4 bg-gradient-to-br from-orange-50 to-white">
            <div className="eyebrow">CONFIDENCE CHECK</div>
            <h2 className="section-heading mt-1.5">How sure were you?</h2>
            {confidenceRatings.length ? (
              <>
                <p className="section-caption">You rated {confidenceRatings.length} answered {confidenceRatings.length === 1 ? 'question' : 'questions'}. Use the pattern to choose what to review next.</p>
                <div className="grid grid-2 mt-3">
                  <div className="recommendation">
                    <strong>{confidentMisses}</strong>
                    <p className="recommendation-reason mb-0">{confidentMisses === 1 ? 'answer felt certain but was incorrect' : 'answers felt certain but were incorrect'}</p>
                  </div>
                  <div className="recommendation">
                    <strong>{hesitantCorrect}</strong>
                    <p className="recommendation-reason mb-0">{hesitantCorrect === 1 ? 'correct answer felt uncertain' : 'correct answers felt uncertain'}</p>
                  </div>
                </div>
                <p className="section-caption mt-2.5">
                  {confidentMisses
                    ? 'Review the highly confident misses first; they can point to a misconception.'
                    : hesitantCorrect
                      ? 'You may know more than you think. Revisit the concepts behind your hesitant correct answers.'
                      : 'Your confidence matched your answers on this attempt.'}
                </p>
              </>
            ) : (
              <p className="section-caption">Choose a confidence level during your next quiz to see where you may need review and where you already understand the material.</p>
            )}
          </Card>

          <Card className="card-pad mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="eyebrow">ANSWER REVIEW</div>
              <p className="section-caption mt-1">
                {explanationState.isLoading
                  ? 'EduPilot AI is preparing an explanation for each submitted answer.'
                  : aiExplanations
                    ? `${aiExplanations.label} explanations are ready.`
                    : explanationState.error
                      ? 'AI explanations could not load. You can retry below.'
                      : 'Preparing answer explanations…'}
              </p>
              {explanationState.error && !aiExplanations && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    requestedAttempt.current = result.id;
                    void requestExplanations({ attemptId: result.id }).unwrap().then(setAiExplanations).catch(() => undefined);
                  }}
                  disabled={explanationState.isLoading}
                >
                  Retry AI explanations
                </Button>
              )}
            </div>
            <Link className="btn btn-primary" href="/student/learning-path"><RotateCcw size={14} /> View updated plan</Link>
          </Card>

          <div className="grid gap-3">
            {result.answers.map((answer, index) => {
              const aiExplanation = explanationByQuestion.get(answer.questionId);
              return (
                <Card as="article" key={`${answer.questionId}-${index}`} className="card-pad">
                  <div className="flex items-start gap-3">
                    <span className={`mt-0.5 shrink-0 ${answer.isCorrect ? 'text-orange-600' : 'text-rose-600'}`}>
                      {answer.isCorrect ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="eyebrow flex flex-wrap items-center gap-2">
                        <span>{answer.topic.title}</span>
                        {answer.confidenceLevel && <Badge>{answer.confidenceLevel.toLowerCase()} confidence</Badge>}
                      </div>
                      <h2 className="prose-content mt-1 mb-3 text-sm font-semibold">
                        <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{answer.prompt}</ReactMarkdown>
                      </h2>
                      <div className="grid gap-1.5">
                        {answer.options.map((option) => {
                          const selected = answer.selected.includes(option.id);
                          const correct = answer.correctAnswer.includes(option.id);
                          return (
                            <div
                              key={option.id}
                              className={`rounded-lg px-3 py-2 text-xs break-words ${
                                correct ? 'bg-orange-50 text-orange-900 font-medium' : selected ? 'bg-rose-50 text-rose-800 font-medium' : 'bg-stone-50 text-stone-600'
                              }`}
                            >
                              {option.text}{correct ? ' · Correct answer' : selected ? ' · Your answer' : ''}
                            </div>
                          );
                        })}
                      </div>
                      {aiExplanation ? (
                        <div className="recommendation mt-3 !bg-orange-50/80">
                          <div className="eyebrow">{aiExplanations?.label ?? 'EduPilot AI explanation'}</div>
                          <div className="recommendation-reason prose-content mt-1.5 mb-0">
                            <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{aiExplanation}</ReactMarkdown>
                          </div>
                        </div>
                      ) : explanationState.isLoading ? (
                        <p className="section-caption mt-3">EduPilot AI is explaining this answer…</p>
                      ) : answer.explanation ? (
                        <div className="recommendation-reason mt-3 mb-0">{answer.explanation}</div>
                      ) : null}
                      {answer.explanation && aiExplanation && (
                        <details className="mt-2.5">
                          <summary className="section-caption cursor-pointer">Show course explanation</summary>
                          <div className="recommendation-reason mt-2 mb-0">{answer.explanation}</div>
                        </details>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      ) : (
        <Card><EmptyState title="Result not available" description="This attempt may not have been submitted yet." /></Card>
      )}
    </AppShell>
  );
}

export default function QuizResultPage() { return <ResultContent />; }
