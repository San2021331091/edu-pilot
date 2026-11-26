'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { AuthPanel } from '@/components/auth/auth-panel';
import { useRegisterMutation } from '@/store/api';
import { setSession } from '@/store/auth-slice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { errorMessage, homeForRole } from '@/lib/utils';

const schema = z.object({ name: z.string().min(2, 'Enter at least 2 characters.'), email: z.string().email('Enter a valid email address.'), password: z.string().min(10, 'Use at least 10 characters.'), confirm: z.string() }).refine((value) => value.password === value.confirm, { path: ['confirm'], message: 'Passwords do not match.' });
type FormValues = z.infer<typeof schema>;

export default function RegisterPage() {
  const router = useRouter(); const dispatch = useAppDispatch(); const user = useAppSelector((state) => state.auth.user);
  const [registerUser, { isLoading }] = useRegisterMutation();
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError } = useForm<FormValues>({ resolver: zodResolver(schema) });
  useEffect(() => { if (user) router.replace(homeForRole(user.role)); }, [user, router]);
  const onSubmit = async ({ confirm: _confirm, ...values }: FormValues) => {
    try { const session = await registerUser(values).unwrap(); dispatch(setSession(session)); router.replace(homeForRole(session.user.role)); }
    catch (error) { setError('root.server', { message: errorMessage(error, 'We could not create your account.') }); }
  };
  return <main className="auth-page"><AuthPanel /><section className="auth-form-side"><form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate><div className="eyebrow">START LEARNING</div><h2>Create your account</h2><p>Your learning plan starts with what you know.</p>
    {errors.root?.server?.message && <div className="form-error" role="alert">{errors.root.server.message}</div>}
    <div className="field"><label className="field-label" htmlFor="name">Your name</label><input className="input" id="name" autoComplete="name" placeholder="Alex Rivera" {...register('name')} aria-invalid={!!errors.name} />{errors.name?.message && <span className="field-error">{errors.name.message}</span>}</div>
    <div className="field"><label className="field-label" htmlFor="email">Email address</label><input className="input" id="email" type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} aria-invalid={!!errors.email} />{errors.email?.message && <span className="field-error">{errors.email.message}</span>}</div>
    <div className="field"><label className="field-label" htmlFor="password">Password</label><input className="input" id="password" type="password" autoComplete="new-password" placeholder="At least 10 characters" {...register('password')} aria-invalid={!!errors.password} />{errors.password?.message && <span className="field-error">{errors.password.message}</span>}</div>
    <div className="field"><label className="field-label" htmlFor="confirm">Confirm password</label><input className="input" id="confirm" type="password" autoComplete="new-password" placeholder="Re-enter your password" {...register('confirm')} aria-invalid={!!errors.confirm} />{errors.confirm?.message && <span className="field-error">{errors.confirm.message}</span>}</div>
    <button className="btn btn-primary" style={{ width: '100%', marginTop: 8 }} disabled={isLoading || isSubmitting}>{isLoading ? 'Creating account…' : 'Create account'}</button>
    <p style={{ marginTop: 20, textAlign: 'center', fontSize: 12 }}>Already have an account? <Link className="auth-link" href="/login">Sign in</Link></p>
  </form></section></main>;
}
