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
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useQuizAnswerExplanationsMutation, useResultQuery } from '@/store/api';
import { errorMessage } from '@/lib/utils';

function ResultContent() {
  const params = useParams<{ attemptId: string }>(); const query = useResultQuery(params.attemptId); const result = query.data;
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
  return <AppShell roles={['STUDENT']}>
    <Link href="/student/courses" className="btn btn-quiet btn-sm" style={{ marginBottom: 14 }}><ArrowLeft size={14} /> Courses</Link>
    {query.isLoading ? <LoadingState label="Loading quiz result" /> : query.error ? <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} /> : result ? <>
      <PageHeader eyebrow="QUIZ COMPLETE" title={result.quizTitle} description="Your answers are saved. Topic mastery and your study plan have been updated from this attempt." action={<StatusBadge tone={(result.score ?? 0) >= 70 ? 'teal' : 'gold'}>{Math.round(result.score ?? 0)}% score</StatusBadge>} />
      <section className="card card-pad" style={{ marginBottom: 16, background: 'linear-gradient(135deg, #fff7ed, #fff)' }}><div className="eyebrow">CONFIDENCE CHECK</div><h2 className="section-heading" style={{ marginTop: 5 }}>How sure were you?</h2>{confidenceRatings.length ? <><p className="section-caption">You rated {confidenceRatings.length} answered {confidenceRatings.length === 1 ? 'question' : 'questions'}. Use the pattern to choose what to review next.</p><div className="grid grid-2" style={{ marginTop: 12 }}><div className="recommendation"><strong>{confidentMisses}</strong><p className="recommendation-reason" style={{ marginBottom: 0 }}>{confidentMisses === 1 ? 'answer felt certain but was incorrect' : 'answers felt certain but were incorrect'}</p></div><div className="recommendation"><strong>{hesitantCorrect}</strong><p className="recommendation-reason" style={{ marginBottom: 0 }}>{hesitantCorrect === 1 ? 'correct answer felt uncertain' : 'correct answers felt uncertain'}</p></div></div><p className="section-caption" style={{ marginTop: 10 }}>{confidentMisses ? 'Review the highly confident misses first; they can point to a misconception.' : hesitantCorrect ? 'You may know more than you think. Revisit the concepts behind your hesitant correct answers.' : 'Your confidence matched your answers on this attempt.'}</p></> : <p className="section-caption">Choose a confidence level during your next quiz to see where you may need review and where you already understand the material.</p>}</section>
      <div className="card card-pad" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><div><div className="eyebrow">ANSWER REVIEW</div><p className="section-caption" style={{ marginTop: 4 }}>{explanationState.isLoading ? 'EduPilot AI is preparing an explanation for each submitted answer.' : aiExplanations ? `${aiExplanations.label} explanations are ready.` : explanationState.error ? 'AI explanations could not load. You can retry below.' : 'Preparing answer explanations…'}</p>{explanationState.error && !aiExplanations && <button className="btn btn-secondary btn-sm" style={{ marginTop: 7 }} onClick={() => { requestedAttempt.current = result.id; void requestExplanations({ attemptId: result.id }).unwrap().then(setAiExplanations).catch(() => undefined); }} disabled={explanationState.isLoading}>Retry AI explanations</button>}</div><Link className="btn btn-primary" href="/student/learning-path"><RotateCcw size={14} /> View updated plan</Link></div>
      <div className="grid" style={{ gap: 12 }}>{result.answers.map((answer, index) => { const aiExplanation = explanationByQuestion.get(answer.questionId); return <article key={`${answer.questionId}-${index}`} className="card card-pad"><div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}><span style={{ color: answer.isCorrect ? '#ea580c' : '#e11d48', marginTop: 2 }}>{answer.isCorrect ? <CheckCircle2 size={18} /> : <XCircle size={18} />}</span><div style={{ flex: 1 }}><div className="eyebrow">{answer.topic.title}{answer.confidenceLevel && <span className="badge" style={{ marginLeft: 7 }}>{answer.confidenceLevel.toLowerCase()} confidence</span>}</div><h2 style={{ fontSize: 14, margin: '4px 0 11px' }}><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{answer.prompt}</ReactMarkdown></h2><div className="grid" style={{ gap: 6 }}>{answer.options.map((option) => { const selected = answer.selected.includes(option.id); const correct = answer.correctAnswer.includes(option.id); return <div key={option.id} style={{ background: correct ? '#fff7ed' : selected ? '#fff1f2' : '#fefcfa', borderRadius: 8, padding: '8px 10px', fontSize: 12, color: correct ? '#9a3412' : selected ? '#9f1239' : '#78716c' }}>{option.text}{correct ? ' · Correct answer' : selected ? ' · Your answer' : ''}</div>; })}</div>{aiExplanation ? <div className="recommendation" style={{ marginTop: 11, background: '#f5f3ff' }}><div className="eyebrow">{aiExplanations?.label ?? 'EduPilot AI explanation'}</div><div className="recommendation-reason" style={{ margin: '6px 0 0' }}><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{aiExplanation}</ReactMarkdown></div></div> : explanationState.isLoading ? <p className="section-caption" style={{ marginTop: 11 }}>EduPilot AI is explaining this answer…</p> : answer.explanation ? <div className="recommendation-reason" style={{ margin: '11px 0 0' }}>{answer.explanation}</div> : null}{answer.explanation && aiExplanation && <details style={{ marginTop: 9 }}><summary className="section-caption" style={{ cursor: 'pointer' }}>Show course explanation</summary><div className="recommendation-reason" style={{ marginTop: 7 }}>{answer.explanation}</div></details>}</div></div></article>; })}</div>
    </> : <div className="card"><EmptyState title="Result not available" description="This attempt may not have been submitted yet." /></div>}
  </AppShell>;
}

export default function QuizResultPage() { return <ResultContent />; }
