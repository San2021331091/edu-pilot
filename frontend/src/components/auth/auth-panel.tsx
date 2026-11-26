import Link from 'next/link';
import { GraduationCap } from 'lucide-react';

export function AuthPanel() {
  return <aside className="auth-aside"><Link href="/" className="brand"><span className="brand-mark"><GraduationCap size={19} /></span><span>EduPilot</span></Link><div className="auth-copy"><span className="badge badge-dark">LEARNING THAT ADAPTS</span><h1>A clearer next step in any subject.</h1><p>EduPilot helps learners build foundations, strengthen course knowledge, and move into advanced study with plans shaped around their learning evidence.</p></div><div className="auth-aside-foot">For students and teachers, across subjects and learning levels.</div></aside>;
}
