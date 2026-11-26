'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ClipboardCheck, Clock3 } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/navigation/app-shell';
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useQuizQuery, useStartAttemptMutation, useSubmitAttemptMutation } from '@/store/api';
import { errorMessage } from '@/lib/utils';
import { QuizQuestion } from '@/types';

function QuizContent() {
  const params = useParams<{ quizId: string }>();
  const router = useRouter();
  const query = useQuizQuery(params.quizId);
  const [start, startState] = useStartAttemptMutation();
  const [submit, submitState] = useSubmitAttemptMutation();
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [confidence, setConfidence] = useState<Record<string, 'LOW' | 'MEDIUM' | 'HIGH'>>({});
  const [deadlineAt, setDeadlineAt] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const finishingRef = useRef(false);
  const automaticSubmitStartedRef = useRef(false);
  const quiz = query.data;

  const begin = async () => {
    try {
      const keyName = `edupilot:attempt-key:${params.quizId}`;
      const idName = `edupilot:attempt-id:${params.quizId}`;
      const key = localStorage.getItem(keyName) ?? crypto.randomUUID();
      localStorage.setItem(keyName, key);
      const result = await start({ quizId: params.quizId, idempotencyKey: key }).unwrap();
      localStorage.setItem(idName, result.id);
      setAttemptId(result.id);
      setQuestions(result.questions);
      const answersKey = `edupilot:attempt-answers:${params.quizId}`;
      try {
        const saved = JSON.parse(localStorage.getItem(answersKey) ?? 'null') as { attemptId?: string; answers?: Record<string, string[]>; confidence?: Record<string, 'LOW' | 'MEDIUM' | 'HIGH'> } | null;
        setAnswers(saved?.attemptId === result.id && saved.answers ? saved.answers : {});
        setConfidence(saved?.attemptId === result.id && saved.confidence ? saved.confidence : {});
      } catch {
        setAnswers({});
        setConfidence({});
      }
      setDeadlineAt(Date.parse(result.expiresAt));
      finishingRef.current = false;
      automaticSubmitStartedRef.current = false;
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const toggleAnswer = (questionId: string, optionId: string, multiple: boolean) => {
    const previous = answers[questionId] ?? [];
    const selected = multiple ? (previous.includes(optionId) ? previous.filter((item) => item !== optionId) : [...previous, optionId]) : [optionId];
    const next = { ...answers, [questionId]: selected };
    setAnswers(next);
    if (attemptId) localStorage.setItem(`edupilot:attempt-answers:${params.quizId}`, JSON.stringify({ attemptId, answers: next, confidence }));
  };

  const rateConfidence = (questionId: string, level: 'LOW' | 'MEDIUM' | 'HIGH') => {
    const next = { ...confidence, [questionId]: level };
    setConfidence(next);
    if (attemptId) localStorage.setItem(`edupilot:attempt-answers:${params.quizId}`, JSON.stringify({ attemptId, answers, confidence: next }));
  };

  const finish = useCallback(async (timeExpired = false) => {
    if (!attemptId || finishingRef.current) return;
    finishingRef.current = true;
    if (timeExpired) toast.message('Time is up. Submitting your saved answers now.');
    try {
      await submit({
        attemptId,
        answers: questions.map((question) => ({
          questionId: question.id,
          answer: answers[question.id] ?? [],
          ...(answers[question.id]?.length && confidence[question.id] ? { confidenceLevel: confidence[question.id] } : {}),
        })),
      }).unwrap();
      localStorage.removeItem(`edupilot:attempt-key:${params.quizId}`);
      localStorage.removeItem(`edupilot:attempt-id:${params.quizId}`);
      localStorage.removeItem(`edupilot:attempt-answers:${params.quizId}`);
      router.push(`/student/quizzes/results/${attemptId}`);
    } catch (error) {
      finishingRef.current = false;
      toast.error(errorMessage(error));
    }
  }, [answers, attemptId, confidence, params.quizId, questions, router, submit]);

  useEffect(() => {
    if (!attemptId || deadlineAt === null) return;
    const updateCountdown = () => {
      const seconds = Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000));
      setRemainingSeconds(seconds);
      if (seconds === 0 && !automaticSubmitStartedRef.current) {
        automaticSubmitStartedRef.current = true;
        void finish(true);
      }
    };
    updateCountdown();
    const interval = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(interval);
  }, [attemptId, deadlineAt, finish]);

  const timeLabel = remainingSeconds === null ? '' : `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`;

  return (
    <AppShell roles={['STUDENT']}>
      <Link href="/student/courses" className="btn btn-quiet btn-sm mb-3.5"><ArrowLeft size={14} /> Courses</Link>
      {query.isLoading ? (
        <LoadingState label="Loading quiz" />
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : quiz ? (
        <>
          <PageHeader
            eyebrow={quiz.course}
            title={quiz.title}
            description={`${quiz.description || 'Your score and topic mastery will be saved when you submit.'} ${quiz.questionCount} questions · 1 minute per question.`}
            action={<StatusBadge tone="gold"><Clock3 size={12} /> Up to {quiz.maxAttempts} attempts</StatusBadge>}
          />
          {!attemptId ? (
            <Card>
              <EmptyState
                title="Ready to check your understanding?"
                description={`${quiz.questionCount} ${quiz.randomized ? 'EduPilot AI questions randomly selected per attempt' : 'questions'} · you have ${quiz.questionCount} minutes (1 minute per question). Your answer key stays hidden until after submission.`}
                icon={<ClipboardCheck size={20} />}
                action={<Button onClick={begin} disabled={startState.isLoading}>{startState.isLoading ? 'Starting…' : `Start quiz · ${quiz.questionCount} min`}</Button>}
              />
            </Card>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
                <span className="section-caption">{questions.length} questions · 1 minute per question · unanswered questions count as skipped</span>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone={remainingSeconds !== null && remainingSeconds <= 60 ? 'gold' : 'teal'}>
                    <Clock3 size={12} /> {timeLabel} left
                  </StatusBadge>
                  <StatusBadge tone="teal">Attempt in progress</StatusBadge>
                </div>
              </div>

              <div className="grid gap-3">
                {questions.map((question, index) => (
                  <Card as="article" key={question.id} className="card-pad">
                    <div className="eyebrow">QUESTION {String(index + 1).padStart(2, '0')}</div>
                    <h2 className="mt-2 mb-3.5 text-[15px] font-semibold leading-normal break-words">{question.prompt}</h2>
                    <div className="grid gap-2">
                      {question.options.map((option) => {
                        const selected = answers[question.id]?.includes(option.id) ?? false;
                        return (
                          <label
                            key={option.id}
                            className={`flex items-center gap-2.5 rounded-xl border p-3 transition-colors ${
                              selected ? 'border-orange-300 bg-orange-50' : 'border-border bg-white hover:bg-stone-50/70'
                            } ${remainingSeconds === 0 ? 'cursor-not-allowed opacity-65' : 'cursor-pointer'}`}
                          >
                            <input
                              type={question.type === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'}
                              name={`question-${question.id}`}
                              checked={selected}
                              disabled={remainingSeconds === 0 || submitState.isLoading}
                              onChange={() => toggleAnswer(question.id, option.id, question.type === 'MULTIPLE_CHOICE')}
                              className="shrink-0 accent-orange-600"
                            />
                            <span className="min-w-0 flex-1 text-xs break-words">{option.text}</span>
                            {selected && <Check size={14} className="ml-auto shrink-0 text-orange-600" />}
                          </label>
                        );
                      })}
                    </div>
                    <fieldset className="mt-3.5 border-0 border-t border-border pt-3">
                      <legend className="section-caption pr-2">How confident are you in your answer?</legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {([['LOW', 'Not sure'], ['MEDIUM', 'Somewhat sure'], ['HIGH', 'Very sure']] as const).map(([level, label]) => (
                          <Button
                            key={level}
                            type="button"
                            variant={confidence[question.id] === level ? 'default' : 'outline'}
                            size="sm"
                            aria-pressed={confidence[question.id] === level}
                            disabled={remainingSeconds === 0 || submitState.isLoading}
                            onClick={() => rateConfidence(question.id, level)}
                          >
                            {label}
                          </Button>
                        ))}
                      </div>
                    </fieldset>
                  </Card>
                ))}
              </div>

              <div className="mt-4.5 flex flex-wrap items-center justify-between gap-3">
                <span className="section-caption">You can change answers until you submit or time runs out.</span>
                <Button onClick={() => void finish()} disabled={submitState.isLoading}>
                  {submitState.isLoading ? 'Saving your answers…' : remainingSeconds === 0 ? 'Retry timed submission' : 'Submit quiz'}
                </Button>
              </div>
            </>
          )}
        </>
      ) : null}
    </AppShell>
  );
}

export default function StudentQuizPage() { return <QuizContent />; }
