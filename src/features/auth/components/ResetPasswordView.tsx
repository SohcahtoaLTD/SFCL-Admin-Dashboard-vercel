'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'iconsax-reactjs';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ControlledInput } from '@/components/ui/controlled-input';
import { Button } from '@/components/ui/button';
import { showErrorToast } from '@/lib/notify';
import { requestPasswordReset } from '../actions/login';
import { savePasswordResetContext } from '../reset-context';
import { resetEmailSchema, type ResetEmailFormValues } from '../schema';

function ResetPasswordView() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const form = useForm<ResetEmailFormValues>({
    resolver: zodResolver(resetEmailSchema),
    defaultValues: { email: '' },
    mode: 'onChange',
  });
  const canSubmit = form.formState.isValid;

  async function onSubmit({ email }: ResetEmailFormValues) {
    setIsPending(true);
    let isNavigating = false;
    try {
      const requestToken = await requestPasswordReset(email);
      savePasswordResetContext({ email, requestToken });
      isNavigating = true;
      router.push(`/forgot-password/verify?email=${encodeURIComponent(email)}`);
    } catch (error) {
      showErrorToast(error, 'Unable to request a password reset. Please try again.');
    } finally {
      if (!isNavigating) setIsPending(false);
    }
  }

  return (
    <div className="flex w-full flex-col items-start self-stretch">
      <div className="flex w-full max-w-[510px] flex-col items-start gap-[10px] rounded-[20px] border border-neutral-50 bg-cream">
        <div className="flex w-full flex-col items-start gap-[30px] p-[30px]">
          <Button
            asChild
            variant="outline"
            size="icon"
            aria-label="Go back"
            className="h-[44px] min-w-[44px] items-center justify-center gap-[12px] rounded-[296px] border-0 bg-glass-cream px-[2px] py-0 shadow-diffuse hover:bg-neutral-50"
          >
            <Link href="/login" className="flex h-[44px] w-[44px] items-center justify-center rounded-[296px]">
              <ArrowLeft variant="Linear" className="size-6 text-ink-strong" aria-hidden="true" />
            </Link>
          </Button>

          <div className="flex w-full flex-col gap-[10px]">
            <h1 className="font-display text-[30px] leading-[120%] font-[800] tracking-[-0.45px] text-ink-strong">
              Reset Password
            </h1>
            <p className="font-body text-[13px] leading-[150%] font-[500] text-[#7A7168] tracking-normal">
              Enter the email address you registered with. We&apos;ll send you an email in order to let you choose a new password.
            </p>
          </div>

          <form className="flex w-full flex-col gap-[30px]" noValidate onSubmit={form.handleSubmit(onSubmit)}>
            <ControlledInput
              control={form.control}
              name="email"
              label="Email address"
              type="email"
              placeholder="e.g. name@sohcahtoa.com"
              autoComplete="email"
              description="We'll send a one-time code to this email address"
              descriptionClassName="w-full self-stretch font-body text-[11px] leading-[15.4px] font-normal text-[#7A7168]"
              required
              disabled={isPending}
            />
            <Button
              type="submit"
              loading={isPending}
              disabled={!canSubmit}
              className="h-14 w-full font-body text-body-md font-bold tracking-normal"
            >
              {isPending ? 'Sending…' : 'Send Reset Code'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

export { ResetPasswordView };
