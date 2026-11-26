import Link from 'next/link';
import { GraduationCap } from 'lucide-react';

export function AuthPanel() {
  return <aside className="auth-aside"><Link href="/" className="brand"><span className="brand-mark"><GraduationCap size={19} /></span><span>EduPilot</span></Link><div className="auth-copy"><span className="badge badge-dark">MATH SUPPORT THAT ADAPTS</span><h1>Thirty minutes. One clear next step.</h1><p>EduPilot turns a short math diagnostic into a focused study plan, starting with the gaps that block what comes next.</p></div><div className="auth-aside-foot">Practice fractions, equations, ratios, and everyday money math.</div></aside>;
}
