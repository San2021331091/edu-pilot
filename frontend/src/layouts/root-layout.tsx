import type { Metadata } from 'next';
import '../styles/globals.css';
import { Providers } from '@/store/providers';

export const metadata: Metadata = {
  title: 'EduPilot | Learn Smarter, Achieve Bigger',
  description: 'Find a clear next step, build skills across subjects, and make progress with a personalized learning plan.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Providers>{children}</Providers></body></html>;
}
