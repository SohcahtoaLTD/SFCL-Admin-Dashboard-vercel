import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AuthPageTransition } from '@/features/auth';

/** Shared chrome for every `(auth)` route: logo header, centered card, staff disclaimer. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-flow flex min-h-svh flex-col bg-cream-dark">
      <header className="border-b border-[#E0DDD9] px-5 py-4.5 sm:px-10">
        <Link href="/login" aria-label="SohCahToa Finance home" className="inline-flex">
          <Image
            src="/sohcahtoa-finance-logo.svg"
            alt="SohCahToa Finance"
            width={140}
            height={51}
            priority
            className="h-[51px] w-auto"
          />
        </Link>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-16">
        <div className="flex w-full max-w-[510px] flex-col items-center gap-5 md:-translate-y-16">
          <AuthPageTransition>{children}</AuthPageTransition>
          <p className="text-center font-body text-xs leading-normal font-normal text-[#8C847C]">
            For authorised SFCL staff only. Activity is logged.
          </p>
        </div>
      </main>
    </div>
  );
}
