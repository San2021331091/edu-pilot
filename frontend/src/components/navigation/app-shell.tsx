'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Activity, BookOpen, ChartNoAxesCombined, CircleHelp, ClipboardList,
  GraduationCap, Image, LayoutDashboard, LogOut, Menu, MessageCircle, ShieldCheck, UserRound, Users, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage, Button, LoadingState } from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { useLogoutMutation } from '@/store/api';
import { clearSession } from '@/store/auth-slice';
import { errorMessage, formatRole, homeForRole, initials } from '@/lib/utils';
import { Role } from '@/types';

const sections: Record<Role, Array<{ href: string; title: string; icon: typeof LayoutDashboard; group?: string }>> = {
  STUDENT: [
    { href: '/student/dashboard', title: 'Overview', icon: LayoutDashboard, group: 'LEARN' },
    { href: '/student/ai-chat', title: 'AI Chat', icon: MessageCircle },
    { href: '/ai-studio', title: 'Learning media', icon: Image },
    { href: '/student/courses', title: 'My courses', icon: BookOpen },
    { href: '/student/learning-path', title: 'Study plan', icon: Activity },
    { href: '/student/analytics', title: 'Progress', icon: ChartNoAxesCombined },
    { href: '/student/study-rooms', title: 'Study rooms', icon: Users },
  ],
  TEACHER: [
    { href: '/teacher/dashboard', title: 'Overview', icon: LayoutDashboard, group: 'TEACH' },
    { href: '/teacher/courses', title: 'Courses', icon: BookOpen },
    { href: '/ai-studio', title: 'Learning media', icon: Image },
    { href: '/teacher/question-bank', title: 'Question bank', icon: ClipboardList },
    { href: '/teacher/analytics', title: 'Class progress', icon: ChartNoAxesCombined },
    { href: '/teacher/study-rooms', title: 'Study rooms', icon: Users },
  ],
  ADMIN: [
    { href: '/admin/dashboard', title: 'Overview', icon: LayoutDashboard, group: 'MANAGE' },
    { href: '/admin/users', title: 'Users and roles', icon: Users },
    { href: '/admin/audit-logs', title: 'Audit log', icon: ShieldCheck },
  ],
};

function Sidebar({ mobile = false, close }: { mobile?: boolean; close?: () => void }) {
  const user = useAppSelector((state) => state.auth.user);
  const pathname = usePathname();
  if (!user) return null;
  return (
    <aside className={`sidebar${mobile ? ' mobile-nav open' : ''}`} aria-label={mobile ? 'Mobile navigation' : 'Sidebar navigation'}>
      <Link href={homeForRole(user.role)} className="brand" onClick={close}>
        <span className="brand-mark"><GraduationCap size={19} /></span>
        <span>EduPilot</span>
      </Link>
      <div className="nav-caption">{sections[user.role][0]?.group}</div>
      <nav className="side-nav" aria-label="Main navigation">
        {sections[user.role].map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link key={item.href} href={item.href} onClick={close} className={`nav-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}>
              <Icon size={17} strokeWidth={1.8} />
              {item.title}
            </Link>
          );
        })}
      </nav>
      <div className="side-bottom">
        <Link className={`nav-link${pathname === '/help' ? ' active' : ''}`} href="/help" onClick={close}>
          <CircleHelp size={17} strokeWidth={1.8} />
          Help center
        </Link>
        <Link className={`nav-link${pathname === '/profile' ? ' active' : ''}`} href="/profile" onClick={close}>
          <UserRound size={17} strokeWidth={1.8} />
          My profile
        </Link>
        <div className="profile-mini">
          <Avatar className="size-8 text-[11px]"><AvatarImage src={user.avatarUrl ?? undefined} alt="" /><AvatarFallback>{initials(user.name)}</AvatarFallback></Avatar>
          <div className="min-w-0 flex-1">
            <div className="profile-name truncate">{user.name}</div>
            <div className="profile-role">{formatRole(user.role)}</div>
          </div>
        </div>
        <div className="side-footer">A little progress, every day.</div>
      </div>
    </aside>
  );
}

export function AppShell({ children, roles }: { children: React.ReactNode; roles: Role[] }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { user, status } = useAppSelector((state) => state.auth);
  const [logout] = useLogoutMutation();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (status === 'guest') router.replace('/login');
    if (user && !roles.includes(user.role)) router.replace(homeForRole(user.role));
  }, [status, user, roles, router]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  if (status === 'unknown') {
    return (
      <div className="content">
        <LoadingState label="Restoring your session" />
      </div>
    );
  }
  if (!user || !roles.includes(user.role)) return null;

  const title =
    pathname === '/help'
      ? 'Help center'
      : pathname === '/profile'
        ? 'My profile'
      : [...sections[user.role]].find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.title ?? 'EduPilot';

  const logoutUser = async () => {
    try {
      await logout().unwrap();
      dispatch(clearSession());
      router.replace('/login');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="app-layout">
      <Sidebar />
      {menuOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      {menuOpen && <Sidebar mobile close={() => setMenuOpen(false)} />}
      <main className="main">
        <header className="topbar">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              className="mobile-menu"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((value) => !value)}
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
            <div className="top-title">{title}</div>
          </div>
          <div className="top-right">
            <span className="topbar-greeting">Good to see you, {user.name.split(' ')[0]}</span>
            <Link href="/profile" aria-label="Open your profile" title="Open your profile" className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500">
              <Avatar className="size-8 text-[11px]"><AvatarImage src={user.avatarUrl ?? undefined} alt="" /><AvatarFallback>{initials(user.name)}</AvatarFallback></Avatar>
            </Link>
            <Button variant="outline" size="icon" aria-label="Sign out" title="Sign out" onClick={logoutUser}>
              <LogOut size={16} />
            </Button>
          </div>
        </header>
        <div className="content">{children}</div>
      </main>
    </div>
  );
}
