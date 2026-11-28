'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ControlledPasswordInput } from '@/components/ui/controlled-password-input';
import { Button } from '@/components/ui/button';
import { AuthCard } from './AuthCard';
import { PasswordRequirements } from './PasswordRequirements';
import { setPasswordSchema, type SetPasswordFormValues } from '../schema';
import { showErrorToast, showSuccessToast } from '@/lib/notify';
import { updatePassword } from '../actions/login';
import { clearPasswordResetContext, readPasswordResetContext } from '../reset-context';

function SetPasswordView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get('email') ?? '';
  const [resetContext] = useState(readPasswordResetContext);
  const [isPending, setIsPending] = useState(false);
  const form = useForm<SetPasswordFormValues>({
    resolver: zodResolver(setPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
    mode: 'onChange',
  });
  const password = useWatch({ control: form.control, name: 'password' });
  const canSubmit = form.formState.isValid;

  async function onSubmit(values: SetPasswordFormValues) {
    setIsPending(true);
    try {
      if (!resetContext?.requestToken || !resetContext.otp) {
        throw new Error('Please verify your password reset code again.');
      }
      await updatePassword({
        email,
        requestToken: resetContext.requestToken,
        otp: resetContext.otp,
        password: values.password,
      });
      clearPasswordResetContext();
      showSuccessToast('Password updated');
      const params = new URLSearchParams({ email });
      router.push(`/forgot-password/success?${params.toString()}`);
    } catch (error) {
      showErrorToast(error, 'Unable to update your password. Please try again.');
      setIsPending(false);
    }
  }

  return (
    <AuthCard
      title="Set Password"
      description={
        <>
          Your password should be known only to you.
          <br />
          We will never ask for it.
        </>
      }
      contentGapClassName="mt-1"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <div className="flex flex-col gap-5">
        <ControlledPasswordInput
          control={form.control}
          name="password"
          label="Password"
          placeholder="Password"
          autoComplete="new-password"
          required
          disabled={isPending}
        />
        <PasswordRequirements password={password} />
      </div>
      <ControlledPasswordInput
        control={form.control}
        name="confirmPassword"
        label="Confirm Password"
        placeholder="Confirm Password"
        autoComplete="new-password"
        required
        disabled={isPending}
      />
      <Button
        type="submit"
        loading={isPending}
        disabled={!canSubmit}
        className="h-14 w-full font-body text-body-md font-bold tracking-normal"
      >
        {isPending ? 'Updating…' : 'Continue'}
      </Button>
    </AuthCard>
  );
}

export { SetPasswordView };
