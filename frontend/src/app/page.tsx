'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowRight, BookOpenCheck, Check, Clock3, GraduationCap, Users } from 'lucide-react';
import { LoadingState } from '@/components/ui';
import { useAppSelector } from '@/store/hooks';
import { homeForRole } from '@/lib/utils';

const demoMastery = [
  { topic: 'Fractions', score: 35 },
  { topic: 'Linear equations', score: 82 },
  { topic: 'Proportional reasoning', score: 48 },
];

export default function HomePage() {
  const router = useRouter();
  const { status, user } = useAppSelector((state) => state.auth);

  useEffect(() => {
    if (user) router.replace(homeForRole(user.role));
  }, [user, router]);

  if (status === 'unknown' || user) {
    return <main className="content" style={{ maxWidth: 680, paddingTop: '18vh' }}><LoadingState label="Opening your learning space" /></main>;
  }

  return <main className="usecase-page">
    <header className="usecase-nav">
      <Link href="/" className="brand"><span className="brand-mark"><GraduationCap size={19} /></span><span>EduPilot</span></Link>
      <Link className="btn btn-secondary" href="/login">Sign in <ArrowRight size={14} /></Link>
    </header>

    <section className="usecase-hero">
      <div className="usecase-copy">
        <span className="badge"><BookOpenCheck size={13} /> Adaptive learning across subjects</span>
        <h1>A clear next step for every learner, from foundations to advanced study.</h1>
        <p>From science and humanities to mathematics and technology, EduPilot turns lesson content, learning evidence, and available study time into a focused plan—from foundational skills to advanced coursework.</p>
        <div className="usecase-actions">
          <Link className="btn btn-primary" href="/login">Explore the demo <ArrowRight size={15} /></Link>
          <a className="btn btn-quiet" href="#scenario">See the use case <ArrowDown size={14} /></a>
        </div>
        <div className="usecase-audience"><Users size={15} /> For learners at every level and teachers building courses across subjects</div>
      </div>

      <aside className="usecase-preview" aria-label="Seeded demo learner mastery example">
        <div className="usecase-preview-head"><div><div className="eyebrow">SAMPLE COURSE · MATH FOUNDATIONS</div><h2>Starting point check</h2></div><span className="usecase-clock"><Clock3 size={13} /> 30 min available</span></div>
        <p className="section-caption">The seeded math course is one example; teachers can create courses for other subjects and levels.</p>
        <div className="usecase-mastery-list">{demoMastery.map((item) => <div className="usecase-mastery-row" key={item.topic}>
          <div className="usecase-mastery-label"><span>{item.topic}</span><strong className={item.score < 70 ? 'needs-practice' : 'on-track'}>{item.score}%</strong></div>
          <div className="usecase-track"><span className={item.score < 70 ? 'needs-practice' : 'on-track'} style={{ width: `${item.score}%` }} /></div>
        </div>)}</div>
        <div className="usecase-next-step"><span className="usecase-check"><Check size={14} /></span><div><strong>Start with fractions</strong><p>It is the weakest measured topic and a prerequisite for proportional reasoning.</p></div></div>
        <div className="usecase-preview-note">The planner uses quiz evidence, prerequisites, and the learner’s time budget to explain its recommendation.</div>
      </aside>
    </section>

    <section className="usecase-scenario" id="scenario">
      <div className="usecase-section-heading"><span className="eyebrow">THE HACKATHON USE CASE</span><h2>From “I don’t know where to start” to a focused study session</h2><p>The demo follows a learner preparing for a foundational math assessment. The same workflow applies to any course: diagnose learning gaps, prioritize the next useful activity, and adapt to the learner’s available time—from foundational study to advanced coursework.</p></div>
      <div className="usecase-steps">
        <article><span className="usecase-step-number">01</span><h3>Diagnose</h3><p>Answer a course quiz. In this sample, questions cover fractions, equations, and proportional reasoning; results and topic mastery are saved.</p></article>
        <article><span className="usecase-step-number">02</span><h3>Prioritize</h3><p>The deterministic planner ranks weak topics, checks prerequisites, and fits activities into 30 minutes.</p></article>
        <article><span className="usecase-step-number">03</span><h3>Apply and collaborate</h3><p>Practice with lesson material, generate an educational visual, then work with a teacher or classmate in a live study room.</p></article>
      </div>
    </section>

    <footer className="usecase-footer"><span>EduPilot · Evidence-led learning across subjects and levels</span><Link href="/login">Open the student and teacher demo <ArrowRight size={13} /></Link></footer>
  </main>;
}
