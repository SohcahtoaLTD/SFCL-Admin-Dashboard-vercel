'use client';

import { useState, type RefObject } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Notification } from 'iconsax-reactjs';
import { MenuIcon } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface TopBarProps {
  greeting: string;
  subtitle: string;
  userName: string;
  userRole: string;
  notificationCount?: number;
  /** Opens the sidebar drawer. The button only shows below `lg`. */
  onMenuClick?: () => void;
  menuOpen?: boolean;
  /** Lets the drawer return focus here when it closes. */
  menuButtonRef?: RefObject<HTMLButtonElement | null>;
}

const ROUTE_HEADERS: Record<string, { title: string; subtitle: string }> = {
  '/customers': { title: 'Customers', subtitle: 'Customers and admin users on the platform.' },
  '/investments': { title: 'Investments', subtitle: 'All investment subscriptions by product.' },
  '/loans': { title: 'Loans', subtitle: 'Customer loan requests by loan type.' },
  '/support': { title: 'Support', subtitle: 'Customer support requests and resolutions.' },
  '/settings': { title: 'Settings', subtitle: 'Manage your admin preferences.' },
};

function TopBar({
  greeting,
  subtitle,
  userName,
  userRole,
  notificationCount = 0,
  onMenuClick,
  menuOpen = false,
  menuButtonRef,
}: TopBarProps) {
  const pathname = usePathname();
  const header = ROUTE_HEADERS[pathname];
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  return (
    <header className="flex h-21 shrink-0 items-center justify-between gap-3 border-b border-neutral-25 bg-cream px-4 pt-5 pb-4 sm:gap-4 sm:px-[18px]">
      <div className="flex min-w-0 items-center gap-3">
        <button
          ref={menuButtonRef}
          type="button"
          onClick={onMenuClick}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          className="grid size-11 shrink-0 place-items-center rounded-full border border-neutral-25 bg-cream text-ink-strong shadow-header-control transition-colors hover:bg-neutral-25 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary-500 lg:hidden"
        >
          <MenuIcon size={20} aria-hidden="true" />
        </button>
        {/* Phones: logo instead of the page title (the title returns from `sm`). */}
        <Image
          src="/sohcahtoa-finance-logo.svg"
          alt="SohCahToa Finance"
          width={108}
          height={40}
          className="h-auto w-24 shrink-0 sm:hidden"
        />
        <div className="hidden min-w-0 sm:block">
          <h1 className="truncate font-display text-xl font-extrabold text-ink-strong leading-[125%] tracking-[-0.24px] sm:text-2xl">
            {header ? header.title : greeting}
          </h1>
          <p className="mt-1 truncate font-body text-[13px] font-normal text-neutral-300">
            {header ? header.subtitle : subtitle}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <Popover open={notificationsOpen} onOpenChange={setNotificationsOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Notifications${notificationCount > 0 ? ` (${notificationCount} unread)` : ''}`}
              className="relative grid size-11 shrink-0 place-items-center rounded-full border border-neutral-25 bg-cream text-ink-strong shadow-sm transition-colors hover:bg-neutral-25 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
            >
              <Notification size={20} variant="Linear" aria-hidden="true" />
              {notificationCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 flex size-4.5 items-center justify-center rounded-full bg-primary-500 font-body text-[10px] font-bold text-base-white"
                >
                  {notificationCount}
                </span>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={8}
            className="w-[min(320px,calc(100vw-2rem))] rounded-xl border border-neutral-25 bg-cream p-4 shadow-lg ring-0"
          >
            <p className="font-body text-[14px] font-bold text-ink-strong">Notifications</p>
            <p className="mt-1 font-body text-[13px] text-neutral-400">
              No notifications yet. You&apos;re all caught up.
            </p>
          </PopoverContent>
        </Popover>
        <Popover open={profileMenuOpen} onOpenChange={setProfileMenuOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex h-11 items-center gap-2.5 rounded-full border border-neutral-25 bg-cream py-1.5 pr-3 pl-1.5 text-ink-strong shadow-header-control transition-colors hover:bg-neutral-25 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
            >
              <Image
                src="/user-header-dashboard.svg"
                alt=""
                width={32}
                height={32}
                className="size-8 shrink-0"
              />
              <span className="hidden text-left sm:block">
                <span className="block font-body text-[13px] leading-[150%] font-bold text-ink-strong">
                  {userName}
                </span>
                <span className="block font-body text-[11px] leading-[140%] font-semibold text-neutral-200">
                  {userRole}
                </span>
              </span>
              <Image
                src="/dropdown-header-dashboard.svg"
                alt=""
                width={14}
                height={14}
                className={`shrink-0 transition-transform ${profileMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={8}
            className="w-[min(280px,calc(100vw-2rem))] rounded-xl border border-neutral-25 bg-cream p-3 shadow-lg ring-0"
          >
            <div className="flex items-center gap-3 p-1">
              <Image
                src="/user-header-dashboard.svg"
                alt=""
                width={40}
                height={40}
                className="size-10 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-body text-[14px] font-bold text-neutral-900">
                  {userName || 'Admin'}
                </p>
                <p className="truncate font-body text-[12px] font-medium text-neutral-400">
                  {userRole}
                </p>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  );
}

export { TopBar };
export type { TopBarProps };
