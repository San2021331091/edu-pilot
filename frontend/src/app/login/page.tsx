'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { GraduationCap } from 'lucide-react';
import { AuthPanel } from '@/components/auth/auth-panel';
import { Alert, AlertDescription, Button, Input, Label, Separator } from '@/components/ui';
import { useLoginMutation } from '@/store/api';
import { setSession } from '@/store/auth-slice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { errorMessage, homeForRole } from '@/lib/utils';

const schema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});
type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const [login, { isLoading }] = useLoginMutation();
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError } = useForm<FormValues>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (user) router.replace(homeForRole(user.role));
  }, [user, router]);

  const onSubmit = async (values: FormValues) => {
    try {
      const session = await login(values).unwrap();
      dispatch(setSession(session));
      router.replace(homeForRole(session.user.role));
    } catch (error) {
      setError('root.server', { message: errorMessage(error, 'We could not sign you in.') });
    }
  };

  return (
    <main className="auth-page">
      <AuthPanel />
      <section className="auth-form-side">
        <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Link href="/" className="auth-mobile-brand">
            <span className="brand-mark"><GraduationCap size={18} /></span>
            <span>EduPilot</span>
          </Link>
          <div className="eyebrow">WELCOME BACK</div>
          <h2>Sign in to EduPilot</h2>
          <p>Pick up where your learning left off.</p>

          {errors.root?.server?.message && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription className="text-rose-800">{errors.root.server.message}</AlertDescription>
            </Alert>
          )}

          <div className="field">
            <Label htmlFor="email">Email address</Label>
            <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} aria-invalid={!!errors.email} />
            {errors.email?.message && <span className="field-error">{errors.email.message}</span>}
          </div>

          <div className="field">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" autoComplete="current-password" placeholder="Your password" {...register('password')} aria-invalid={!!errors.password} />
            {errors.password?.message && <span className="field-error">{errors.password.message}</span>}
          </div>

          <Button type="submit" className="mt-2 w-full" disabled={isLoading || isSubmitting}>
            {isLoading ? 'Signing in…' : 'Sign in'}
          </Button>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Are you a student? <Link className="auth-link" href="/register">Create an account</Link>
          </p>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Teaching with us? <Link className="auth-link" href="/register?role=TEACHER">Join as a teacher</Link>
          </p>
          <Separator />
          <p className="text-center text-[11px] text-muted-foreground">
            For a local demo, use the account password configured in your `.env` file.
          </p>
        </form>
      </section>
    </main>
  );
}
