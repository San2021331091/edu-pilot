'use client';

import Link from 'next/link';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { ArrowLeft, BookOpenCheck, Clock3, Lightbulb, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { AppShell } from '@/components/navigation/app-shell';
import { Button, Card, ErrorState, Label, LoadingState, PageHeader, Separator, StatusBadge, Textarea } from '@/components/ui';
import { useExplanationMutation, useLessonQuery, useTeachBackMutation, useUpdatePlanItemMutation } from '@/store/api';
import { errorMessage } from '@/lib/utils';

function LessonContent() {
  const params = useParams<{ lessonId: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const query = useLessonQuery(params.lessonId);
  const [markComplete, completeState] = useUpdatePlanItemMutation();
  const [explain, explainState] = useExplanationMutation();
  const [explanation, setExplanation] = useState<{ title: string; explanation: string; keyPoints: string[]; label: string } | null>(null);
  const [teachBackText, setTeachBackText] = useState('');
  const [checkTeachBack, teachBackState] = useTeachBackMutation();
  const [teachBackResult, setTeachBackResult] = useState<{ score: number; strength: string; gaps: string[]; nextStep: string; practiceQuestion: string; label: string } | null>(null);
  const planItemId = search.get('planItemId');
  const lesson = query.data;

  const finish = async () => {
    if (!planItemId) return;
    try {
      await markComplete({ id: planItemId, status: 'COMPLETED' }).unwrap();
      toast.success('Lesson marked complete.');
      router.push('/student/learning-path');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const getHelp = async () => {
    if (!lesson) return;
    try {
      setExplanation(await explain({ topicId: lesson.topic.id, lessonId: lesson.id, readingLevel: 'beginner' }).unwrap());
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const runTeachBack = async () => {
    if (!lesson || teachBackText.trim().length < 20) return;
    try {
      setTeachBackResult(await checkTeachBack({ lessonId: lesson.id, explanation: teachBackText.trim() }).unwrap());
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <AppShell roles={['STUDENT']}>
      <Link href={planItemId ? '/student/learning-path' : '/student/courses'} className="btn btn-quiet btn-sm mb-3.5">
        <ArrowLeft size={14} /> Back
      </Link>
      {query.isLoading ? (
        <LoadingState label="Loading lesson" />
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : lesson ? (
        <>
          <PageHeader
            eyebrow={`${lesson.course.title} · ${lesson.topic.title}`}
            title={lesson.title}
            description={lesson.topic.description}
            action={<StatusBadge tone="teal"><Clock3 size={12} /> {lesson.estimatedMinutes} minutes</StatusBadge>}
          />
          <div className="split-grid">
            <Card as="article" className="card-pad">
              <div className="prose-content text-sm leading-[1.85] text-[#44403c]">
                <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{lesson.content}</ReactMarkdown>
              </div>
              {Array.isArray(lesson.objectives) && lesson.objectives.length > 0 && (
                <div className="recommendation mt-6">
                  <div className="eyebrow">LEARNING OBJECTIVES</div>
                  <ul className="mt-2 pl-4.5 text-xs text-[#44403c] space-y-1">
                    {lesson.objectives.map((objective, index) => <li key={index}>{String(objective)}</li>)}
                  </ul>
                </div>
              )}
              {explanation && (
                <Card className="card-pad mt-5 bg-orange-50/75 shadow-none">
                  <div className="eyebrow">{explanation.label}</div>
                  <h2 className="section-heading mt-1.5">{explanation.title}</h2>
                  <div className="prose-content mt-2 text-sm text-[#44403c]">
                    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{explanation.explanation}</ReactMarkdown>
                  </div>
                  <ul className="prose-content mt-2 pl-4.5 text-xs text-[#44403c] space-y-1">
                    {explanation.keyPoints.map((point) => (
                      <li key={point}><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{point}</ReactMarkdown></li>
                    ))}
                  </ul>
                </Card>
              )}
            </Card>

            <Card as="aside" className="card-pad">
              <div className="metric-icon"><BookOpenCheck size={17} /></div>
              <h2 className="section-heading mt-3">Take a moment to check in</h2>
              <p className="section-caption">Can you explain the key idea in your own words? Try an example before moving on.</p>
              <Separator />
              <div className="grid gap-2.5">
                <Link className="btn btn-primary w-full" href={`/student/ai-chat?courseId=${lesson.course.id}&lessonId=${lesson.id}`}>
                  <Lightbulb size={15} /> Ask AI about this lesson
                </Link>
                <Button variant="outline" className="w-full" onClick={getHelp} disabled={explainState.isLoading}>
                  <Lightbulb size={15} /> {explainState.isLoading ? 'Preparing explanation…' : 'Explain this more simply'}
                </Button>
                {planItemId ? (
                  <Button className="w-full" onClick={finish} disabled={completeState.isLoading}>
                    {completeState.isLoading ? 'Saving…' : 'Mark activity complete'}
                  </Button>
                ) : (
                  <Link className="btn btn-quiet w-full" href={`/student/courses/${lesson.course.id}`}>Back to course</Link>
                )}
              </div>
            </Card>
          </div>

          <Card as="section" className="card-pad mt-5 bg-gradient-to-br from-orange-50 to-white">
            <div className="section-row mt-0 items-start">
              <div>
                <div className="eyebrow">ACTIVE RECALL</div>
                <h2 className="section-heading mt-1">Teach it back</h2>
                <p className="section-caption">Explain this lesson from memory. EduPilot AI checks your explanation against the lesson objectives and gives you one next step.</p>
              </div>
              <span className="metric-icon"><Sparkles size={17} /></span>
            </div>
            <div className="field">
              <Label htmlFor="teach-back-answer">Your explanation</Label>
              <Textarea
                id="teach-back-answer"
                rows={5}
                minLength={20}
                maxLength={1800}
                placeholder="In my own words, the main idea is…"
                value={teachBackText}
                onChange={(event) => {
                  setTeachBackText(event.target.value);
                  setTeachBackResult(null);
                }}
              />
              <span className="section-caption">{teachBackText.length}/1800 · write at least 20 characters</span>
            </div>
            <Button onClick={runTeachBack} disabled={teachBackText.trim().length < 20 || teachBackState.isLoading}>
              <Sparkles size={14} /> {teachBackState.isLoading ? 'Checking your understanding…' : 'Review my teach-back'}
            </Button>
            {teachBackResult && (
              <div className="recommendation mt-4 !bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div>
                    <div className="eyebrow">{teachBackResult.label}</div>
                    <p className="mt-1 text-[13px] font-bold">Understanding check · {teachBackResult.score}/100</p>
                  </div>
                  <StatusBadge tone="teal">Your own words matter more than perfect wording</StatusBadge>
                </div>
                <Separator />
                <p className="recommendation-reason"><strong>What you understood:</strong> {teachBackResult.strength}</p>
                {teachBackResult.gaps.length > 0 && (
                  <div className="recommendation-reason">
                    <strong>Worth revisiting:</strong>
                    <ul className="mt-1 pl-4.5">{teachBackResult.gaps.map((gap) => <li key={gap}>{gap}</li>)}</ul>
                  </div>
                )}
                <p className="recommendation-reason"><strong>Next step:</strong> {teachBackResult.nextStep}</p>
                <div className="recommendation mt-2.5">
                  <div className="eyebrow">TRY THIS</div>
                  <p className="recommendation-reason mb-0">{teachBackResult.practiceQuestion}</p>
                </div>
              </div>
            )}
          </Card>
        </>
      ) : null}
    </AppShell>
  );
}

export default function StudentLessonPage() { return <LessonContent />; }
