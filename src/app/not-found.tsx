import Image from 'next/image';
import { Gallery } from 'iconsax-reactjs';
import { NotFoundActions } from './not-found-actions';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col bg-cream-dark px-5 py-6 sm:px-10 sm:py-9">
      <Image
        src="/sohcahtoa-finance-logo.svg"
        alt="SohCahToa Finance"
        width={140}
        height={51}
        priority
        className="h-8 w-auto"
      />
      <div className="flex flex-1 flex-col items-center justify-center py-14 text-center sm:py-18">
        <div
          aria-label="404"
          className="flex items-center justify-center gap-3 font-display text-[clamp(5rem,16vw,10rem)] leading-[0.78] font-extrabold tracking-[-0.07em] text-ink-strong"
        >
          <span>4</span>
          <span
            aria-hidden="true"
            className="grid size-[1em] shrink-0 place-items-center rounded-full bg-primary-500 text-base-white"
          >
            <Gallery className="size-[0.43em] -rotate-12" color="currentColor" variant="Linear" />
          </span>
          <span>4</span>
        </div>
        <h1 className="mt-8 font-display text-2xl leading-tight font-extrabold tracking-tight text-ink-strong sm:text-4xl">
          This page has wandered off
        </h1>
        <p className="mt-4 max-w-md font-body text-sm leading-relaxed text-muted-foreground sm:text-base">
          The link may be broken, or the page may have moved. No admin data was changed.
        </p>
        <NotFoundActions />
      </div>
    </main>
  );
}
