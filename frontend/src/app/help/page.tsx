'use client';

import Link from 'next/link';
import { BookOpen, CircleHelp, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { AppShell } from '@/components/navigation/app-shell';
import { Card, PageHeader, StatusBadge } from '@/components/ui';
import { useAppSelector } from '@/store/hooks';
import { homeForRole } from '@/lib/utils';

export default function HelpPage() {
  const user = useAppSelector((state) => state.auth.user);

  return (
    <AppShell roles={['STUDENT', 'TEACHER', 'ADMIN']}>
      <PageHeader eyebrow="HELP CENTER" title="How EduPilot works." description="A short guide to saved learning progress, adaptive plans, and shared study rooms." />
      <div className="grid grid-2">
        <Card as="article" className="card-pad">
          <span className="metric-icon"><BookOpen size={17} /></span>
          <h2 className="section-heading mt-3">Learning progress</h2>
          <p className="section-caption">Quiz scores and topic mastery are calculated from answers you submit. Your study plan explains the mastery, recent accuracy, time, and prerequisite evidence behind each recommendation.</p>
        </Card>
        <Card as="article" className="card-pad">
          <span className="metric-icon"><RefreshCw size={17} /></span>
          <h2 className="section-heading mt-3">Study plan updates</h2>
          <p className="section-caption">Completing a quiz recalculates the active plan. Generate a new plan to account for newly measured mastery and your available study time.</p>
        </Card>
        <Card as="article" className="card-pad">
          <span className="metric-icon"><Users size={17} /></span>
          <h2 className="section-heading mt-3">Collaborative rooms</h2>
          <p className="section-caption mb-3">Room state is saved before it is broadcast. If another learner changes the same version first, your update is rejected and the latest server state is loaded.</p>
          <StatusBadge tone="teal">Real-time · versioned</StatusBadge>
        </Card>
        <Card as="article" className="card-pad">
          <span className="metric-icon"><ShieldCheck size={17} /></span>
          <h2 className="section-heading mt-3">Your account</h2>
          <p className="section-caption">Permissions are checked by the API. Students only see their own attempts and plans; teachers manage their own courses.</p>
        </Card>
      </div>
      <div className="mt-5">
        <Link className="btn btn-primary" href={user ? homeForRole(user.role) : '/login'}>
          <CircleHelp size={15} /> Return to workspace
        </Link>
      </div>
    </AppShell>
  );
}
