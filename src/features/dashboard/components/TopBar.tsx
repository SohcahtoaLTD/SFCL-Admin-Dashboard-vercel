'use client';

import { useState, useSyncExternalStore, type RefObject } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Calendar, Notification } from 'iconsax-reactjs';
import { Check, MenuIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useReportingYear } from '@/hooks/useReportingYear';
import { EmptyState } from '@/components/ui/empty-state';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface TopBarProps {
  greeting: string;
  firstName?: string;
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

const ROUTE_HEADERS: Array<{ prefix: string; title: string; subtitle: string }> = [
  { prefix: '/customers', title: 'Customers', subtitle: 'Customers and admin users on the platform.' },
  { prefix: '/investments', title: 'Investments', subtitle: 'All investment subscriptions by product.' },
  { prefix: '/loans', title: 'Loans', subtitle: 'Customer loan requests by loan type.' },
  { prefix: '/support', title: 'Support requests', subtitle: 'Problems customers reported in the app.' },
  {
    prefix: '/admin-users',
    title: 'Admin users',
    subtitle: 'People with access to this dashboard and the role each one has.',
  },
  {
    prefix: '/roles',
    title: 'Roles and permissions',
    subtitle: 'What each role can do. Only the Super Admin can change roles.',
  },
  {
    prefix: '/audit-trail',
    title: 'Audit Trail',
    subtitle: 'Every request across SFCL services, by whom and when.',
  },
  { prefix: '/settings', title: 'Settings', subtitle: 'Manage your admin preferences.' },
];

function resolveRouteHeader(pathname: string | null) {
  if (!pathname) return undefined;
  return ROUTE_HEADERS.find(
    (entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`),
  );
}

function getLocalTimeGreeting(firstName?: string): string {
  const hour = new Date().getHours();
  const salutation =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const trimmed = firstName?.trim();
  return trimmed ? `${salutation}, ${trimmed}` : salutation;
}

const subscribeNoop = () => () => {};

function TopBar({
  greeting,
  firstName,
  subtitle,
  userName,
  userRole,
  notificationCount = 0,
  onMenuClick,
  menuOpen = false,
  menuButtonRef,
}: TopBarProps) {
  const pathname = usePathname();
  const header = resolveRouteHeader(pathname);
  const displayGreeting = useSyncExternalStore(
    subscribeNoop,
    () => getLocalTimeGreeting(firstName),
    () => greeting,
  );
  const [yearMenuOpen, setYearMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const { year, years, setYear } = useReportingYear();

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
        {/* Phones: the logo mark instead of the page title; the full logo doesn't fit beside the controls (the title returns from `sm`). */}
        <Image
          src="/sohcahtoa_icon.svg"
          alt="SohCahToa Finance"
          width={22}
          height={33}
          className="h-8 w-auto shrink-0 max-[374px]:hidden sm:hidden"
        />
        <div className="hidden min-w-0 sm:block">
          <h1 className="truncate font-display text-xl font-extrabold text-ink-strong leading-[125%] tracking-[-0.24px] sm:text-2xl">
            {header ? header.title : displayGreeting}
          </h1>
          <p className="mt-1 truncate font-body text-[13px] font-normal text-neutral-300">
            {header ? header.subtitle : subtitle}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <Popover open={yearMenuOpen} onOpenChange={setYearMenuOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Reporting year: ${year}`}
              className="flex h-11 shrink-0 items-center gap-2 rounded-full border border-neutral-25 bg-cream px-3.5 text-ink-strong shadow-header-control transition-colors hover:bg-neutral-25 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
            >
              <Calendar size={18} variant="Linear" aria-hidden="true" className="shrink-0 text-neutral-400 max-[374px]:hidden" />
              <span className="font-body text-[13px] leading-[150%] font-bold tabular-nums text-ink-strong">
                {year}
              </span>
              <Image
                src="/dropdown-header-dashboard.svg"
                alt=""
                width={14}
                height={14}
                className={`shrink-0 transition-transform ${yearMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={8}
            className="w-40 rounded-subcard border border-neutral-25 bg-cream p-1.5 shadow-lg ring-0"
          >
            <div
              role="group"
              aria-label="Select reporting year"
              className="scrollbar-thin flex max-h-[196px] flex-col gap-0.5 overflow-y-auto"
            >
              {years.map((optionYear) => {
                const isSelected = optionYear === year;
                return (
                  <button
                    key={optionYear}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setYear(optionYear);
                      setYearMenuOpen(false);
                    }}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left font-body text-[13px] font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-primary-500',
                      isSelected
                        ? 'bg-neutral-25 font-bold text-ink-strong'
                        : 'text-neutral-500 hover:bg-neutral-25/70 hover:text-ink-strong',
                    )}
                  >
                    <span>{optionYear}</span>
                    {isSelected && <Check size={14} aria-hidden="true" className="text-primary-500" />}
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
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
            className="w-[min(320px,calc(100vw-2rem))] rounded-subcard border border-neutral-25 bg-cream p-4 shadow-lg ring-0"
          >
            <EmptyState
              size="sm"
              heading="Notifications"
              description="No notifications yet. You're all caught up."
              className="py-3"
            />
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
