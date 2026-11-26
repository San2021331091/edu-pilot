import { clsx, type ClassValue } from 'clsx';
import { ApiErrorBody, Role } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (error && typeof error === 'object' && 'data' in error) {
    const body = (error as { data?: ApiErrorBody }).data;
    const message = body?.message;
    if (Array.isArray(message)) return message.join(' ');
    if (typeof message === 'string') return message;
    if (typeof body?.error === 'string') return body.error;
  }
  return error instanceof Error ? error.message : fallback;
}

export function homeForRole(role: Role) {
  if (role === 'TEACHER') return '/teacher/dashboard';
  if (role === 'ADMIN') return '/admin/dashboard';
  return '/student/dashboard';
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'E';
}

export function formatDate(value?: string | Date | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(value));
}

export function formatRole(role: Role) {
  return role[0] + role.slice(1).toLowerCase();
}
