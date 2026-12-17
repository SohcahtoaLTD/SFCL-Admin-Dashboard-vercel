'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ControlledInput } from '@/components/ui/controlled-input';
import { ControlledPasswordInput } from '@/components/ui/controlled-password-input';
import { showSuccessToast } from '@/lib/notify';
import { FirstPasswordApiError, setFirstPassword } from '../actions/login';
import { AuthCard } from './AuthCard';

const firstPasswordSchema = z
  .object({
    email: z.string().trim().email('Enter a valid work email address'),
    old_password: z
      .string()
      .min(1, 'Temporary password is required')
      .max(128, 'Temporary password must be 128 characters or fewer'),
    new_password: z
      .string()
      .min(10, 'Use at least 10 characters with an uppercase letter, a lowercase letter, a number and a symbol.')
      .max(128, 'New password must be 128 characters or fewer')
      .refine(
        (value) =>
          /[A-Z]/.test(value) &&
          /[a-z]/.test(value) &&
          /[0-9]/.test(value) &&
          /[^A-Za-z0-9]/.test(value),
        'Use at least 10 characters with an uppercase letter, a lowercase letter, a number and a symbol.',
      ),
    confirm_password: z.string().min(1, 'Confirm your new password'),
  })
  .refine((data) => data.new_password !== data.old_password, {
    path: ['new_password'],
    message: 'Choose a new password that is different from the current one.',
  })
  .refine((data) => data.new_password === data.confirm_password, {
    path: ['confirm_password'],
    message: 'Passwords do not match.',
  });

type FirstPasswordFormValues = z.infer<typeof firstPasswordSchema>;

interface FirstPasswordErrorBanner {
  message: string;
  action?: { label: string; href: string };
  locked?: boolean;
}

function classifyFirstPasswordError(error: unknown): FirstPasswordErrorBanner {
  if (error instanceof FirstPasswordApiError) {
    const lower = error.message.toLowerCase();
    if (error.status === 404) {
      return {
        message: 'Check your email and the one-time password from your welcome email and try again.',
      };
    }
    if (error.status === 406) {
      if (lower.includes('expired') || lower.includes('72')) {
        return {
          message: error.message,
          action: { label: 'Use Forgot Password', href: '/forgot-password' },
          locked: true,
        };
      }
      return { message: error.message, locked: true };
    }
    if (error.status === 409) {
      return {
        message: error.message,
        action: { label: 'Go to Sign in', href: '/login' },
        locked: true,
      };
    }
    if (error.status === 429) {
      if (lower.includes('15 minutes') || lower.includes('incorrect attempts')) {
        return {
          message: error.message,
          action: { label: 'Use Forgot Password', href: '/forgot-password' },
          locked: true,
        };
      }
      return {
        message: 'Too many requests. Please wait a minute and try again.',
      };
    }
    return { message: error.message };
  }
  return {
    message: error instanceof Error ? error.message : 'Unable to set password. Please try again.',
  };
}

interface FirstPasswordViewProps {
  initialEmail?: string;
}

export function FirstPasswordView({ initialEmail = '' }: FirstPasswordViewProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [banner, setBanner] = useState<FirstPasswordErrorBanner | null>(null);

  const form = useForm<FirstPasswordFormValues>({
    resolver: zodResolver(firstPasswordSchema),
    defaultValues: {
      email: initialEmail,
      old_password: '',
      new_password: '',
      confirm_password: '',
    },
    mode: 'onChange',
  });

  const newPassword = useWatch({ control: form.control, name: 'new_password' }) ?? '';
  const canSubmit = form.formState.isValid && !banner?.locked;

  async function onSubmit(values: FirstPasswordFormValues) {
    setBanner(null);
    setIsPending(true);
    let isNavigating = false;
    try {
      const message = await setFirstPassword({
        email: values.email.trim(),
        old_password: values.old_password,
        new_password: values.new_password,
      });
      isNavigating = true;
      showSuccessToast(message || 'Your password is set. Sign in with your new password.');
      router.replace('/login');
    } catch (error) {
      if (error instanceof FirstPasswordApiError && error.status === 400) {
        const lower = error.message.toLowerCase();
        if (lower.includes('new_password') || lower.includes('10 characters') || lower.includes('different')) {
          form.setError('new_password', { message: error.message });
        } else {
          setBanner(classifyFirstPasswordError(error));
        }
      } else {
        setBanner(classifyFirstPasswordError(error));
      }
    } finally {
      if (!isNavigating) setIsPending(false);
    }
  }

  return (
    <AuthCard
      title="Set your password"
      description="Enter the one-time password from your welcome email and choose your new password."
      contentGapClassName=""
      onSubmit={form.handleSubmit(onSubmit)}
    >
      {banner && (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-col gap-2">
            <span>{banner.message}</span>
            {banner.action && (
              <Link
                href={banner.action.href}
                className="w-fit font-body text-xs font-bold underline underline-offset-4"
              >
                {banner.action.label}
              </Link>
            )}
          </AlertDescription>
        </Alert>
      )}

      <ControlledInput
        control={form.control}
        name="email"
        label="Work email"
        type="email"
        placeholder="e.g. name@sohcahtoafinance.com"
        autoComplete="email"
        required
        disabled={isPending || banner?.locked}
      />

      <ControlledPasswordInput
        control={form.control}
        name="old_password"
        label="Temporary password"
        placeholder="Enter the one-time password from your email"
        autoComplete="one-time-code"
        required
        disabled={isPending || banner?.locked}
      />

      <ControlledPasswordInput
        control={form.control}
        name="new_password"
        label="New password"
        placeholder="At least 10 characters"
        autoComplete="new-password"
        required
        disabled={isPending || banner?.locked}
      />

      <p className="font-body text-xs leading-relaxed text-neutral-400">
        {newPassword.length >= 10
          ? 'Include uppercase, lowercase, a number, and a symbol.'
          : 'Use at least 10 characters with an uppercase letter, a lowercase letter, a number and a symbol.'}
      </p>

      <ControlledPasswordInput
        control={form.control}
        name="confirm_password"
        label="Confirm new password"
        placeholder="Re-enter your new password"
        autoComplete="new-password"
        required
        disabled={isPending || banner?.locked}
      />

      <Button
        type="submit"
        loading={isPending}
        disabled={!canSubmit}
        className="h-14 w-full font-body text-body-md font-bold tracking-normal duration-500"
      >
        {isPending ? 'Setting password…' : 'Set password'}
      </Button>

      <div className="flex justify-center">
        <Link
          href="/login"
          className="font-body text-sm font-bold text-ink-strong underline-offset-4 transition-colors hover:text-primary-500 hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    </AuthCard>
  );
}
