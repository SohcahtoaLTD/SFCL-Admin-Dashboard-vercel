'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { OTPInput } from 'input-otp';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AuthCard } from './AuthCard';
import { formatCountdown, maskEmail } from '../utils';
import { showErrorToast, showSuccessToast } from '@/lib/notify';
import { requestPasswordReset, verifyPasswordResetCode } from '../actions/login';
import { readPasswordResetContext, savePasswordResetContext } from '../reset-context';

const CODE_LENGTH = 6;
const EXPIRY_SECONDS = 60;

function OtpSlot({
  char,
  index,
  isActive,
  hasFakeCaret,
}: {
  char: string | null;
  index: number;
  isActive: boolean;
  hasFakeCaret: boolean;
}) {
  return (
    <div
      style={{ animationDelay: `${index * 45}ms` }}
      className={cn(
        'otp-slot-in relative flex h-14 w-14.5 min-w-0 flex-[1_0_0] flex-col items-center justify-center gap-2.5 self-stretch rounded-lg border bg-base-white px-4 py-control-block font-display text-[24px] font-bold leading-[125%] tracking-[-0.24px] text-ink-strong transition-[border-color,box-shadow]',
        char
          ? 'border-primary-500 shadow-[0_0_0_4px_rgba(221,79,5,0.15)]'
          : isActive
            ? 'border-primary-300 shadow-[0_0_0_4px_rgba(221,79,5,0.08)]'
            : 'border-neutral-100 shadow-none',
      )}
    >
      {/* Keyed on the character so the pop replays each time a digit lands. */}
      {char ? (
        <span key={char} className="otp-char-pop">
          {char}
        </span>
      ) : (
        <span className="text-neutral-300">0</span>
      )}
      {hasFakeCaret && (
        <span aria-hidden="true" className="otp-caret pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="h-6 w-px bg-primary-500" />
        </span>
      )}
    </div>
  );
}

function ConfirmEmailView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get('email') ?? '';
  const [requestToken, setRequestToken] = useState(() => {
    const context = readPasswordResetContext();
    return context?.email.toLowerCase() === email.toLowerCase() ? context.requestToken : '';
  });
  const [otp, setOtp] = useState('');
  // Drives `aria-invalid` on the code boxes after a failed verify (the message itself is a toast).
  const [hasCodeError, setHasCodeError] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(EXPIRY_SECONDS);
  // Bumped on every failed verify so the boxes shake again even for the same error.
  const [shakeCount, setShakeCount] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => setSecondsLeft((value) => Math.max(value - 1, 0)), 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const isExpired = secondsLeft <= 0;
  const isComplete = otp.length === CODE_LENGTH;

  async function onResend() {
    setHasCodeError(false);
    setIsResending(true);
    try {
      const newToken = await requestPasswordReset(email);
      setRequestToken(newToken);
      savePasswordResetContext({ email, requestToken: newToken });
      setOtp('');
      setSecondsLeft(EXPIRY_SECONDS);
      showSuccessToast('Verification code resent');
    } catch (error) {
      showErrorToast(error, 'Unable to resend the code. Please try again.');
    } finally {
      setIsResending(false);
    }
  }

  async function onSubmit() {
    setHasCodeError(false);
    setIsPending(true);
    let isNavigating = false;
    try {
      if (!requestToken) throw new Error('Please request a password reset code again.');
      await verifyPasswordResetCode({ email, requestToken, otp });
      savePasswordResetContext({ email, requestToken, otp });
      isNavigating = true;
      router.push(`/forgot-password/new-password?email=${encodeURIComponent(email)}`);
    } catch (error) {
      showErrorToast(error, 'Unable to verify the code. Please try again.');
      setHasCodeError(true);
      setShakeCount((count) => count + 1);
    } finally {
      if (!isNavigating) setIsPending(false);
    }
  }

  return (
    <div className="flex w-full max-w-[508px] flex-col items-start gap-[30px] rounded-[20px] border border-neutral-50 bg-cream p-5 sm:p-[30px]">
      <AuthCard
        title="Confirm your email"
        description={
          <>
            We sent a 6-digit code to{' '}
            <span className="font-semibold text-foreground">{maskEmail(email)}</span>
          </>
        }
        backHref="/forgot-password"
        onSubmit={onSubmit}
        className="w-full max-w-none overflow-visible border-0 bg-transparent p-0 shadow-none ring-0"
        contentGapClassName=""
      >
        <div key={shakeCount} className={cn('w-full', shakeCount > 0 && 'otp-shake')}>
          <OTPInput
            maxLength={CODE_LENGTH}
            value={otp}
            onChange={(value) => setOtp(value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
            disabled={isPending}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="One-time verification code"
            aria-invalid={hasCodeError}
            containerClassName="flex w-full items-start gap-2 self-stretch sm:gap-5"
            render={({ slots }) => (
              <>
                {slots.map((slot, index) => (
                  <OtpSlot
                    key={index}
                    index={index}
                    char={slot.char}
                    isActive={slot.isActive}
                    hasFakeCaret={slot.hasFakeCaret}
                  />
                ))}
              </>
            )}
          />
        </div>
        <div className="flex items-center justify-between font-body text-sm">
          <span
            aria-live="polite"
            className={cn(
              'text-[13px] font-normal leading-[150%] tracking-normal transition-colors duration-300',
              isExpired ? 'font-semibold text-error-600' : 'text-muted-foreground',
            )}
          >
            {isExpired ? 'Code expired' : `Expires in ${formatCountdown(secondsLeft)}`}
          </span>
          <Button
            type="button"
            variant="tertiary"
            size="sm"
            onClick={onResend}
            disabled={!isExpired || isResending}
            loading={isResending}
            className="p-0 font-body text-[13px] font-bold leading-[150%] tracking-normal text-neutral-800 disabled:bg-transparent disabled:text-neutral-300"
          >
            Resend code
          </Button>
        </div>
        <Button
          type="submit"
          loading={isPending}
          disabled={!isComplete || isPending}
          className="h-14 w-full font-body text-body-md font-bold tracking-normal"
        >
          {isPending ? 'Verifying…' : 'Continue'}
        </Button>
      </AuthCard>
    </div>
  );
}

export { ConfirmEmailView };
