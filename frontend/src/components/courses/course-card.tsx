'use client';

import { ArrowUpRight, BookOpen, Clock3, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Badge, Button, Card } from '@/components/ui';
import { Course } from '@/types';
import { useEnrollMutation } from '@/store/api';
import { errorMessage } from '@/lib/utils';

export function CourseCard({ course, index = 0, student = true }: { course: Course; index?: number; student?: boolean }) {
  const router = useRouter();
  const [enroll, { isLoading }] = useEnrollMutation();
  const enrolled = !!course.enrollments?.some((item) => item.status === 'ACTIVE');
  const tone = ['', 'alt', 'coral'][index % 3];

  const open = async () => {
    if (student && !enrolled) {
      try {
        await enroll(course.id).unwrap();
        toast.success('You’re enrolled. Your course is ready.');
        router.push(`/student/courses/${course.id}`);
      } catch (error) {
        toast.error(errorMessage(error));
      }
      return;
    }
    router.push(student ? `/student/courses/${course.id}` : `/teacher/courses/${course.id}`);
  };

  const badgeLabel = course.isAiGenerated ? 'EduPilot AI' : course.status === 'PUBLISHED' ? 'Course' : 'Draft';

  return (
    <Card as="article" className="course-card">
      <div className={`course-art ${tone}`}>
        <BookOpen size={23} />
        <Badge variant="outline" className="border-white/75 bg-white/92 text-stone-900">
          {badgeLabel}
        </Badge>
      </div>
      <div className="course-card-content">
        <h3 className="course-card-title">{course.title}</h3>
        <p className="course-card-description">{course.description}</p>
        <div className="course-meta">
          <span><Users size={13} /> {course._count?.enrollments ?? 0} learners</span>
          <span><Clock3 size={13} /> {course._count?.topics ?? 0} topics</span>
        </div>
        <Button variant={student && !enrolled ? 'default' : 'outline'} className="w-full" onClick={open} disabled={isLoading}>
          {isLoading ? (
            'Enrolling…'
          ) : student && !enrolled ? (
            'Enroll in course'
          ) : (
            <>
              {student ? 'Continue learning' : 'Manage course'} <ArrowUpRight size={15} />
            </>
          )}
        </Button>
      </div>
    </Card>
  );
}
