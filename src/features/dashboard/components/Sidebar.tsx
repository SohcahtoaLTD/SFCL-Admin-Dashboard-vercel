'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  DocumentText,
  KeySquare,
  Lifebuoy,
  LogoutCurve,
  SecurityUser,
  type Icon as IconsaxIcon,
} from 'iconsax-reactjs';
import { XIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { clearSession } from '@/lib/session';
import { showErrorToast, showSuccessToast } from '@/lib/notify';

interface NavItem {
  label: string;
  href: string;
  iconSrc?: string;
  icon?: IconsaxIcon;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Home', href: '/dashboard', iconSrc: '/dashboard-sidebar.svg' },
  { label: 'Customers', href: '/customers', iconSrc: '/users-sidebar.svg' },
  { label: 'Investments', href: '/investments', iconSrc: '/investments-sidebar.svg' },
  { label: 'Loans', href: '/loans', iconSrc: '/loans-sidebar.svg' },
  { label: 'Support requests', href: '/support', icon: Lifebuoy },
];

const ADMIN_USERS_NAV_ITEM: NavItem = {
  label: 'Admin users',
  href: '/admin-users',
  icon: SecurityUser,
};

const ROLES_NAV_ITEM: NavItem = {
  label: 'Roles and permissions',
  href: '/roles',
  icon: KeySquare,
};

const AUDIT_NAV_ITEM: NavItem = {
  label: 'Audit trail',
  href: '/audit-trail',
  icon: DocumentText,
};

/** Full-bleed row shared by the links and the Logout button. */
const NAV_ROW_CLASS =
  'group -mx-4.5 flex h-12 w-[calc(100%+36px)] shrink-0 items-center gap-3 px-4.5 font-body text-[15px] leading-[165%] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-500 motion-reduce:transition-none';

function NavLink({
  label,
  href,
  iconSrc,
  icon: Icon,
  onNavigate,
}: NavItem & { onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = pathname === href || pathname?.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        NAV_ROW_CLASS,
        active
          ? 'bg-neutral-900 text-neutral-25'
          : 'text-neutral-400 hover:bg-neutral-900 hover:text-neutral-25',
      )}
    >
      {iconSrc ? (
        <span
          aria-hidden="true"
          className={cn(
            'size-5 shrink-0 bg-neutral-400 transition-colors duration-200',
            active ? 'bg-neutral-25' : 'group-hover:bg-neutral-25',
          )}
          style={{
            maskImage: `url("${iconSrc}")`,
            maskRepeat: 'no-repeat',
            maskPosition: 'center',
            maskSize: 'contain',
            WebkitMaskImage: `url("${iconSrc}")`,
            WebkitMaskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
            WebkitMaskSize: 'contain',
          }}
        />
      ) : Icon ? (
        <Icon
          aria-hidden="true"
          size={20}
          variant="Linear"
          className={cn(
            'shrink-0 transition-colors duration-200',
            active ? 'text-neutral-25' : 'text-neutral-400 group-hover:text-neutral-25',
          )}
        />
      ) : null}
      {label}
      <span
        aria-hidden="true"
        className={cn(
          'ml-auto h-6.25 w-0.75 shrink-0 rounded-full bg-primary-500 transition-opacity motion-reduce:transition-none',
          active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
        )}
      />
    </Link>
  );
}

interface SidebarProps {
  /** Drawer state below `lg`. Ignored from `lg` up, where the sidebar is always shown. */
  open?: boolean;
  onClose?: () => void;
  /** Element to hand focus back to when the drawer closes (the top bar's menu button). */
  returnFocusRef?: RefObject<HTMLElement | null>;
  showAuditTrail?: boolean;
}

function Sidebar({ open = false, onClose, returnFocusRef, showAuditTrail = true }: SidebarProps) {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!open) {
      // Drawer just closed: hand focus back to the menu button that opened it.
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        returnFocusRef?.current?.focus();
      }
      return;
    }
    wasOpenRef.current = true;

    // The drawer only exists below `lg`; don't lock the page scroll on desktop.
    const isDrawer = window.matchMedia('(max-width: 1023.98px)').matches;
    const main = isDrawer ? document.querySelector<HTMLElement>('[data-dashboard-main]') : null;
    const previousOverflowY = main?.style.overflowY ?? '';
    if (main) main.style.overflowY = 'hidden';

    // The drawer is `visibility: hidden` until its first frame, so wait a beat before focusing.
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 60);

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose?.();
    }
    document.addEventListener('keydown', closeOnEscape);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', closeOnEscape);
      if (main) main.style.overflowY = previousOverflowY;
    };
  }, [open, onClose, returnFocusRef]);

  async function logOut() {
    setIsLoggingOut(true);
    try {
      await clearSession();
      setLogoutOpen(false);
      showSuccessToast('Logged out successfully');
      router.replace('/login');
      router.refresh();
    } catch (error) {
      showErrorToast(error, 'Unable to log out right now. Please try again.');
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <>
    <div
      aria-hidden="true"
      onClick={onClose}
      className={cn(
        'fixed inset-0 z-30 bg-black/40 transition-opacity duration-300 motion-reduce:transition-none lg:hidden',
        open ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    />
    <aside
      className={cn(
        // Below lg: an off-canvas drawer (hidden + non-focusable until opened). lg+: the static column.
        'fixed inset-y-0 left-0 z-40 flex h-dvh w-70 max-w-[85vw] shrink-0 flex-col overflow-x-hidden overflow-y-auto bg-ink-strong px-4.5 pb-3',
        'transition-[transform,visibility] duration-300 ease-out motion-reduce:transition-none',
        'lg:static lg:z-auto lg:w-66.5 lg:max-w-none lg:visible lg:translate-x-0',
        open ? 'visible translate-x-0' : 'invisible -translate-x-full',
      )}
      aria-label="Admin dashboard sidebar"
    >
      <div className="mb-16 flex h-21 shrink-0 items-center justify-between">
        <Image
          src="/SohCahToa.svg"
          alt="SohCahToa"
          width={151}
          height={33}
          priority
          className="h-auto w-37.75"
        />
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="grid size-10 place-items-center rounded-full text-neutral-400 transition-colors hover:bg-base-white/5 hover:text-neutral-25 lg:hidden"
        >
          <XIcon size={20} aria-hidden="true" />
        </button>
      </div>
      <nav className="flex flex-col gap-2" aria-label="Primary">
        {NAV_ITEMS.map((item) => (
          <NavLink key={item.href} {...item} onNavigate={onClose} />
        ))}
      </nav>
      <div className="mt-auto flex flex-col pt-8">
        <nav className="flex flex-col gap-2" aria-label="Administration">
          <NavLink {...ADMIN_USERS_NAV_ITEM} onNavigate={onClose} />
          <NavLink {...ROLES_NAV_ITEM} onNavigate={onClose} />
          {showAuditTrail ? <NavLink {...AUDIT_NAV_ITEM} onNavigate={onClose} /> : null}
        </nav>
        <div aria-hidden="true" className="-mx-4.5 my-2.5 h-px shrink-0 bg-neutral-800" />
        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className={cn(
            NAV_ROW_CLASS,
            'cursor-pointer text-neutral-400 hover:bg-neutral-900 hover:text-neutral-25',
          )}
        >
          <span
            aria-hidden="true"
            className="size-5 shrink-0 bg-neutral-400 transition-colors duration-200 group-hover:bg-neutral-25"
            style={{
              maskImage: 'url("/logout-sidebar.svg")',
              maskRepeat: 'no-repeat',
              maskPosition: 'center',
              maskSize: 'contain',
              WebkitMaskImage: 'url("/logout-sidebar.svg")',
              WebkitMaskRepeat: 'no-repeat',
              WebkitMaskPosition: 'center',
              WebkitMaskSize: 'contain',
            }}
          />
          Logout
        </button>
      </div>
      <Dialog
        open={logoutOpen}
        onOpenChange={(open) => {
          if (!isLoggingOut) setLogoutOpen(open);
        }}
      >
        <DialogContent size="confirmation" showCloseButton={false}>
          <span className="mx-auto grid size-13 place-items-center rounded-full bg-error-50 text-error-600">
            <LogoutCurve size={24} variant="Linear" aria-hidden="true" color="#DC2626" />
          </span>
          <DialogTitle className="mt-5 font-display text-2xl font-extrabold leading-tight text-ink-strong">
            Log out of your account?
          </DialogTitle>
          <DialogDescription className="mx-auto mt-1 max-w-sm font-body text-xs sm:text-[13px] leading-relaxed text-neutral-500 font-medium">
            You&apos;ll need to sign back in with your email and password.
          </DialogDescription>
          <div className="mt-5 grid gap-2.5">
            <Button
              type="button"
              variant="destructive"
              size="lg"
              loading={isLoggingOut}
              onClick={logOut}
              className="h-12 w-full font-bold sm:text-[15px]"
            >
              {isLoggingOut ? 'Logging out…' : 'Log out'}
            </Button>
            <Button
              type="button"
              variant="white"
              size="lg"
              disabled={isLoggingOut}
              onClick={() => setLogoutOpen(false)}
              className="h-12 w-full font-bold sm:text-[15px]"
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </aside>
    </>
  );
}

export { Sidebar };
