'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ControlledInput } from '@/components/ui/controlled-input';
import { ControlledPasswordInput } from '@/components/ui/controlled-password-input';
import { Button } from '@/components/ui/button';
import { showErrorToast, showSuccessToast } from '@/lib/notify';
import { login } from '../actions/login';
import { AuthCard } from './AuthCard';
import { loginSchema, type LoginFormValues } from '../schema';

function LoginView() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onChange',
  });
  const canSubmit = form.formState.isValid;

  async function onSubmit(values: LoginFormValues) {
    setIsPending(true);
    // Keep the button spinning once we start navigating, so it doesn't flash back to
    // "Log in" in the gap before the dashboard transition begins.
    let isNavigating = false;
    try {
      const result = await login(values);
      isNavigating = true;
      if (result.mustSetPassword) {
        const emailParam = encodeURIComponent(values.email.trim());
        router.replace(`/reset-password?email=${emailParam}`);
        return;
      }
      showSuccessToast('Login successful', 'auth-login-success');
      router.replace('/dashboard');
    } catch (error) {
      showErrorToast(error, 'Unable to log in. Please try again.');
    } finally {
      if (!isNavigating) setIsPending(false);
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      description="Sign in with your SFCL work email."
      contentGapClassName=""
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <ControlledInput
        control={form.control}
        name="email"
        label="Work email"
        type="email"
        placeholder="e.g. name@sohcahtoa.com"
        autoComplete="email"
        required
        disabled={isPending}
      />
      <ControlledPasswordInput
        control={form.control}
        name="password"
        label="Password"
        placeholder="Enter your password"
        autoComplete="current-password"
        required
        disabled={isPending}
      />
      <div className="flex justify-end">
        <Link
          href="/forgot-password"
          className="cursor-pointer font-body text-sm font-bold tracking-normal text-ink-strong underline-offset-4 transition-colors duration-1200 hover:text-primary-500 hover:underline"
        >
          Forgot Password?
        </Link>
      </div>
      <Button
        type="submit"
        loading={isPending}
        disabled={!canSubmit}
        className="h-14 w-full font-body text-body-md font-bold tracking-normal duration-500"
      >
        {isPending ? 'Logging in…' : 'Log in'}
      </Button>
    </AuthCard>
  );
}

export { LoginView };
