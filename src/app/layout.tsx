import type { Metadata } from 'next';
import { connection } from 'next/server';
import { cn } from '@/lib/utils';
import { Toaster } from '@/components/ui/sonner';
import { fontVariables } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'SFCL Admin',
    template: '%s | SFCL Admin',
  },
  applicationName: 'SFCL Admin',
  icons: {
    icon: [{ url: '/sohcahtoa-favicon.svg', type: 'image/svg+xml' }],
  },
};

// The CSP nonce changes on every request, so no page may be prerendered: a
// prerendered page's scripts carry no nonce and the browser would block them.
export const instant = false;

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  await connection();
  return (
    <html lang="en" className={cn('h-full font-sans antialiased', fontVariables)}>
      <body suppressHydrationWarning className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
