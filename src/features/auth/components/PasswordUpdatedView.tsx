'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

function PasswordUpdatedView() {
  return (
    <Card className="flex h-[350px] w-full max-w-[508px] flex-col items-center justify-center gap-7.5 rounded-xl border border-neutral-50 bg-cream p-7.5 text-center shadow-sm ring-0">
      <div
        aria-hidden="true"
        className="relative flex size-[88px] shrink-0 items-center justify-center rounded-[68.75px] bg-[#C9ECD3]"
      >
        <div className="absolute flex size-[94px] items-center justify-center">
          <span className="flex size-[62px] items-center justify-center rounded-full bg-[#12B76A]">
            <span className="success-check-icon inline-flex">
              <Image src="/success-BnpozSr8Qn.svg" alt="" width={34} height={34} className="size-[34px]" />
            </span>
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-[28px] leading-[32.2px] font-extrabold tracking-tight text-ink-strong">
          Password updated
        </h1>
        <p className="font-body text-[15px] font-normal text-[#7A7168] leading-[165%]">
          You can now sign in with your new password.
        </p>
      </div>
      <Button
        asChild
        className="h-14 w-full font-body text-body-md font-bold tracking-normal"
      >
        <Link href="/login">Back to sign in</Link>
      </Button>
    </Card>
  );
}

export { PasswordUpdatedView };
