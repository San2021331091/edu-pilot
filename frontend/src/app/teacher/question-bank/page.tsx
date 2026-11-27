'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Bot, Check, FileQuestion, Pencil, Sparkles, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/navigation/app-shell';
import { Button, Card, EmptyState, ErrorState, Input, Label, LoadingState, PageHeader, Select, StatusBadge, Textarea } from '@/components/ui';
import { useApproveQuestionMutation, useArchiveQuestionMutation, useCourseQuery, useCoursesQuery, useQuestionDraftsMutation, useQuestionsQuery, useUpdateQuestionMutation } from '@/store/api';
import { errorMessage } from '@/lib/utils';

type Question = { id: string; topicId: string; type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE'; prompt: string; options: Array<{ id: string; text: string }>; correctAnswer: string[]; explanation: string; status: string; isAiGenerated: boolean };

function QuestionCard({ question, topicTitle, onApprove, approvalLoading }: { question: Question; topicTitle: string; onApprove: () => void; approvalLoading: boolean }) {
  const [update, updateState] = useUpdateQuestionMutation();
  const [archive, archiveState] = useArchiveQuestionMutation();
  const [editing, setEditing] = useState(false);
  const [prompt, setPrompt] = useState(question.prompt);
  const [explanation, setExplanation] = useState(question.explanation);
  const [options, setOptions] = useState<Array<{ id: string; text: string }>>(question.options);
  const [correctAnswer, setCorrectAnswer] = useState<string[]>(question.correctAnswer);

  const toggleAnswer = (id: string) =>
    setCorrectAnswer((current) =>
      question.type === 'SINGLE_CHOICE' ? [id] : current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );

  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await update({ id: question.id, prompt: prompt.trim(), explanation: explanation.trim(), options, correctAnswer }).unwrap();
      setEditing(false);
      toast.success('Question updated.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const remove = async () => {
    if (!window.confirm('Archive this question? Existing quiz attempts will be preserved.')) return;
    try { await archive(question.id).unwrap(); toast.success('Question archived.'); } catch (error) { toast.error(errorMessage(error)); }
  };

  return (
    <Card as="article" className="card-pad">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="eyebrow">{topicTitle}</div>
          {!editing && <h3 className="mt-1.5 mb-3 text-[13.5px] font-semibold break-words">{question.prompt}</h3>}
        </div>
        <StatusBadge tone={question.status === 'PUBLISHED' ? 'teal' : 'gold'}>
          {question.isAiGenerated ? 'EduPilot AI draft' : question.status.toLowerCase()}
        </StatusBadge>
      </div>

      {editing ? (
        <form onSubmit={save}>
          <div className="field">
            <Label htmlFor={`prompt-${question.id}`}>Question</Label>
            <Textarea id={`prompt-${question.id}`} required minLength={4} value={prompt} onChange={(event) => setPrompt(event.target.value)} />
          </div>
          <div className="field">
            <Label>Answer options · select the correct answer{question.type === 'MULTIPLE_CHOICE' ? 's' : ''}</Label>
            <div className="grid grid-2">
              {options.map((option, index) => (
                <label key={option.id} className="recommendation flex items-center gap-2 p-2.5">
                  <input
                    type={question.type === 'SINGLE_CHOICE' ? 'radio' : 'checkbox'}
                    name={`answer-${question.id}`}
                    className="shrink-0 accent-orange-600"
                    checked={correctAnswer.includes(option.id)}
                    onChange={() => toggleAnswer(option.id)}
                  />
                  <span className="shrink-0 min-w-6 font-semibold text-xs">{option.id.toUpperCase()}.</span>
                  <Input
                    required
                    value={option.text}
                    aria-label={`Option ${option.id}`}
                    className="h-9 flex-1 min-w-0"
                    onChange={(event) => setOptions((all) => all.map((item, i) => (i === index ? { ...item, text: event.target.value } : item)))}
                  />
                </label>
              ))}
            </div>
          </div>
          <div className="field">
            <Label htmlFor={`explanation-${question.id}`}>Explanation</Label>
            <Textarea id={`explanation-${question.id}`} required minLength={4} value={explanation} onChange={(event) => setExplanation(event.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={updateState.isLoading || !correctAnswer.length}><Check size={13} /> Save question</Button>
            <Button variant="outline" size="sm" onClick={() => setEditing(false)}><X size={13} /> Cancel</Button>
          </div>
        </form>
      ) : (
        <>
          <div className="grid grid-2">
            {question.options.map((option) => (
              <div key={option.id} className="recommendation flex items-center justify-between gap-2 !bg-stone-50 !border-border p-2.5">
                <div className="min-w-0 break-words">
                  <span className="section-caption font-semibold">{option.id.toUpperCase()} · </span>
                  <span className="text-xs">{option.text}</span>
                </div>
                {question.correctAnswer.includes(option.id) && <Check size={14} className="shrink-0 text-emerald-600" />}
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            {question.status === 'DRAFT' && (
              <Button size="sm" disabled={approvalLoading} onClick={onApprove}><Check size={13} /> Approve and publish</Button>
            )}
            <Button variant="outline" size="sm" disabled={updateState.isLoading} onClick={() => setEditing(true)}><Pencil size={13} /> Edit</Button>
            <Button variant="ghost" size="sm" disabled={archiveState.isLoading} onClick={remove} aria-label="Archive question">
              <Trash2 size={13} /> Archive
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

function QuestionList({ courseId }: { courseId: string }) {
  const query = useQuestionsQuery(courseId);
  const [approve, approval] = useApproveQuestionMutation();
  const [draft, draftState] = useQuestionDraftsMutation();
  const course = useCourseQuery(courseId);
  const lessons = course.data?.topics.flatMap((topic) => topic.lessons.map((lesson) => ({ ...lesson, topicTitle: topic.title }))) ?? [];
  const activeQuestions = query.data?.filter((question) => question.status !== 'ARCHIVED') ?? [];
  const [lessonId, setLessonId] = useState('');

  const createDrafts = async () => {
    if (!lessonId) return;
    try {
      const result = (await draft({ lessonId, count: 5, difficulty: 'intermediate' }).unwrap()) as { questions: unknown[] };
      toast.success(`${result.questions.length} private AI drafts created. Review and approve them below.`);
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const approveQuestion = async (id: string) => {
    try { await approve(id).unwrap(); toast.success('Question approved and published.'); } catch (error) { toast.error(errorMessage(error)); }
  };

  return (
    <>
      <Card as="section" className="card-pad mb-4.5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="section-heading">Draft from a lesson</h2>
            <p className="section-caption">EduPilot AI generated questions stay private until you review and approve them.</p>
          </div>
          <StatusBadge tone="gold"><Bot size={12} /> Teacher approval required</StatusBadge>
        </div>
        <div className="mt-3.5 flex flex-wrap gap-2.5">
          <label className="sr-only" htmlFor="draft-lesson">Choose lesson</label>
          <div className="min-w-0 flex-[1_1_220px]">
            <Select id="draft-lesson" value={lessonId} onChange={(event) => setLessonId(event.target.value)}>
              <option value="">Choose a lesson</option>
              {lessons.map((lesson) => <option key={lesson.id} value={lesson.id}>{lesson.topicTitle} · {lesson.title}</option>)}
            </Select>
          </div>
          <Button variant="outline" className="max-sm:w-full" onClick={createDrafts} disabled={!lessonId || draftState.isLoading}>
            <Sparkles size={14} /> {draftState.isLoading ? 'Drafting…' : 'Draft 5 questions'}
          </Button>
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingState label="Loading question bank" />
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : activeQuestions.length ? (
        <div className="grid gap-3">
          {activeQuestions.map((question) => (
            <QuestionCard
              key={question.id}
              question={question}
              topicTitle={course.data?.topics.find((topic) => topic.id === question.topicId)?.title ?? 'Course question'}
              approvalLoading={approval.isLoading}
              onApprove={() => approveQuestion(question.id)}
            />
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            title="Your question bank is empty"
            description="Add teacher-written questions in a course workspace or draft questions from approved lesson material."
            icon={<FileQuestion size={19} />}
          />
        </Card>
      )}
    </>
  );
}

export default function TeacherQuestionBankPage() {
  const courses = useCoursesQuery({ page: 1, limit: 30 });
  const [selectedId, setSelectedId] = useState('');
  const [requestedId, setRequestedId] = useState('');
  const courseId = selectedId || (courses.data?.data.some((course) => course.id === requestedId) ? requestedId : '') || courses.data?.data[0]?.id || '';

  useEffect(() => {
    setRequestedId(new URLSearchParams(window.location.search).get('courseId') ?? '');
  }, []);

  return (
    <AppShell roles={['TEACHER']}>
      <PageHeader eyebrow="ASSESSMENT CONTENT" title="Question bank." description="Draft questions with EduPilot AI, review them, and use a random selection in each quiz attempt." />
      {courses.isLoading ? (
        <LoadingState label="Loading your courses" />
      ) : courses.error ? (
        <ErrorState message={errorMessage(courses.error)} onRetry={() => courses.refetch()} />
      ) : courses.data?.data.length ? (
        <>
          <div className="field mt-0 mb-5 max-w-md">
            <Label htmlFor="course-select">Course</Label>
            <Select id="course-select" value={courseId} onChange={(event) => setSelectedId(event.target.value)}>
              {courses.data.data.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
            </Select>
          </div>
          <QuestionList key={courseId} courseId={courseId} />
        </>
      ) : (
        <Card><EmptyState title="Create a course first" description="Question banks are organized by course and topic." /></Card>
      )}
    </AppShell>
  );
}
