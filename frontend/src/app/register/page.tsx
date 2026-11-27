'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { BookOpen, GraduationCap, ImagePlus } from 'lucide-react';
import { toast } from 'sonner';
import { AuthPanel } from '@/components/auth/auth-panel';
import { Alert, AlertDescription, Avatar, AvatarFallback, AvatarImage, Button, Input, Label } from '@/components/ui';
import { useRegisterMutation, useUploadProfileAvatarMutation } from '@/store/api';
import { setSession, updateUser } from '@/store/auth-slice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { errorMessage, homeForRole } from '@/lib/utils';

const schema = z
  .object({
    name: z.string().min(2, 'Enter at least 2 characters.'),
    email: z.string().email('Enter a valid email address.'),
    password: z.string().min(10, 'Use at least 10 characters.'),
    confirm: z.string(),
    role: z.enum(['STUDENT', 'TEACHER']),
  })
  .refine((value) => value.password === value.confirm, { path: ['confirm'], message: 'Passwords do not match.' });
type FormValues = z.infer<typeof schema>;

export default function RegisterPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const [registerUser, { isLoading }] = useRegisterMutation();
  const [uploadAvatar, { isLoading: isUploadingAvatar }] = useUploadProfileAvatarMutation();
  const avatarInput = useRef<HTMLInputElement>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError, clearErrors, setValue } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'STUDENT' },
  });

  useEffect(() => {
    if (user) router.replace(homeForRole(user.role));
  }, [user, router]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('role') === 'TEACHER') setValue('role', 'TEACHER');
  }, [setValue]);

  useEffect(() => {
    if (!avatarFile) { setAvatarPreview(null); return; }
    const preview = URL.createObjectURL(avatarFile);
    setAvatarPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [avatarFile]);

  const selectAvatar = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type) || file.size > 5 * 1024 * 1024) {
      setAvatarFile(null);
      setError('root.server', { message: 'Choose a JPEG, PNG, or WebP photo under 5 MB.' });
      event.target.value = '';
      return;
    }
    clearErrors('root.server');
    setAvatarFile(file);
  };

  const onSubmit = async ({ confirm: _confirm, ...values }: FormValues) => {
    try {
      const session = await registerUser(values).unwrap();
      dispatch(setSession(session));
      if (avatarFile) {
        const form = new FormData();
        form.append('image', avatarFile);
        try {
          const profile = await uploadAvatar(form).unwrap();
          dispatch(updateUser(profile));
        } catch {
          toast.error('Your account is ready. You can add the profile photo from your profile page.');
        }
      }
      router.replace(homeForRole(session.user.role));
    } catch (error) {
      setError('root.server', { message: errorMessage(error, 'We could not create your account.') });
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
          <div className="eyebrow">START LEARNING</div>
          <h2>Create your account</h2>
          <p>Choose your place in the learning community and make your profile yours.</p>

          {errors.root?.server?.message && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription className="text-rose-800">{errors.root.server.message}</AlertDescription>
            </Alert>
          )}

          <fieldset className="field min-w-0 border-0 p-0">
            <legend className="mb-2 text-xs font-semibold text-foreground">I’m joining as</legend>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex min-w-0 cursor-pointer items-start gap-2 rounded-xl border border-border bg-white p-3 text-xs transition-colors has-[:checked]:border-orange-400 has-[:checked]:bg-orange-50">
                <input type="radio" value="STUDENT" className="mt-0.5 accent-orange-600" {...register('role')} />
                <span className="min-w-0"><GraduationCap size={17} className="mb-1 text-orange-600" /><strong className="block">Student</strong><small className="text-muted-foreground">Learn at your pace</small></span>
              </label>
              <label className="flex min-w-0 cursor-pointer items-start gap-2 rounded-xl border border-border bg-white p-3 text-xs transition-colors has-[:checked]:border-orange-400 has-[:checked]:bg-orange-50">
                <input type="radio" value="TEACHER" className="mt-0.5 accent-orange-600" {...register('role')} />
                <span className="min-w-0"><BookOpen size={17} className="mb-1 text-orange-600" /><strong className="block">Teacher</strong><small className="text-muted-foreground">Share your expertise</small></span>
              </label>
            </div>
          </fieldset>

          <div className="field">
            <span className="field-label">Profile photo <span className="font-normal text-muted-foreground">(optional)</span></span>
            <div className="flex items-center gap-3 rounded-xl border border-border bg-white p-3">
              <Avatar className="size-12 shrink-0 text-sm"><AvatarImage src={avatarPreview ?? undefined} alt="Profile photo preview" /><AvatarFallback><ImagePlus size={18} /></AvatarFallback></Avatar>
              <div className="min-w-0 flex-1"><strong className="block text-xs">Add a friendly face</strong><small className="text-muted-foreground">JPEG, PNG, or WebP · up to 5 MB</small></div>
              <input ref={avatarInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={selectAvatar} />
              <Button type="button" variant="outline" size="sm" onClick={() => avatarInput.current?.click()}>Choose</Button>
            </div>
          </div>

          <div className="field">
            <Label htmlFor="name">Your name</Label>
            <Input id="name" autoComplete="name" placeholder="Alex Rivera" {...register('name')} aria-invalid={!!errors.name} />
            {errors.name?.message && <span className="field-error">{errors.name.message}</span>}
          </div>

          <div className="field">
            <Label htmlFor="email">Email address</Label>
            <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} aria-invalid={!!errors.email} />
            {errors.email?.message && <span className="field-error">{errors.email.message}</span>}
          </div>

          <div className="field">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" autoComplete="new-password" placeholder="At least 10 characters" {...register('password')} aria-invalid={!!errors.password} />
            {errors.password?.message && <span className="field-error">{errors.password.message}</span>}
          </div>

          <div className="field">
            <Label htmlFor="confirm">Confirm password</Label>
            <Input id="confirm" type="password" autoComplete="new-password" placeholder="Re-enter your password" {...register('confirm')} aria-invalid={!!errors.confirm} />
            {errors.confirm?.message && <span className="field-error">{errors.confirm.message}</span>}
          </div>

          <Button type="submit" className="mt-2 w-full" disabled={isLoading || isSubmitting || isUploadingAvatar}>
            {isUploadingAvatar ? 'Adding your photo…' : isLoading ? 'Creating account…' : 'Create account'}
          </Button>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Already have an account? <Link className="auth-link" href="/login">Sign in</Link>
          </p>
        </form>
      </section>
    </main>
  );
}
