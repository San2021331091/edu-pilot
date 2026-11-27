'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { BookPlus, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/navigation/app-shell';
import { CourseCard } from '@/components/courses/course-card';
import { Alert, AlertDescription, Button, Card, EmptyState, ErrorState, Input, Label, LoadingState, PageHeader, Select, Textarea } from '@/components/ui';
import { useCoursesQuery, useCreateCourseMutation, useGenerateCourseMutation } from '@/store/api';
import { errorMessage } from '@/lib/utils';

const schema = z.object({
  title: z.string().min(3, 'Use at least 3 characters.'),
  description: z.string().min(10, 'Add a short course description.'),
});
type Values = z.infer<typeof schema>;

export default function TeacherCoursesPage() {
  const router = useRouter();
  const query = useCoursesQuery({ page: 1, limit: 30 });
  const [create, createState] = useCreateCourseMutation();
  const [generate, generation] = useGenerateCourseMutation();
  const [showForm, setShowForm] = useState(false);
  const [showAiForm, setShowAiForm] = useState(false);
  const [aiTitle, setAiTitle] = useState('');
  const [aiDescription, setAiDescription] = useState('');
  const [difficulty, setDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [topicCount, setTopicCount] = useState(3);
  const [lessonsPerTopic, setLessonsPerTopic] = useState(1);
  const { register, handleSubmit, formState: { errors, isSubmitting }, reset, setError } = useForm<Values>({ resolver: zodResolver(schema) });

  const submit = async (values: Values) => {
    try {
      await create(values).unwrap();
      reset();
      setShowForm(false);
      toast.success('Course created as a draft.');
    } catch (error) {
      setError('root.server', { message: errorMessage(error) });
    }
  };

  const submitAiCourse = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const course = await generate({ title: aiTitle, description: aiDescription, difficulty, topicCount, lessonsPerTopic }).unwrap();
      toast.success('EduPilot AI generated a course draft. Review it before publishing.');
      router.push(`/teacher/courses/${course.id}`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <AppShell roles={['TEACHER']}>
      <PageHeader
        eyebrow="COURSE MANAGEMENT"
        title="Your course library."
        description="Generate original courses and quiz banks with EduPilot AI, then review before publishing."
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => { setShowAiForm((value) => !value); setShowForm(false); }}>
              <Sparkles size={15} /> Create with EduPilot AI
            </Button>
            <Button variant="outline" onClick={() => { setShowForm((value) => !value); setShowAiForm(false); }}>
              <BookPlus size={15} /> Create manually
            </Button>
          </div>
        }
      />

      {showAiForm && (
        <Card className="card-pad mb-5">
          <form onSubmit={submitAiCourse}>
            <div className="section-heading">Generate a course draft with EduPilot AI</div>
            <p className="section-caption">
              EduPilot AI writes the outline, lesson text, examples, and objectives. Review the draft in the course workspace before publishing. EduPilot AI usage is billed by OpenRouter according to your configured model.
            </p>
            <div className="grid grid-2">
              <div className="field">
                <Label htmlFor="ai-course-title">Course title</Label>
                <Input id="ai-course-title" required minLength={3} maxLength={100} value={aiTitle} onChange={(event) => setAiTitle(event.target.value)} placeholder="e.g. Advanced climate science, world history, or data analysis" />
              </div>
              <div className="field">
                <Label htmlFor="ai-course-level">Student level</Label>
                <Select id="ai-course-level" value={difficulty} onChange={(event) => setDifficulty(event.target.value as typeof difficulty)}>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </Select>
              </div>
            </div>
            <div className="field">
              <Label htmlFor="ai-course-description">What should students learn?</Label>
              <Textarea id="ai-course-description" required minLength={10} maxLength={1000} value={aiDescription} onChange={(event) => setAiDescription(event.target.value)} placeholder="Describe the subject, learning goals, and any important scope." />
            </div>
            <div className="grid grid-2">
              <div className="field">
                <Label htmlFor="ai-course-topics">Topics</Label>
                <Select id="ai-course-topics" value={topicCount} onChange={(event) => setTopicCount(Number(event.target.value))}>
                  <option value={2}>2 topics</option>
                  <option value={3}>3 topics</option>
                  <option value={4}>4 topics</option>
                </Select>
              </div>
              <div className="field">
                <Label htmlFor="ai-course-lessons">Lessons per topic</Label>
                <Select id="ai-course-lessons" value={lessonsPerTopic} onChange={(event) => setLessonsPerTopic(Number(event.target.value))}>
                  <option value={1}>1 lesson</option>
                  <option value={2}>2 lessons</option>
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={generation.isLoading}>
                {generation.isLoading ? 'EduPilot AI is writing the course…' : 'Generate course draft'}
              </Button>
              <Button variant="outline" onClick={() => setShowAiForm(false)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {showForm && (
        <Card className="card-pad mb-5">
          <form onSubmit={handleSubmit(submit)} noValidate>
            <div className="section-heading">New course</div>
            <p className="section-caption">Courses start as drafts. Publish after adding learning content.</p>
            {errors.root?.server?.message && (
              <Alert variant="destructive" className="my-3">
                <AlertDescription className="text-rose-800">{errors.root.server.message}</AlertDescription>
              </Alert>
            )}
            <div className="grid grid-2">
              <div className="field">
                <Label htmlFor="title">Course title</Label>
                <Input id="title" placeholder="e.g. World history: trade and migration" {...register('title')} />
                {errors.title?.message && <span className="field-error">{errors.title.message}</span>}
              </div>
              <div className="field">
                <Label htmlFor="description">Description</Label>
                <Input id="description" placeholder="What will students learn?" {...register('description')} />
                {errors.description?.message && <span className="field-error">{errors.description.message}</span>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={isSubmitting || createState.isLoading}>
                {createState.isLoading ? 'Creating…' : 'Save draft'}
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {query.isLoading ? (
        <div className="grid grid-3"><LoadingState /><LoadingState /><LoadingState /></div>
      ) : query.error ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : query.data?.data.length ? (
        <div className="grid grid-3">{query.data.data.map((course, index) => <CourseCard key={course.id} course={course} student={false} index={index} />)}</div>
      ) : (
        <Card>
          <EmptyState
            title="No courses created yet"
            description="Create a course, add a topic, and publish it when you’re ready for learners."
            action={<Button onClick={() => setShowForm(true)}>Create your first course</Button>}
          />
        </Card>
      )}
    </AppShell>
  );
}
