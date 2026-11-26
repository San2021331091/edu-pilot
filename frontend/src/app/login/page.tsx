'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { AuthPanel } from '@/components/auth/auth-panel';
import { useLoginMutation } from '@/store/api';
import { setSession } from '@/store/auth-slice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { errorMessage, homeForRole } from '@/lib/utils';

const schema = z.object({ email: z.string().email('Enter a valid email address.'), password: z.string().min(1, 'Enter your password.') });
type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter(); const dispatch = useAppDispatch(); const user = useAppSelector((state) => state.auth.user);
  const [login, { isLoading }] = useLoginMutation();
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError } = useForm<FormValues>({ resolver: zodResolver(schema) });
  useEffect(() => { if (user) router.replace(homeForRole(user.role)); }, [user, router]);
  const onSubmit = async (values: FormValues) => {
    try { const session = await login(values).unwrap(); dispatch(setSession(session)); router.replace(homeForRole(session.user.role)); }
    catch (error) { setError('root.server', { message: errorMessage(error, 'We could not sign you in.') }); }
  };
  return <main className="auth-page"><AuthPanel /><section className="auth-form-side"><form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate><div className="eyebrow">WELCOME BACK</div><h2>Sign in to EduPilot</h2><p>Pick up where your learning left off.</p>
    {errors.root?.server?.message && <div className="form-error" role="alert">{errors.root.server.message}</div>}
    <div className="field"><label className="field-label" htmlFor="email">Email address</label><input className="input" id="email" type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} aria-invalid={!!errors.email} />{errors.email?.message && <span className="field-error">{errors.email.message}</span>}</div>
    <div className="field"><label className="field-label" htmlFor="password">Password</label><input className="input" id="password" type="password" autoComplete="current-password" placeholder="Your password" {...register('password')} aria-invalid={!!errors.password} />{errors.password?.message && <span className="field-error">{errors.password.message}</span>}</div>
    <button className="btn btn-primary" style={{ width: '100%', marginTop: 8 }} disabled={isLoading || isSubmitting}>{isLoading ? 'Signing in…' : 'Sign in'}</button>
    <p style={{ marginTop: 20, textAlign: 'center', fontSize: 12 }}>New to EduPilot? <Link className="auth-link" href="/register">Create an account</Link></p>
    <div className="divider" /><p style={{ color: 'var(--muted)', fontSize: 10, textAlign: 'center' }}>For a local demo, run the seed command and use the password printed in your terminal.</p>
  </form></section></main>;
}
