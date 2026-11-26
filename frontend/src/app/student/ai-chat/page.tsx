'use client';

import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUp, Bot, BookOpen, CircleAlert, LoaderCircle, Plus, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { AppShell } from '@/components/navigation/app-shell';
import { Button, PageHeader } from '@/components/ui';
import { errorMessage } from '@/lib/utils';
import { useCoursesQuery, useTutorChatMutation } from '@/store/api';
import { Course } from '@/types';

type ChatTurn = { role: 'user' | 'assistant'; content: string; label?: string; source?: 'openrouter' | 'course_material' | 'unavailable' };

const suggestions = [
  'Explain a difficult idea in simple terms',
  'Help me make a study plan for this week',
  'Give me a practice question and a hint',
];

function TutorChat() {
  const courses = useCoursesQuery({ page: 1, limit: 100 });
  const [sendMessage, sendState] = useTutorChatMutation();
  const [courseId, setCourseId] = useState('');
  const [lessonContextId, setLessonContextId] = useState('');
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState('');
  const initializedContext = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const activeCourses: Course[] = courses.data?.data.filter((course) => course.enrollments?.some((item) => item.status === 'ACTIVE')) ?? [];

  useEffect(() => {
    if (courses.isLoading) return;
    if (!initializedContext.current) {
      initializedContext.current = true;
      const params = new URLSearchParams(window.location.search);
      const requestedCourseId = params.get('courseId');
      const selected = requestedCourseId && activeCourses.some((course) => course.id === requestedCourseId) ? requestedCourseId : activeCourses[0]?.id ?? '';
      setCourseId(selected);
      const requestedLessonId = params.get('lessonId');
      setLessonContextId(selected && requestedLessonId ? requestedLessonId : '');
      return;
    }
    if (courseId && !activeCourses.some((course) => course.id === courseId)) {
      setCourseId('');
      setLessonContextId('');
    }
  }, [activeCourses, courseId, courses.isLoading]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sendState.isLoading]);

  const startNewChat = () => {
    setMessages([]);
    setDraft('');
  };

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    const message = draft.trim();
    if (!message || sendState.isLoading) return;
    const previous = messages.slice(-8).map(({ role, content }) => ({ role, content }));
    setMessages((current) => [...current, { role: 'user', content: message }]);
    setDraft('');
    try {
      const result = await sendMessage({
        message,
        ...(courseId ? { courseId } : {}),
        ...(courseId && lessonContextId ? { lessonId: lessonContextId } : {}),
        history: previous,
      }).unwrap();
      setMessages((current) => [...current, { role: 'assistant', content: result.reply, label: result.label, source: result.source }]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        { role: 'assistant', content: errorMessage(error, 'I couldn’t send that just now. Please try again.'), source: 'unavailable', label: 'Message failed' },
      ]);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submit();
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="YOUR AI STUDY SPACE"
        title="AI Chat"
        description="Ask anything, explore ideas, and keep the conversation going."
        action={
          <Button variant="outline" onClick={startNewChat} disabled={!messages.length || sendState.isLoading}>
            <Plus size={15} /> New chat
          </Button>
        }
      />
      <section className="tutor-card" aria-label="AI chat">
        <header className="tutor-header">
          <div className="tutor-identity">
            <span className="tutor-avatar"><Bot size={20} /></span>
            <div className="min-w-0">
              <div className="tutor-name">EduPilot AI</div>
              <div className="tutor-subtitle"><span className="tutor-online" /> Ready to help you learn</div>
            </div>
          </div>
          <label className="tutor-context">
            <BookOpen size={14} className="shrink-0" />
            <span className="sr-only">Course context</span>
            <select
              aria-label="Course context"
              value={courseId}
              onChange={(event) => {
                setCourseId(event.target.value);
                setLessonContextId('');
              }}
              disabled={courses.isLoading}
            >
              <option value="">General chat</option>
              {activeCourses.map((course) => <option key={course.id} value={course.id}>Course: {course.title}</option>)}
            </select>
          </label>
        </header>

        <div className="tutor-messages" aria-live="polite" aria-relevant="additions text">
          {!messages.length ? (
            <div className="tutor-welcome">
              <span className="tutor-welcome-icon"><Sparkles size={21} /></span>
              <h2>What would you like to work on?</h2>
              <p>{lessonContextId ? 'This chat is grounded in the lesson you opened.' : 'Chat naturally with your AI study assistant. Pick a course above to add its published lessons as context, or leave it on general chat.'}</p>
              <div className="tutor-suggestions">
                {suggestions.map((suggestion) => (
                  <button key={suggestion} type="button" className="tutor-suggestion" onClick={() => setDraft(suggestion)}>
                    <span>{suggestion}</span>
                    <ArrowUp size={13} />
                  </button>
                ))}
              </div>
              {!courses.isLoading && activeCourses.length === 0 && (
                <Link href="/student/courses" className="tutor-course-link">Browse courses <BookOpen size={13} /></Link>
              )}
            </div>
          ) : (
            <div className="tutor-thread">
              {messages.map((item, index) => (
                <article className={`tutor-message ${item.role}`} key={`${index}-${item.role}`}>
                  {item.role === 'assistant' && <span className="tutor-message-avatar"><Bot size={15} /></span>}
                  <div className="tutor-message-body">
                    <div className={`tutor-bubble${item.role === 'assistant' ? ' prose-content' : ''}`}>
                      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{item.content}</ReactMarkdown>
                    </div>
                    {item.label && (
                      <div className={`tutor-source${item.source === 'unavailable' ? ' is-warning' : ''}`}>
                        {item.source === 'unavailable' && <CircleAlert size={12} />}
                        {item.label}
                      </div>
                    )}
                  </div>
                </article>
              ))}
              {sendState.isLoading && (
                <div className="tutor-message assistant">
                  <span className="tutor-message-avatar"><Bot size={15} /></span>
                  <div className="tutor-bubble tutor-thinking"><LoaderCircle size={15} className="spin" /> Thinking…</div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        <form className="tutor-composer" onSubmit={submit}>
          <textarea
            aria-label="Message EduPilot AI"
            placeholder="Message EduPilot AI…"
            rows={2}
            maxLength={1500}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            disabled={sendState.isLoading}
          />
          <div className="tutor-composer-footer">
            <span>Enter to send · Shift + Enter for a new line</span>
            <button className="tutor-send" aria-label="Send message" type="submit" disabled={!draft.trim() || sendState.isLoading}>
              <ArrowUp size={17} />
            </button>
          </div>
        </form>
        <div className="tutor-disclaimer">Chats are not saved. Your message and selected course context are sent to OpenRouter to generate replies. AI can make mistakes.</div>
      </section>
    </>
  );
}

export default function StudentAiChatPage() {
  return <AppShell roles={['STUDENT']}><TutorChat /></AppShell>;
}
