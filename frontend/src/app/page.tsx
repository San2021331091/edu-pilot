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
        <span className="badge"><BookOpenCheck size={13} /> Adaptive math support</span>
        <h1>A student has 30 minutes. What should they study next?</h1>
        <p>A short diagnostic can reveal what is solid, what needs practice, and which gap to tackle first. EduPilot turns that evidence into a time-bounded learning plan a student can act on.</p>
        <div className="usecase-actions">
          <Link className="btn btn-primary" href="/login">Explore the demo <ArrowRight size={15} /></Link>
          <a className="btn btn-quiet" href="#scenario">See the use case <ArrowDown size={14} /></a>
        </div>
        <div className="usecase-audience"><Users size={15} /> For students building math foundations and teachers guiding their next steps</div>
      </div>

      <aside className="usecase-preview" aria-label="Seeded demo learner mastery example">
        <div className="usecase-preview-head"><div><div className="eyebrow">SEE THE LEARNING GAP</div><h2>Starting point check</h2></div><span className="usecase-clock"><Clock3 size={13} /> 30 min available</span></div>
        <p className="section-caption">Example mastery from the seeded student account</p>
        <div className="usecase-mastery-list">{demoMastery.map((item) => <div className="usecase-mastery-row" key={item.topic}>
          <div className="usecase-mastery-label"><span>{item.topic}</span><strong className={item.score < 70 ? 'needs-practice' : 'on-track'}>{item.score}%</strong></div>
          <div className="usecase-track"><span className={item.score < 70 ? 'needs-practice' : 'on-track'} style={{ width: `${item.score}%` }} /></div>
        </div>)}</div>
        <div className="usecase-next-step"><span className="usecase-check"><Check size={14} /></span><div><strong>Start with fractions</strong><p>It is the weakest measured topic and a prerequisite for proportional reasoning.</p></div></div>
        <div className="usecase-preview-note">The planner uses quiz evidence, prerequisites, and the learner’s time budget to explain its recommendation.</div>
      </aside>
    </section>

    <section className="usecase-scenario" id="scenario">
      <div className="usecase-section-heading"><span className="eyebrow">THE HACKATHON USE CASE</span><h2>From “I don’t know where to start” to a focused study session</h2><p>A learner preparing for a foundational math assessment has a short study window. They take a diagnostic, get a plan that respects prerequisite order, then apply the ideas to everyday decisions like comparing grocery unit prices.</p></div>
      <div className="usecase-steps">
        <article><span className="usecase-step-number">01</span><h3>Diagnose</h3><p>Answer a short quiz across fractions, equations, and proportional reasoning. Results and topic mastery are saved.</p></article>
        <article><span className="usecase-step-number">02</span><h3>Prioritize</h3><p>The deterministic planner ranks weak topics, checks prerequisites, and fits activities into 30 minutes.</p></article>
        <article><span className="usecase-step-number">03</span><h3>Apply and collaborate</h3><p>Practice with a real-life unit-price lesson, then work with a teacher or classmate in a live study room.</p></article>
      </div>
    </section>

    <footer className="usecase-footer"><span>EduPilot · Evidence-led learning support</span><Link href="/login">Open the student and teacher demo <ArrowRight size={13} /></Link></footer>
  </main>;
}
