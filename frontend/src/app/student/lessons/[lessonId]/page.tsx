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
import { ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useExplanationMutation, useLessonQuery, useTeachBackMutation, useUpdatePlanItemMutation } from '@/store/api';
import { errorMessage } from '@/lib/utils';

function LessonContent() {
  const params = useParams<{ lessonId: string }>(); const search = useSearchParams(); const router = useRouter();
  const query = useLessonQuery(params.lessonId); const [markComplete, completeState] = useUpdatePlanItemMutation(); const [explain, explainState] = useExplanationMutation();
  const [explanation, setExplanation] = useState<{ title: string; explanation: string; keyPoints: string[]; label: string } | null>(null);
  const [teachBackText, setTeachBackText] = useState(''); const [checkTeachBack, teachBackState] = useTeachBackMutation();
  const [teachBackResult, setTeachBackResult] = useState<{ score: number; strength: string; gaps: string[]; nextStep: string; practiceQuestion: string; label: string } | null>(null);
  const planItemId = search.get('planItemId'); const lesson = query.data;
  const finish = async () => {
    if (!planItemId) return;
    try { await markComplete({ id: planItemId, status: 'COMPLETED' }).unwrap(); toast.success('Lesson marked complete.'); router.push('/student/learning-path'); }
    catch (error) { toast.error(errorMessage(error)); }
  };
  const getHelp = async () => { if (!lesson) return; try { setExplanation(await explain({ topicId: lesson.topic.id, lessonId: lesson.id, readingLevel: 'beginner' }).unwrap()); } catch (error) { toast.error(errorMessage(error)); } };
  const runTeachBack = async () => { if (!lesson || teachBackText.trim().length < 20) return; try { setTeachBackResult(await checkTeachBack({ lessonId: lesson.id, explanation: teachBackText.trim() }).unwrap()); } catch (error) { toast.error(errorMessage(error)); } };
  return <AppShell roles={['STUDENT']}>
    <Link href={planItemId ? '/student/learning-path' : `/student/courses`} className="btn btn-quiet btn-sm" style={{ marginBottom: 15 }}><ArrowLeft size={14} /> Back</Link>
    {query.isLoading ? <LoadingState label="Loading lesson" /> : query.error ? <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} /> : lesson ? <>
      <PageHeader eyebrow={`${lesson.course.title} · ${lesson.topic.title}`} title={lesson.title} description={lesson.topic.description} action={<StatusBadge tone="teal"><Clock3 size={12} /> {lesson.estimatedMinutes} minutes</StatusBadge>} />
      <div className="grid grid-2" style={{ gridTemplateColumns: 'minmax(0,1.6fr) minmax(230px,.75fr)', alignItems: 'start' }}>
        <article className="card card-pad"><div style={{ fontSize: 14, lineHeight: 1.85, color: '#44403c' }}><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{lesson.content}</ReactMarkdown></div>{Array.isArray(lesson.objectives) && lesson.objectives.length > 0 && <div className="recommendation" style={{ marginTop: 24 }}><div className="eyebrow">LEARNING OBJECTIVES</div><ul style={{ margin: '8px 0 0', paddingLeft: 18, color: '#44403c', fontSize: 12 }}>{lesson.objectives.map((objective, index) => <li key={index}>{String(objective)}</li>)}</ul></div>}
          {explanation && <div className="card card-pad" style={{ marginTop: 22, background: 'var(--orange-50)', boxShadow: 'none' }}><div className="eyebrow">{explanation.label}</div><h2 className="section-heading" style={{ marginTop: 5 }}>{explanation.title}</h2><div style={{ color: '#44403c' }}><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{explanation.explanation}</ReactMarkdown></div><ul style={{ paddingLeft: 18, color: '#44403c' }}>{explanation.keyPoints.map((point) => <li key={point}><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{point}</ReactMarkdown></li>)}</ul></div>}
        </article>
        <aside className="card card-pad"><div className="metric-icon"><BookOpenCheck size={17} /></div><h2 className="section-heading" style={{ marginTop: 13 }}>Take a moment to check in</h2><p className="section-caption">Can you explain the key idea in your own words? Try an example before moving on.</p><div className="divider" /><Link className="btn btn-primary" style={{ width: '100%' }} href={`/student/ai-chat?courseId=${lesson.course.id}&lessonId=${lesson.id}`}><Lightbulb size={15} /> Ask AI about this lesson</Link><button className="btn btn-secondary" style={{ width: '100%', marginTop: 9 }} onClick={getHelp} disabled={explainState.isLoading}><Lightbulb size={15} />{explainState.isLoading ? 'Preparing explanation…' : 'Explain this more simply'}</button>{planItemId && <button className="btn btn-primary" style={{ width: '100%', marginTop: 9 }} onClick={finish} disabled={completeState.isLoading}>{completeState.isLoading ? 'Saving…' : 'Mark activity complete'}</button>}{!planItemId && <Link className="btn btn-quiet" style={{ width: '100%', marginTop: 9 }} href={`/student/courses/${lesson.course.id}`}>Back to course</Link>}</aside>
      </div>
      <section className="card card-pad" style={{ marginTop: 18, background: 'linear-gradient(135deg, #fff7ed, #fff)' }}><div className="section-row" style={{ alignItems: 'flex-start' }}><div><div className="eyebrow">ACTIVE RECALL</div><h2 className="section-heading" style={{ marginTop: 5 }}>Teach it back</h2><p className="section-caption">Explain this lesson from memory. EduPilot AI checks your explanation against the lesson objectives and gives you one next step.</p></div><span className="metric-icon"><Sparkles size={17} /></span></div><label className="field" htmlFor="teach-back-answer"><span className="field-label">Your explanation</span><textarea id="teach-back-answer" className="textarea" rows={5} minLength={20} maxLength={1800} placeholder="In my own words, the main idea is…" value={teachBackText} onChange={(event) => { setTeachBackText(event.target.value); setTeachBackResult(null); }} /><span className="section-caption">{teachBackText.length}/1800 · write at least 20 characters</span></label><button className="btn btn-primary" onClick={runTeachBack} disabled={teachBackText.trim().length < 20 || teachBackState.isLoading}><Sparkles size={14} />{teachBackState.isLoading ? 'Checking your understanding…' : 'Review my teach-back'}</button>{teachBackResult && <div className="recommendation" style={{ marginTop: 16, background: '#fff' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><div><div className="eyebrow">{teachBackResult.label}</div><p style={{ margin: '5px 0 0', fontWeight: 700, fontSize: 13 }}>Understanding check · {teachBackResult.score}/100</p></div><span className="badge badge-teal">Your own words matter more than perfect wording</span></div><div className="divider" /><p className="recommendation-reason"><strong>What you understood:</strong> {teachBackResult.strength}</p>{teachBackResult.gaps.length > 0 && <div className="recommendation-reason"><strong>Worth revisiting:</strong><ul style={{ margin: '5px 0 0', paddingLeft: 18 }}>{teachBackResult.gaps.map((gap) => <li key={gap}>{gap}</li>)}</ul></div>}<p className="recommendation-reason"><strong>Next step:</strong> {teachBackResult.nextStep}</p><div className="recommendation" style={{ marginTop: 9, background: 'var(--orange-50)' }}><div className="eyebrow">TRY THIS</div><p className="recommendation-reason" style={{ marginBottom: 0 }}>{teachBackResult.practiceQuestion}</p></div></div>}</section>
    </> : null}
  </AppShell>;
}

export default function StudentLessonPage() { return <LessonContent />; }
