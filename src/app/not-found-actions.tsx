'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Home2 } from 'iconsax-reactjs';

function NotFoundActions() {
  const router = useRouter();

  function goBack() {
    try {
      if (
        window.history.length > 1 &&
        document.referrer &&
        new URL(document.referrer).origin === window.location.origin
      ) {
        router.back();
        return;
      }
    } catch {
      /* Invalid referrer falls through to the dashboard. */
    }
    router.push('/dashboard');
  }

  return (
    <div className="mt-10 grid w-full max-w-2xl gap-4 sm:grid-cols-2 lg:mt-14">
      <Button asChild className="h-14 w-full font-body text-body-md font-bold tracking-normal">
        <Link href="/dashboard">
          <Home2 className="size-5" color="currentColor" variant="Linear" aria-hidden="true" />
          Go to dashboard
        </Link>
      </Button>
      <Button
        variant="white"
        className="h-14 w-full border-2 font-body text-body-md font-bold tracking-normal"
        onClick={goBack}
      >
        <ArrowLeft className="size-5" color="currentColor" variant="Linear" aria-hidden="true" />
        Go back
      </Button>
    </div>
  );
}

export { NotFoundActions };
