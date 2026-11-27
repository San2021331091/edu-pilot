'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Archive, ArrowLeft, BookOpen, Check, ClipboardCheck, FileQuestion, Pencil, Plus, RotateCcw, Send, Sparkles, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { AppShell } from '@/components/navigation/app-shell';
import { Avatar, AvatarFallback, Button, Card, ErrorState, Input, Label, LoadingState, PageHeader, Select, StatusBadge, Textarea } from '@/components/ui';
import {
  useArchiveCourseMutation, useArchiveLessonMutation, useArchiveQuizMutation, useArchiveQuestionMutation,
  useCourseQuery, useCreateLessonMutation, useCreateQuizMutation, useCreateTopicMutation, useDeleteTopicMutation,
  usePublishQuizMutation, useRestoreQuizMutation, useUpdateCourseMutation, useUpdateLessonMutation,
  useUpdateQuizMutation, useUpdateTopicMutation, useQuestionsQuery,
} from '@/store/api';
import { errorMessage } from '@/lib/utils';

function TeacherCourseContent() {
  const params = useParams<{ courseId: string }>();
  const router = useRouter();
  const query = useCourseQuery(params.courseId);
  const questions = useQuestionsQuery(params.courseId);
  const [updateCourse] = useUpdateCourseMutation();
  const [archiveCourse, archiveCourseState] = useArchiveCourseMutation();
  const [createTopic, topicState] = useCreateTopicMutation();
  const [updateTopic] = useUpdateTopicMutation();
  const [deleteTopic] = useDeleteTopicMutation();
  const [createLesson, lessonState] = useCreateLessonMutation();
  const [updateLesson] = useUpdateLessonMutation();
  const [archiveLesson] = useArchiveLessonMutation();
  const [createQuiz, quizState] = useCreateQuizMutation();
  const [publishQuiz] = usePublishQuizMutation();
  const [updateQuiz] = useUpdateQuizMutation();
  const [archiveQuiz] = useArchiveQuizMutation();
  const [restoreQuiz] = useRestoreQuizMutation();
  const [archiveQuestion] = useArchiveQuestionMutation();

  const [topicTitle, setTopicTitle] = useState('');
  const [topicDescription, setTopicDescription] = useState('');
  const [prerequisiteIds, setPrerequisiteIds] = useState<string[]>([]);
  const [lessonTopic, setLessonTopic] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonContent, setLessonContent] = useState('');
  const [lessonMinutes, setLessonMinutes] = useState(15);
  const [quizTitle, setQuizTitle] = useState('');
  const [selectedQuestions, setSelectedQuestions] = useState<string[]>([]);
  const [questionsPerAttempt, setQuestionsPerAttempt] = useState(3);
  const initializedAiPool = useRef(false);
  const [editingCourse, setEditingCourse] = useState(false);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDescription, setCourseDescription] = useState('');
  const [editingTopic, setEditingTopic] = useState<string | null>(null);
  const [topicEditTitle, setTopicEditTitle] = useState('');
  const [topicEditDescription, setTopicEditDescription] = useState('');
  const [topicEditThreshold, setTopicEditThreshold] = useState(70);
  const [editingLesson, setEditingLesson] = useState<string | null>(null);
  const [lessonEditTitle, setLessonEditTitle] = useState('');
  const [lessonEditContent, setLessonEditContent] = useState('');
  const [lessonEditMinutes, setLessonEditMinutes] = useState(15);
  const [lessonEditStatus, setLessonEditStatus] = useState<'DRAFT' | 'PUBLISHED'>('PUBLISHED');
  const [editingQuiz, setEditingQuiz] = useState<string | null>(null);
  const [quizEditTitle, setQuizEditTitle] = useState('');
  const [quizEditDescription, setQuizEditDescription] = useState('');
  const [quizEditAttempts, setQuizEditAttempts] = useState(3);
  const [quizEditCount, setQuizEditCount] = useState(1);

  const course = query.data;
  const aiQuestionPool = useMemo(
    () => questions.data?.filter((question) => question.isAiGenerated && question.status === 'PUBLISHED') ?? [],
    [questions.data],
  );
  const selectedAiQuestionIds = selectedQuestions.filter((id) => aiQuestionPool.some((question) => question.id === id));

  useEffect(() => {
    if (!questions.isLoading && questions.data && !initializedAiPool.current) {
      initializedAiPool.current = true;
      setSelectedQuestions(aiQuestionPool.map((question) => question.id));
      setQuestionsPerAttempt(Math.min(3, aiQuestionPool.length) || 1);
    }
  }, [aiQuestionPool, questions.data, questions.isLoading]);

  useEffect(() => {
    if (selectedAiQuestionIds.length && questionsPerAttempt > selectedAiQuestionIds.length) {
      setQuestionsPerAttempt(selectedAiQuestionIds.length);
    }
  }, [questionsPerAttempt, selectedAiQuestionIds.length]);

  useEffect(() => {
    if (course) {
      setCourseTitle(course.title);
      setCourseDescription(course.description);
    }
  }, [course]);

  const saveTopic = async (event: FormEvent) => {
    event.preventDefault();
    if (!course) return;
    try {
      await createTopic({ courseId: course.id, title: topicTitle, description: topicDescription, order: course.topics.length, masteryThreshold: 70, prerequisiteTopicIds: prerequisiteIds }).unwrap();
      setTopicTitle('');
      setTopicDescription('');
      setPrerequisiteIds([]);
      toast.success('Topic added.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const saveLesson = async (event: FormEvent) => {
    event.preventDefault();
    if (!lessonTopic) return;
    try {
      await createLesson({ topicId: lessonTopic, title: lessonTitle, content: lessonContent, estimatedMinutes: lessonMinutes, objectives: [], status: 'PUBLISHED' }).unwrap();
      setLessonTitle('');
      setLessonContent('');
      toast.success('Lesson published.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const saveQuiz = async (event: FormEvent) => {
    event.preventDefault();
    if (!course || !selectedAiQuestionIds.length) return;
    const count = Math.min(questionsPerAttempt, selectedAiQuestionIds.length);
    try {
      const quiz = await createQuiz({
        courseId: course.id,
        title: quizTitle,
        description: `Each attempt draws ${count} random AI questions from the approved question pool.`,
        maxAttempts: 3,
        showExplanations: true,
        questionsPerAttempt: count,
        questionIds: selectedAiQuestionIds,
      }).unwrap();
      await publishQuiz(quiz.id).unwrap();
      setQuizTitle('');
      toast.success('Randomized AI quiz published for enrolled students.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const publishCourse = async () => {
    if (!course || course.status === 'ARCHIVED') return;
    try {
      await updateCourse({ id: course.id, status: course.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' }).unwrap();
      toast.success(course.status === 'PUBLISHED' ? 'Course moved to draft.' : 'Course published.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const saveCourse = async (event: FormEvent) => {
    event.preventDefault();
    if (!course) return;
    try {
      await updateCourse({ id: course.id, title: courseTitle.trim(), description: courseDescription.trim() }).unwrap();
      setEditingCourse(false);
      toast.success('Course details updated.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const doArchiveCourse = async () => {
    if (!course || !window.confirm(`Archive “${course.title}”? Students will no longer see it, and its learning history will be preserved.`)) return;
    try {
      await archiveCourse(course.id).unwrap();
      toast.success('Course archived.');
      router.push('/teacher/courses');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const startTopicEdit = (topic: NonNullable<typeof course>['topics'][number]) => {
    setEditingTopic(topic.id);
    setTopicEditTitle(topic.title);
    setTopicEditDescription(topic.description);
    setTopicEditThreshold(topic.masteryThreshold);
  };

  const saveTopicEdit = async (event: FormEvent, id: string) => {
    event.preventDefault();
    try {
      await updateTopic({ id, title: topicEditTitle.trim(), description: topicEditDescription.trim(), masteryThreshold: topicEditThreshold }).unwrap();
      setEditingTopic(null);
      toast.success('Topic updated.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const removeTopic = async (id: string, title: string) => {
    if (!window.confirm(`Delete topic “${title}”?`)) return;
    try { await deleteTopic(id).unwrap(); toast.success('Topic deleted.'); } catch (error) { toast.error(errorMessage(error)); }
  };

  const startLessonEdit = (lesson: NonNullable<typeof course>['topics'][number]['lessons'][number]) => {
    setEditingLesson(lesson.id);
    setLessonEditTitle(lesson.title);
    setLessonEditContent(lesson.content);
    setLessonEditMinutes(lesson.estimatedMinutes);
    setLessonEditStatus(lesson.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED');
  };

  const saveLessonEdit = async (event: FormEvent, id: string) => {
    event.preventDefault();
    try {
      await updateLesson({ id, title: lessonEditTitle.trim(), content: lessonEditContent.trim(), estimatedMinutes: lessonEditMinutes, status: lessonEditStatus }).unwrap();
      setEditingLesson(null);
      toast.success('Lesson updated.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const toggleLessonArchive = async (id: string, archived: boolean) => {
    try {
      if (archived) await updateLesson({ id, status: 'DRAFT' }).unwrap();
      else await archiveLesson(id).unwrap();
      toast.success(archived ? 'Lesson restored as a draft.' : 'Lesson archived.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const startQuizEdit = (quiz: NonNullable<typeof course>['quizzes'][number]) => {
    setEditingQuiz(quiz.id);
    setQuizEditTitle(quiz.title);
    setQuizEditDescription(quiz.description);
    setQuizEditAttempts(quiz.maxAttempts);
    setQuizEditCount(quiz.questionsPerAttempt ?? quiz._count.quizQuestions);
  };

  const saveQuizEdit = async (event: FormEvent, id: string) => {
    event.preventDefault();
    try {
      await updateQuiz({ id, title: quizEditTitle.trim(), description: quizEditDescription.trim(), maxAttempts: quizEditAttempts, questionsPerAttempt: quizEditCount }).unwrap();
      setEditingQuiz(null);
      toast.success('Quiz updated.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const toggleQuizPublish = async (id: string, published: boolean) => {
    try {
      if (published) await updateQuiz({ id, isPublished: false }).unwrap();
      else await publishQuiz(id).unwrap();
      toast.success(published ? 'Quiz unpublished.' : 'Quiz published.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const toggleQuizArchive = async (id: string, archived: boolean) => {
    try {
      if (archived) await restoreQuiz(id).unwrap();
      else if (window.confirm('Archive this quiz? Existing student attempts and scores will be preserved.')) await archiveQuiz(id).unwrap();
      toast.success(archived ? 'Quiz restored as a draft.' : 'Quiz archived.');
    } catch (error) { toast.error(errorMessage(error)); }
  };

  const removeQuestion = async (id: string) => {
    if (!window.confirm('Archive this question? Existing quiz attempts will be preserved.')) return;
    try { await archiveQuestion(id).unwrap(); toast.success('Question archived.'); } catch (error) { toast.error(errorMessage(error)); }
  };

  return (
    <AppShell roles={['TEACHER']}>
      <Link href="/teacher/courses" className="btn btn-quiet btn-sm mb-3.5"><ArrowLeft size={14} /> Courses</Link>
      {query.isLoading ? (
        <LoadingState label="Loading course workspace" />
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : course ? (
        <>
          {editingCourse && (
            <Card className="card-pad mb-4">
              <form onSubmit={saveCourse}>
                <div className="section-heading">Edit course details</div>
                <div className="field">
                  <Label htmlFor="edit-course-title">Course title</Label>
                  <Input id="edit-course-title" required minLength={3} maxLength={100} value={courseTitle} onChange={(event) => setCourseTitle(event.target.value)} />
                </div>
                <div className="field">
                  <Label htmlFor="edit-course-description">Description</Label>
                  <Textarea id="edit-course-description" required minLength={10} maxLength={2000} value={courseDescription} onChange={(event) => setCourseDescription(event.target.value)} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit"><Check size={14} /> Save changes</Button>
                  <Button variant="outline" onClick={() => setEditingCourse(false)}><X size={14} /> Cancel</Button>
                </div>
              </form>
            </Card>
          )}

          <PageHeader
            eyebrow={course.isAiGenerated ? 'EDUPILOT AI GENERATED COURSE' : 'COURSE WORKSPACE'}
            title={course.title}
            description={course.description}
            action={
              <div className="flex flex-wrap items-center gap-2">
                {course.isAiGenerated && <StatusBadge tone="gold">Review before publishing</StatusBadge>}
                <StatusBadge tone={course.status === 'PUBLISHED' ? 'teal' : 'gold'}>{course.status.toLowerCase()}</StatusBadge>
                <Button variant="outline" size="sm" onClick={() => setEditingCourse((value) => !value)}>
                  <Pencil size={13} /> Edit details
                </Button>
                {course.status === 'ARCHIVED' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => updateCourse({ id: course.id, status: 'DRAFT' }).unwrap().then(() => toast.success('Course restored as a draft.')).catch((error) => toast.error(errorMessage(error)))}
                  >
                    <RotateCcw size={13} /> Restore
                  </Button>
                ) : (
                  <>
                    <Button size="sm" onClick={publishCourse}>{course.status === 'PUBLISHED' ? 'Unpublish' : 'Publish course'}</Button>
                    <Button variant="ghost" size="sm" disabled={archiveCourseState.isLoading} onClick={doArchiveCourse}>
                      <Archive size={13} /> Archive
                    </Button>
                  </>
                )}
              </div>
            }
          />

          <div className="grid grid-2 items-start">
            <Card as="section" className="card-pad">
              <div className="section-row mt-0 mb-2.5">
                <div>
                  <h2 className="section-heading">Ordered topics</h2>
                  <p className="section-caption">Set prerequisites so students build foundations first.</p>
                </div>
                <BookOpen size={17} className="shrink-0 text-orange-500" />
              </div>

              {course.topics.length ? (
                course.topics.map((topic, index) => (
                  <div key={topic.id} className="task-row flex-wrap items-start">
                    <Avatar className="size-7 text-[11px]"><AvatarFallback>{index + 1}</AvatarFallback></Avatar>
                    {editingTopic === topic.id ? (
                      <form className="task-main w-full" onSubmit={(event) => saveTopicEdit(event, topic.id)}>
                        <div className="field"><Label>Title</Label><Input required value={topicEditTitle} onChange={(event) => setTopicEditTitle(event.target.value)} /></div>
                        <div className="field"><Label>Description</Label><Textarea required value={topicEditDescription} onChange={(event) => setTopicEditDescription(event.target.value)} /></div>
                        <div className="field"><Label>Mastery target (%)</Label><Input type="number" min={0} max={100} value={topicEditThreshold} onChange={(event) => setTopicEditThreshold(Number(event.target.value))} /></div>
                        <div className="flex flex-wrap gap-2">
                          <Button type="submit" size="sm"><Check size={13} /> Save</Button>
                          <Button variant="outline" size="sm" onClick={() => setEditingTopic(null)}>Cancel</Button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="task-main">
                          <p className="task-title">{topic.title}</p>
                          <div className="task-detail">{topic.lessons.length} lessons · target {topic.masteryThreshold}% mastery</div>
                          <p className="section-caption">{topic.description}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button variant="ghost" size="sm" aria-label={`Edit ${topic.title}`} onClick={() => startTopicEdit(topic)}><Pencil size={13} /></Button>
                          <Button variant="ghost" size="sm" aria-label={`Delete ${topic.title}`} onClick={() => removeTopic(topic.id, topic.title)}><Trash2 size={13} /></Button>
                        </div>
                      </>
                    )}
                  </div>
                ))
              ) : (
                <p className="section-caption">Start by creating a topic.</p>
              )}

              <form onSubmit={saveTopic} className="recommendation mt-4">
                <div className="section-heading">Add a topic</div>
                <div className="field">
                  <Label htmlFor="topic-title">Title</Label>
                  <Input id="topic-title" required minLength={2} value={topicTitle} onChange={(event) => setTopicTitle(event.target.value)} />
                </div>
                <div className="field">
                  <Label htmlFor="topic-description">Description / learning objective</Label>
                  <Textarea id="topic-description" required minLength={4} value={topicDescription} onChange={(event) => setTopicDescription(event.target.value)} />
                </div>
                {course.topics.length > 0 && (
                  <fieldset className="field border-0 p-0">
                    <legend className="field-label">Prerequisite topics</legend>
                    {course.topics.map((topic) => (
                      <label key={topic.id} className="my-1 flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          className="accent-orange-600"
                          checked={prerequisiteIds.includes(topic.id)}
                          onChange={(event) => setPrerequisiteIds((ids) => (event.target.checked ? [...ids, topic.id] : ids.filter((id) => id !== topic.id)))}
                        />
                        {topic.title}
                      </label>
                    ))}
                  </fieldset>
                )}
                <Button type="submit" size="sm" disabled={topicState.isLoading}><Plus size={13} /> Add topic</Button>
              </form>
            </Card>

            <Card as="section" className="card-pad">
              <div className="section-heading">Add a lesson</div>
              <p className="section-caption">Published lessons can be studied and recommended.</p>
              <form onSubmit={saveLesson}>
                <div className="field">
                  <Label htmlFor="lesson-topic">Topic</Label>
                  <Select id="lesson-topic" required value={lessonTopic} onChange={(event) => setLessonTopic(event.target.value)}>
                    <option value="">Choose a topic</option>
                    {course.topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}
                  </Select>
                </div>
                <div className="field">
                  <Label htmlFor="lesson-title">Lesson title</Label>
                  <Input id="lesson-title" required minLength={2} value={lessonTitle} onChange={(event) => setLessonTitle(event.target.value)} />
                </div>
                <div className="field">
                  <Label htmlFor="lesson-content">Lesson material</Label>
                  <Textarea id="lesson-content" required minLength={10} value={lessonContent} onChange={(event) => setLessonContent(event.target.value)} placeholder="Explain the idea, add an example, and state what students should be able to do." />
                </div>
                <div className="field">
                  <Label htmlFor="lesson-minutes">Estimated minutes</Label>
                  <Input id="lesson-minutes" type="number" min={1} max={240} value={lessonMinutes} onChange={(event) => setLessonMinutes(Number(event.target.value))} />
                </div>
                <Button type="submit" disabled={lessonState.isLoading || course.topics.length === 0}>
                  <Plus size={14} /> Publish lesson
                </Button>
              </form>

              {course.topics.map(
                (topic) =>
                  topic.lessons.length > 0 && (
                    <div key={topic.id} className="mt-4.5">
                      <div className="eyebrow">{topic.title}</div>
                      {topic.lessons.map((lesson) => (
                        <div key={lesson.id} className="task-row flex-wrap items-start">
                          <BookOpen size={15} className="mt-0.5 shrink-0 text-orange-500" />
                          {editingLesson === lesson.id ? (
                            <form className="task-main w-full" onSubmit={(event) => saveLessonEdit(event, lesson.id)}>
                              <div className="field"><Label>Title</Label><Input required value={lessonEditTitle} onChange={(event) => setLessonEditTitle(event.target.value)} /></div>
                              <div className="field"><Label>Lesson material</Label><Textarea required minLength={10} value={lessonEditContent} onChange={(event) => setLessonEditContent(event.target.value)} /></div>
                              <div className="grid grid-2">
                                <div className="field"><Label>Minutes</Label><Input type="number" min={1} max={240} value={lessonEditMinutes} onChange={(event) => setLessonEditMinutes(Number(event.target.value))} /></div>
                                <div className="field">
                                  <Label>Status</Label>
                                  <Select value={lessonEditStatus} onChange={(event) => setLessonEditStatus(event.target.value as 'DRAFT' | 'PUBLISHED')}>
                                    <option value="DRAFT">Draft</option>
                                    <option value="PUBLISHED">Published</option>
                                  </Select>
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <Button type="submit" size="sm"><Check size={13} /> Save</Button>
                                <Button variant="outline" size="sm" onClick={() => setEditingLesson(null)}>Cancel</Button>
                              </div>
                            </form>
                          ) : (
                            <>
                              <div className="task-main">
                                <div className="task-title">{lesson.title}</div>
                                <div className="task-detail">{lesson.estimatedMinutes} min</div>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <StatusBadge tone={lesson.status === 'PUBLISHED' ? 'teal' : 'gold'}>{lesson.status?.toLowerCase()}</StatusBadge>
                                <Button variant="ghost" size="sm" aria-label={`Edit ${lesson.title}`} onClick={() => startLessonEdit(lesson)}><Pencil size={13} /></Button>
                                <Button variant="ghost" size="sm" aria-label={`${lesson.status === 'ARCHIVED' ? 'Restore' : 'Archive'} ${lesson.title}`} onClick={() => toggleLessonArchive(lesson.id, lesson.status === 'ARCHIVED')}>
                                  {lesson.status === 'ARCHIVED' ? <RotateCcw size={13} /> : <Archive size={13} />}
                                </Button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  ),
              )}
            </Card>
          </div>

          <div className="section-row">
            <div>
              <h2 className="section-heading">Question bank</h2>
              <p className="section-caption">Teacher questions are published after validation. AI drafts need manual approval.</p>
            </div>
            <Link href={'/teacher/question-bank?courseId=' + course.id} className="btn btn-secondary btn-sm">Review question bank <FileQuestion size={14} /></Link>
          </div>

          <div className="grid grid-2 items-start">
            <Card as="section" className="card-pad">
              <div className="metric-icon"><Sparkles size={16} /></div>
              <h2 className="section-heading mt-3">Generate quiz questions with EduPilot AI</h2>
              <p className="section-caption">Draft questions from published lesson material, review them, then approve the questions you want in the random quiz pool.</p>
              <Link className="btn btn-secondary btn-sm mt-3.5" href={'/teacher/question-bank?courseId=' + course.id}>Open AI question bank <FileQuestion size={13} /></Link>
            </Card>

            <Card className="card-pad">
              <form onSubmit={saveQuiz}>
                <div className="section-heading">Create a randomized AI quiz</div>
                <p className="section-caption">Select approved AI questions as the pool. Each student attempt receives a random subset.</p>
                <div className="field">
                  <Label htmlFor="quiz-title">Quiz title</Label>
                  <Input id="quiz-title" required minLength={3} value={quizTitle} onChange={(event) => setQuizTitle(event.target.value)} />
                </div>
                <div className="field">
                  <Label htmlFor="quiz-count">Random questions per attempt</Label>
                  <Input id="quiz-count" type="number" min={1} max={Math.max(1, selectedAiQuestionIds.length)} value={questionsPerAttempt} onChange={(event) => setQuestionsPerAttempt(Number(event.target.value))} disabled={!selectedAiQuestionIds.length} />
                  <p className="section-caption">{selectedAiQuestionIds.length} approved AI questions selected as the random pool.</p>
                </div>
                <fieldset className="field border-0 p-0">
                  <legend className="field-label">Approved question pool</legend>
                  {aiQuestionPool.length ? (
                    aiQuestionPool.map((question) => (
                      <label key={question.id} className="flex items-start gap-2.5 border-b border-border py-2 text-xs">
                        <input
                          type="checkbox"
                          className="mt-1 shrink-0 accent-orange-600"
                          checked={selectedQuestions.includes(question.id)}
                          onChange={(event) => setSelectedQuestions((ids) => (event.target.checked ? [...ids, question.id] : ids.filter((id) => id !== question.id)))}
                        />
                        <span className="prose-content min-w-0 flex-1">
                          <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{question.prompt}</ReactMarkdown>
                          <span className="section-caption block">{course.topics.find((topic) => topic.id === question.topicId)?.title}</span>
                        </span>
                      </label>
                    ))
                  ) : (
                    <p className="section-caption">No approved AI questions yet. Generate lesson questions from the Question bank, then approve them.</p>
                  )}
                </fieldset>
                <Button type="submit" disabled={quizState.isLoading || !selectedAiQuestionIds.length || questionsPerAttempt > selectedAiQuestionIds.length}>
                  <Send size={14} /> Create randomized quiz
                </Button>
              </form>
            </Card>
          </div>

          {course.quizzes.length > 0 && (
            <Card className="card-pad mt-4.5">
              <div className="section-heading">Quizzes</div>
              {course.quizzes.map((quiz) => (
                <div key={quiz.id} className="task-row flex-wrap items-start">
                  <ClipboardCheck size={16} className="mt-0.5 shrink-0 text-orange-500" />
                  {editingQuiz === quiz.id ? (
                    <form className="task-main w-full" onSubmit={(event) => saveQuizEdit(event, quiz.id)}>
                      <div className="field"><Label>Title</Label><Input required minLength={3} value={quizEditTitle} onChange={(event) => setQuizEditTitle(event.target.value)} /></div>
                      <div className="field"><Label>Description</Label><Textarea value={quizEditDescription} onChange={(event) => setQuizEditDescription(event.target.value)} /></div>
                      <div className="grid grid-2">
                        <div className="field"><Label>Attempts allowed</Label><Input type="number" min={1} max={20} value={quizEditAttempts} onChange={(event) => setQuizEditAttempts(Number(event.target.value))} /></div>
                        <div className="field"><Label>Questions per attempt</Label><Input type="number" min={1} max={Math.max(1, quiz._count.quizQuestions)} value={quizEditCount} onChange={(event) => setQuizEditCount(Number(event.target.value))} /></div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" size="sm"><Check size={13} /> Save</Button>
                        <Button variant="outline" size="sm" onClick={() => setEditingQuiz(null)}>Cancel</Button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="task-main">
                        <p className="task-title">{quiz.title}</p>
                        <div className="task-detail">
                          Pool of {quiz._count.quizQuestions} AI questions · {quiz.questionsPerAttempt ?? quiz._count.quizQuestions} random per attempt · up to {quiz.maxAttempts} attempts
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge tone={quiz.isArchived ? 'gold' : quiz.isPublished ? 'teal' : 'gold'}>
                          {quiz.isArchived ? 'archived' : quiz.isPublished ? 'published' : 'draft'}
                        </StatusBadge>
                        <Button variant="ghost" size="sm" aria-label={`Edit ${quiz.title}`} disabled={quiz.isArchived} onClick={() => startQuizEdit(quiz)}><Pencil size={13} /></Button>
                        <Button variant="outline" size="sm" onClick={() => (quiz.isArchived ? toggleQuizArchive(quiz.id, true) : toggleQuizPublish(quiz.id, quiz.isPublished))}>
                          {quiz.isArchived ? <RotateCcw size={13} /> : quiz.isPublished ? 'Unpublish' : 'Publish'}
                        </Button>
                        <Button variant="ghost" size="sm" aria-label={`${quiz.isArchived ? 'Restore' : 'Archive'} ${quiz.title}`} onClick={() => toggleQuizArchive(quiz.id, quiz.isArchived)}>
                          {quiz.isArchived ? <RotateCcw size={13} /> : <Archive size={13} />}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </Card>
          )}

          {questions.data?.some((question) => question.status !== 'ARCHIVED') && (
            <Card className="card-pad mt-4.5">
              <div className="section-heading">Question management</div>
              <p className="section-caption">Edit full question text and answer options in the question bank. Archive questions here.</p>
              {questions.data
                .filter((question) => question.status !== 'ARCHIVED')
                .map((question) => (
                  <div key={question.id} className="task-row flex-wrap items-center">
                    <div className="task-main">
                      <p className="task-title">{question.prompt}</p>
                      <div className="task-detail">{question.type === 'SINGLE_CHOICE' ? 'Single choice' : 'Multiple choice'} · {question.status.toLowerCase()}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <StatusBadge tone={question.status === 'PUBLISHED' ? 'teal' : 'gold'}>
                        {question.isAiGenerated ? 'EduPilot AI draft' : question.status.toLowerCase()}
                      </StatusBadge>
                      <Button variant="ghost" size="sm" aria-label="Archive question" onClick={() => removeQuestion(question.id)}><Trash2 size={13} /></Button>
                    </div>
                  </div>
                ))}
            </Card>
          )}
        </>
      ) : null}
    </AppShell>
  );
}

export default function TeacherCoursePage() { return <TeacherCourseContent />; }
