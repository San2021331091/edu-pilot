'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Camera, Check, ImagePlus, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/navigation/app-shell';
import { Alert, AlertDescription, Avatar, AvatarFallback, AvatarImage, Button, Card, Input, Label, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useProfileQuery, useUpdateProfileMutation, useUploadProfileAvatarMutation } from '@/store/api';
import { updateUser } from '@/store/auth-slice';
import { useAppDispatch } from '@/store/hooks';
import { errorMessage, formatRole, initials } from '@/lib/utils';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter at least 2 characters.'),
  email: z.string().trim().email('Enter a valid email address.'),
});
type ProfileValues = z.infer<typeof schema>;

export default function ProfilePage() {
  const dispatch = useAppDispatch();
  const fileInput = useRef<HTMLInputElement>(null);
  const { data: profile, isLoading, error } = useProfileQuery();
  const [saveProfile, saveState] = useUpdateProfileMutation();
  const [uploadAvatar, uploadState] = useUploadProfileAvatarMutation();
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting }, reset, setError, clearErrors } = useForm<ProfileValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '' },
  });

  useEffect(() => {
    if (profile) reset({ name: profile.name, email: profile.email });
  }, [profile, reset]);

  useEffect(() => {
    if (!selectedImage) { setPreviewUrl(null); return; }
    const objectUrl = URL.createObjectURL(selectedImage);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedImage]);

  const selectImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setSelectedImage(null);
      toast.error('Choose a JPEG, PNG, or WebP image under 5 MB.');
      event.target.value = '';
      return;
    }
    clearErrors();
    setSelectedImage(file);
  };

  const uploadPhoto = async () => {
    if (!selectedImage) return;
    const form = new FormData();
    form.append('image', selectedImage);
    try {
      const updated = await uploadAvatar(form).unwrap();
      dispatch(updateUser(updated));
      setSelectedImage(null);
      toast.success('Profile photo updated.');
    } catch (uploadError) {
      toast.error(errorMessage(uploadError, 'The profile photo could not be uploaded.'));
    }
  };

  const onSubmit = async (values: ProfileValues) => {
    try {
      const updated = await saveProfile(values).unwrap();
      dispatch(updateUser(updated));
      reset({ name: updated.name, email: updated.email });
      toast.success('Your profile details are up to date.');
    } catch (updateError) {
      setError('root.server', { message: errorMessage(updateError, 'Your profile could not be saved.') });
    }
  };

  return (
    <AppShell roles={['STUDENT', 'TEACHER', 'ADMIN']}>
      <PageHeader eyebrow="YOUR ACCOUNT" title="Make it yours." description="Keep your details current and add a photo your classmates and teachers will recognize." />

      {isLoading ? <LoadingState label="Loading your profile" /> : error || !profile ? (
        <Alert variant="destructive" className="max-w-3xl bg-white p-5">
          <AlertDescription>{errorMessage(error, 'We could not load your profile.')}</AlertDescription>
        </Alert>
      ) : (
        <div className="grid w-full max-w-5xl gap-5 xl:grid-cols-[0.78fr_1.22fr]">
          <Card as="section" className="overflow-hidden">
            <div className="h-28 bg-[radial-gradient(circle_at_78%_20%,rgba(255,255,255,0.42),transparent_30%),linear-gradient(120deg,#ffb000,#f45b08_68%,#e94b08)]" />
            <div className="px-6 pb-6">
              <div className="-mt-12 flex flex-col items-center text-center">
                <div className="rounded-full border-4 border-white bg-white shadow-lg">
                  <Avatar className="size-24 text-2xl ring-1 ring-orange-100">
                    <AvatarImage src={previewUrl ?? profile.avatarUrl ?? undefined} alt={`${profile.name}'s profile photo`} />
                    <AvatarFallback>{initials(profile.name)}</AvatarFallback>
                  </Avatar>
                </div>
                <h2 className="mt-3 max-w-full break-words text-xl font-extrabold tracking-tight text-foreground">{profile.name}</h2>
                <p className="mt-1 flex max-w-full items-center gap-1.5 break-all text-xs text-muted-foreground"><Mail size={13} />{profile.email}</p>
                <StatusBadge tone={profile.role === 'ADMIN' ? 'dark' : profile.role === 'TEACHER' ? 'gold' : 'teal'}>{formatRole(profile.role)}</StatusBadge>
              </div>

              <div className="mt-6 rounded-xl border border-orange-100 bg-orange-50/70 p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-orange-900"><ShieldCheck size={16} />Your account is secure</div>
                <p className="mb-0 mt-1 text-xs leading-relaxed text-orange-900/70">Your email and sign-in details stay private to your account.</p>
              </div>

              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={selectImage} />
              <Button type="button" variant="outline" className="mt-4 w-full" onClick={() => fileInput.current?.click()}>
                <Camera size={16} />{selectedImage ? 'Choose a different photo' : 'Choose a profile photo'}
              </Button>
              <p className="mb-0 mt-2 text-center text-[11px] leading-relaxed text-muted-foreground">JPEG, PNG, or WebP · up to 5 MB</p>
              {selectedImage && (
                <Button type="button" className="mt-3 w-full" disabled={uploadState.isLoading} onClick={() => void uploadPhoto()}>
                  {uploadState.isLoading ? 'Uploading photo…' : <><ImagePlus size={16} />Upload photo</>}
                </Button>
              )}
            </div>
          </Card>

          <Card as="section" className="card-pad h-fit">
            <div className="mb-6 flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-100 text-orange-700"><UserRound size={18} /></span>
              <div><h2 className="m-0 text-lg font-bold tracking-tight text-foreground">Personal details</h2><p className="mb-0 mt-1 text-xs text-muted-foreground">Change your display name or the email address you use to sign in.</p></div>
            </div>

            {errors.root?.server?.message && <Alert variant="destructive" className="mb-4"><AlertDescription>{errors.root.server.message}</AlertDescription></Alert>}

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
              <div className="field">
                <Label htmlFor="profile-name">Full name</Label>
                <Input id="profile-name" autoComplete="name" {...register('name')} aria-invalid={!!errors.name} />
                {errors.name?.message && <span className="field-error">{errors.name.message}</span>}
              </div>
              <div className="field">
                <Label htmlFor="profile-email">Email address</Label>
                <Input id="profile-email" type="email" autoComplete="email" {...register('email')} aria-invalid={!!errors.email} />
                {errors.email?.message && <span className="field-error">{errors.email.message}</span>}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground"><Check size={14} className="text-emerald-600" />Saved securely to your account</p>
                <Button type="submit" disabled={isSubmitting || saveState.isLoading}>{saveState.isLoading ? 'Saving…' : 'Save changes'}</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
