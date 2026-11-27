'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  Atom,
  BookOpen,
  BookOpenCheck,
  BrainCircuit,
  Calculator,
  ChartNoAxesCombined,
  Clock3,
  Code2,
  GraduationCap,
  Languages,
  Menu,
  MessageCircle,
  Search,
  Sparkles,
  Target,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { Button, Card, LoadingState } from '@/components/ui';
import { usePublicCoursesQuery } from '@/store/api';
import { useAppSelector } from '@/store/hooks';
import { homeForRole } from '@/lib/utils';
import { API_BASE_URL } from '@/lib/api-base';
import { PublicCourse } from '@/types';
import { motion, useReducedMotion } from 'framer-motion';

const navigation = [
  { label: 'Home', href: '#top' },
  { label: 'Courses', href: '#courses' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'For teachers', href: '#for-teachers' },
];

const features = [
  { icon: BrainCircuit, title: 'AI learning path', description: 'A personal next step, shaped around your progress.' },
  { icon: BookOpenCheck, title: 'Smart quizzes', description: 'Check what you know and spot what to practice.' },
  { icon: Users, title: 'Live study rooms', description: 'Learn together with classmates and teachers.' },
  { icon: ChartNoAxesCombined, title: 'Clear progress', description: 'See strengths grow and keep goals in view.' },
  { icon: GraduationCap, title: 'Expert teachers', description: 'Explore thoughtful courses across subjects.' },
];

const subjectThemes = [
  { key: 'math', label: 'Mathematics', icon: Calculator, words: /math|algebra|calculus|geometry|statistics|arithmetic|fraction/ },
  { key: 'science', label: 'Science', icon: Atom, words: /science|physics|biology|chemistry|nature|laboratory/ },
  { key: 'technology', label: 'Technology', icon: Code2, words: /programming|coding|computer|technology|software|engineering|artificial intelligence|\bai\b/ },
  { key: 'language', label: 'Language', icon: Languages, words: /english|language|writing|literature|grammar|communication/ },
  { key: 'general', label: 'Learning', icon: BookOpen, words: /./ },
] as const;

function themeForCourse(course: PublicCourse) {
  const text = `${course.title} ${course.description}`.toLowerCase();
  return subjectThemes.find((theme) => theme.words.test(text)) ?? subjectThemes[subjectThemes.length - 1];
}

function publicApiBase() {
  return API_BASE_URL;
}

function courseImageUrl(course: PublicCourse) {
  const version = encodeURIComponent(String(Date.parse(course.updatedAt) || course.updatedAt));
  return `${publicApiBase()}/public/courses/${encodeURIComponent(course.id)}/image?v=${version}`;
}

function CourseArtwork({ course }: { course: PublicCourse }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const theme = themeForCourse(course);
  const Icon = theme.icon;

  return <div className="landing-course-art" data-theme={theme.key}>
    {!failed && <img
      src={courseImageUrl(course)}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`landing-course-image${loaded ? ' is-loaded' : ''}`}
    />}
    <div className={`landing-course-placeholder${loaded ? ' is-hidden' : ''}`} aria-hidden="true">
      <span className="landing-course-placeholder-icon"><Icon size={35} strokeWidth={1.5} /></span>
      <span>{failed ? 'Course preview' : 'Preparing course artwork'}</span>
    </div>
    <span className="landing-course-art-label"><Sparkles size={12} /> {loaded ? 'AI artwork' : theme.label}</span>
  </div>;
}

function CourseCard({ course }: { course: PublicCourse }) {
  return <Card as="article" className="landing-course-card">
    <CourseArtwork course={course} />
    <div className="landing-course-content">
      <div className="landing-course-kicker"><span>FEATURED COURSE</span><span className="landing-rating"><Sparkles size={12} /> Learn at your pace</span></div>
      <h3>{course.title}</h3>
      <p>{course.description}</p>
      <div className="landing-course-meta">
        <span><BookOpen size={14} /> {course._count.topics} {course._count.topics === 1 ? 'topic' : 'topics'}</span>
        <span><Users size={14} /> {course._count.enrollments} learners</span>
      </div>
      <Link className="landing-course-link" href="/login">Explore course <ArrowUpRight size={15} /></Link>
    </div>
  </Card>;
}

function CourseSkeleton() {
  return <Card className="landing-course-card landing-course-skeleton" aria-hidden="true">
    <div className="landing-course-skeleton-art" />
    <div className="landing-course-skeleton-copy"><span /><span /><span /></div>
  </Card>;
}

function HeroCarousel() {
  const slides = [
    { src: '/images/hero-carousel/slide-1.jpg', alt: 'A smiling woman studying with her laptop and books.', objectPosition: '54% 24%', kicker: 'AI-POWERED LEARNING PLATFORM', heading: 'Learn smarter,', accent: 'achieve bigger.', description: 'Find your next step and make every study session count.' },
    { src: '/images/hero-carousel/slide-2.jpg', alt: 'A smiling man in an orange hoodie writing beside his laptop.', objectPosition: '58% 24%', kicker: 'BUILD YOUR CONFIDENCE', heading: 'Grow your skills,', accent: 'one lesson at a time.', description: 'Make steady progress with a plan that fits your goals.' },
    { src: '/images/hero-carousel/slide-3.jpg', alt: 'A woman learning with her laptop in a bright library.', objectPosition: '68% 22%', kicker: 'STAY CURIOUS', heading: 'Explore new ideas,', accent: 'at your own pace.', description: 'Choose a subject that makes you want to keep learning.' },
    { src: '/images/hero-carousel/slide-4.jpg', alt: 'A smiling man wearing headphones while studying at his laptop.', objectPosition: '55% 22%', kicker: 'YOUR GOALS, YOUR PLAN', heading: 'Turn big goals,', accent: 'into daily progress.', description: 'Focus on the next useful step, one session at a time.' },
    { src: '/images/hero-carousel/slide-5.jpg', alt: 'A woman sketching an idea beside her laptop and books.', objectPosition: '54% 22%', kicker: 'LEARN TOGETHER', heading: 'Keep moving,', accent: 'grow together.', description: 'Learn alongside classmates and supportive teachers.' },
  ] as const;
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const draggingRef = useRef(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (paused || dragging || prefersReducedMotion) return;
    const timer = window.setInterval(() => setActiveIndex((index) => (index + 1) % slides.length), 7500);
    return () => window.clearInterval(timer);
  }, [dragging, paused, prefersReducedMotion, slides.length]);

  const move = (direction: -1 | 1) => setActiveIndex((index) => (index + direction + slides.length) % slides.length);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest('a, button')) return;
    dragStartRef.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    draggingRef.current = false;
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!draggingRef.current) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
        dragStartRef.current = null;
        return;
      }
      if (Math.abs(dx) > 8) {
        draggingRef.current = true;
        setDragging(true);
        try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
        setDragOffset(dx);
      }
      return;
    }
    setDragOffset(dx);
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if ((draggingRef.current || Math.abs(dx) > Math.abs(dy)) && Math.abs(dx) > 42) {
      move(dx > 0 ? -1 : 1);
    }
    dragStartRef.current = null;
    draggingRef.current = false;
    setDragging(false);
    setDragOffset(0);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
  };

  return <div
    className="landing-hero-carousel"
    role="region"
    aria-roledescription="carousel"
    aria-label="Student learning banners"
    tabIndex={0}
    onKeyDown={handleKeyDown}
    onMouseEnter={() => setPaused(true)}
    onMouseLeave={() => setPaused(false)}
    onFocus={() => setPaused(true)}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false); }}
  >
    <div
      className={`landing-hero-track-viewport${dragging ? ' is-dragging' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div
        className="landing-hero-track"
        style={{
          transform: `translate3d(calc(-${(activeIndex * 100) / slides.length}% + ${dragOffset}px), 0, 0)`,
          transition: dragging ? 'none' : undefined,
        }}
      >
        {slides.map((slide, index) => {
          const isActive = index === activeIndex;
          return <article key={slide.src} className="landing-hero-slide" role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${slides.length}`} aria-hidden={!isActive}>
            <div className="landing-hero-slide-copy">
              <motion.div
                className="landing-hero-slide-copy-content"
                initial={false}
                animate={{ opacity: isActive ? 1 : 0.25 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.3, ease: 'easeOut' }}
              >
                <span className="landing-pill"><Sparkles size={14} fill="currentColor" /> {slide.kicker}</span>
                <motion.h1
                  initial={false}
                  animate={{ opacity: isActive ? 1 : 0, y: isActive || prefersReducedMotion ? 0 : 18 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.45, delay: isActive && !prefersReducedMotion ? 0.06 : 0, ease: [0.22, 0.61, 0.36, 1] }}
                >{slide.heading}<br /><motion.span
                  initial={false}
                  animate={{ opacity: isActive ? 1 : 0, y: isActive || prefersReducedMotion ? 0 : 12 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.4, delay: isActive && !prefersReducedMotion ? 0.14 : 0, ease: [0.22, 0.61, 0.36, 1] }}
                >{slide.accent}</motion.span></motion.h1>
                <motion.p
                  initial={false}
                  animate={{ opacity: isActive ? 1 : 0, y: isActive || prefersReducedMotion ? 0 : 10 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.36, delay: isActive && !prefersReducedMotion ? 0.18 : 0, ease: 'easeOut' }}
                >{slide.description}</motion.p>
                <motion.div
                  className="landing-hero-actions"
                  initial={false}
                  animate={{ opacity: isActive ? 1 : 0, y: isActive || prefersReducedMotion ? 0 : 10 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.36, delay: isActive && !prefersReducedMotion ? 0.22 : 0, ease: 'easeOut' }}
                >
                  <Link className="landing-button" href="/register" tabIndex={isActive ? undefined : -1}>Start learning <ArrowRight size={17} /></Link>
                  <a className="landing-button landing-button-outline" href="#how-it-works" tabIndex={isActive ? undefined : -1}><span className="landing-play"><ArrowRight size={13} /></span> See how it works</a>
                </motion.div>
              </motion.div>
            </div>
            <div className="landing-hero-slide-media">
              <img
                src={slide.src}
                alt={slide.alt}
                style={{ objectPosition: slide.objectPosition }}
                draggable={false}
                loading="eager"
                fetchPriority={isActive ? 'high' : 'auto'}
                decoding="async"
              />
            </div>
          </article>;
        })}
      </div>
    </div>
    <div className="landing-carousel-nav" role="group" aria-label="Banner controls">
      <div className="landing-carousel-dots">
        {slides.map((slide, index) => <button
          key={slide.src}
          type="button"
          className={`landing-carousel-dot${index === activeIndex ? ' is-active' : ''}`}
          aria-label={`Show banner ${index + 1} of ${slides.length}`}
          aria-pressed={index === activeIndex}
          onClick={() => setActiveIndex(index)}
        />)}
      </div>
    </div>
  </div>;
}

export default function HomePage() {
  const router = useRouter();
  const { status, user } = useAppSelector((state) => state.auth);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const coursesQuery = usePublicCoursesQuery();

  useEffect(() => {
    if (user) router.replace(homeForRole(user.role));
  }, [user, router]);

  const courses = useMemo(() => {
    const allCourses = coursesQuery.data ?? [];
    const query = searchTerm.trim().toLowerCase();
    const matching = query
      ? allCourses.filter((course) => `${course.title} ${course.description}`.toLowerCase().includes(query))
      : allCourses;
    return matching.slice(0, 5);
  }, [coursesQuery.data, searchTerm]);

  if (status === 'unknown' || user) {
    return <main className="content landing-auth-loading"><LoadingState label="Opening your learning space" /></main>;
  }

  return <div className="landing-page" id="top">
    <header className="landing-header">
      <div className="landing-header-inner">
        <Link href="#top" className="landing-brand" aria-label="EduPilot home">
          <span className="landing-brand-mark"><GraduationCap size={22} strokeWidth={2.1} /></span>
          <span>Edu<span>Pilot</span></span>
        </Link>

        <nav className={`landing-nav${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
          {navigation.map((item) => <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>{item.label}</a>)}
          <Link className="landing-mobile-signup" href="/register">Create account <ArrowRight size={15} /></Link>
        </nav>

        <form className="landing-search" onSubmit={(event) => { event.preventDefault(); document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' }); }} role="search">
          <Search size={16} aria-hidden="true" />
          <input aria-label="Search courses" placeholder="Search courses..." value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />
        </form>

        <div className="landing-header-actions">
          <Link className="landing-signin" href="/login">Sign in</Link>
          <Link className="landing-button landing-button-small" href="/register">Sign up <ArrowRight size={14} /></Link>
        </div>
        <button className="landing-menu-button" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>
    </header>

    <main>
    <section className="landing-hero">
      <HeroCarousel />
    </section>

    <section className="landing-feature-strip" aria-label="EduPilot features">
      <div className="landing-feature-inner">
        {features.map(({ icon: Icon, title, description }) => <article className="landing-feature" key={title}>
          <span className="landing-feature-icon"><Icon size={20} strokeWidth={1.8} /></span>
          <span className="landing-feature-copy"><strong>{title}</strong><small>{description}</small></span>
        </article>)}
      </div>
    </section>

    <section className="landing-courses landing-wrap" id="courses">
      <div className="landing-courses-heading">
        <div className="landing-section-intro">
          <span className="landing-section-pill">Explore your next subject</span>
          <h2>Popular courses</h2>
          <p>Choose a course that sparks your curiosity and build skills one lesson at a time.</p>
          <Link className="landing-button landing-button-compact" href="/login">View all courses <ArrowRight size={15} /></Link>
        </div>
        <div className="landing-course-grid" aria-live="polite">
          {coursesQuery.isLoading && <><CourseSkeleton /><CourseSkeleton /><CourseSkeleton /></>}
          {!coursesQuery.isLoading && courses.map((course) => <CourseCard key={course.id} course={course} />)}
          {!coursesQuery.isLoading && !coursesQuery.error && courses.length === 0 && <div className="landing-courses-empty">
            <span className="landing-empty-icon"><BookOpen size={22} /></span>
            <strong>{searchTerm.trim() ? 'No courses found' : 'New courses are on the way'}</strong>
            <p>{searchTerm.trim() ? 'Try a different subject or clear your search.' : 'Sign up to explore the learning space and see what is available.'}</p>
            {searchTerm.trim() ? <Button variant="ghost" size="sm" className="landing-text-button" onClick={() => setSearchTerm('')}>Clear search</Button> : <Link className="landing-text-button" href="/register">Create an account <ArrowRight size={14} /></Link>}
          </div>}
          {!coursesQuery.isLoading && coursesQuery.error && <div className="landing-courses-empty">
            <span className="landing-empty-icon"><BookOpen size={22} /></span>
            <strong>Browse courses when you sign in</strong>
            <p>The course catalogue will be ready as soon as the learning space is available.</p>
            <Link className="landing-text-button" href="/login">Sign in to continue <ArrowRight size={14} /></Link>
          </div>}
        </div>
      </div>
    </section>

    <section className="landing-steps" id="how-it-works">
      <div className="landing-wrap landing-steps-inner">
        <div className="landing-steps-intro">
          <span className="landing-section-pill">How it works</span>
          <h2>Your learning journey in 3 simple steps</h2>
          <p>Start where you are. EduPilot helps you see what to do next and keeps your progress clear along the way.</p>
        </div>
        <div className="landing-step-list">
          <article className="landing-step"><span className="landing-step-number">1</span><span className="landing-step-icon"><BookOpenCheck size={26} /></span><h3>Check your understanding</h3><p>Try a short diagnostic and uncover what you already know.</p></article>
          <span className="landing-step-arrow"><ArrowRight size={21} /></span>
          <article className="landing-step"><span className="landing-step-number">2</span><span className="landing-step-icon landing-step-icon-coral"><BrainCircuit size={26} /></span><h3>Get a personal plan</h3><p>See the lessons and practice that best fit your goals.</p></article>
          <span className="landing-step-arrow"><ArrowRight size={21} /></span>
          <article className="landing-step"><span className="landing-step-number">3</span><span className="landing-step-icon landing-step-icon-gold"><Trophy size={26} /></span><h3>Keep growing</h3><p>Track progress, celebrate wins, and adjust as you learn.</p></article>
        </div>
      </div>
    </section>

    <section className="landing-for-everyone landing-wrap" id="for-teachers">
      <div className="landing-everyone-copy">
        <span className="landing-section-pill">Learning that moves with you</span>
        <h2>Small steps add up to big progress.</h2>
        <p>Whether you are learning independently or guiding a class, EduPilot brings lessons, feedback, and collaboration into one welcoming space.</p>
        <Link className="landing-button landing-button-compact" href="/register">Find your starting point <ArrowRight size={15} /></Link>
      </div>
      <div className="landing-benefit-grid">
        <article className="landing-benefit-card"><span className="landing-benefit-icon"><Target size={19} /></span><strong>Focus on what matters</strong><p>Spend study time on topics that need your attention.</p></article>
        <article className="landing-benefit-card"><span className="landing-benefit-icon benefit-coral"><ChartNoAxesCombined size={19} /></span><strong>Make progress visible</strong><p>See the skills you have built and what is next.</p></article>
        <article className="landing-benefit-card"><span className="landing-benefit-icon benefit-gold"><MessageCircle size={19} /></span><strong>Learn together</strong><p>Bring your questions to teachers and study partners.</p></article>
        <article className="landing-benefit-card"><span className="landing-benefit-icon benefit-green"><Clock3 size={19} /></span><strong>Go at your pace</strong><p>Fit learning around the time you have today.</p></article>
      </div>
    </section>

    <section className="landing-cta landing-wrap">
      <div className="landing-cta-decoration"><Sparkles size={32} /><span /><i /></div>
      <div><span className="landing-cta-eyebrow">Your next chapter starts here</span><h2>Ready to make learning yours?</h2><p>Find a course, set a goal, and take the next small step.</p></div>
      <Link className="landing-cta-button" href="/register">Get started free <ArrowRight size={16} /></Link>
    </section>
    </main>

    <footer className="landing-footer" id="contact">
      <div className="landing-wrap landing-footer-main">
        <div className="landing-footer-brand">
          <Link href="#top" className="landing-brand"><span className="landing-brand-mark"><GraduationCap size={22} /></span><span>Edu<span>Pilot</span></span></Link>
          <p>Learn. Practice. Grow.<br />A clearer path to your next step.</p>
        </div>
        <div className="landing-footer-column"><strong>Explore</strong><a href="#courses">Courses</a><a href="#how-it-works">How it works</a><a href="#for-teachers">For teachers</a><a href="/technology.html">Technology</a></div>
        <div className="landing-footer-column"><strong>Your account</strong><Link href="/login">Sign in</Link><Link href="/register">Create account</Link><Link href="/help">Help center</Link></div>
        <div className="landing-footer-note"><span className="landing-footer-spark"><Sparkles size={18} /></span><strong>A little progress, every day.</strong><p>Keep curious. Keep going.</p></div>
      </div>
      <div className="landing-footer-bottom"><div className="landing-wrap"><span>© {new Date().getFullYear()} EduPilot</span><span>Learn · Practice · Grow</span></div></div>
    </footer>
  </div>;
}
