import type { Metadata } from 'next';
import '../styles/globals.css';
import { Providers } from '@/store/providers';

export const metadata: Metadata = {
  title: 'EduPilot · Adaptive learning across subjects',
  description: 'Diagnose math gaps and turn a learner’s available study time into an explainable, prerequisite-aware plan.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Providers>{children}</Providers></body></html>;
}
