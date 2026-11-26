import Link from 'next/link';
import { GraduationCap } from 'lucide-react';
import { Badge } from '@/components/ui';

export function AuthPanel() {
  return (
    <aside className="auth-aside">
      <Link href="/" className="brand">
        <span className="brand-mark"><GraduationCap size={19} /></span>
        <span>EduPilot</span>
      </Link>
      <div className="auth-copy">
        <Badge variant="dark">LEARNING THAT ADAPTS</Badge>
        <h1>A clearer next step in any subject.</h1>
        <p>EduPilot helps learners build foundations, strengthen course knowledge, and move into advanced study with plans shaped around their learning evidence.</p>
      </div>
      <div className="auth-aside-foot">For students and teachers, across subjects and learning levels.</div>
    </aside>
  );
}
