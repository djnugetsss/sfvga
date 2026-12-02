'use client';

import Image from 'next/image';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { hasCapability, hasEventPermission, adminAccessLabel, type Capability } from '@/lib/permissions';
import { isTrustedAdminSessionMessage } from '@/lib/adminSessionMessages';
import { isEmbeddedInMemberApp, notifyMemberAppClosed } from '@/lib/adminAppReturn';
import { AdminNotifications } from '@/components/notifications/AdminNotifications';
import { functionsClient } from '@/services/functionsClient';
import { fetchAdminRoles } from '@/hooks/useAdminRoles';

interface NavItem {
  href: string;
  label: string;
  shortLabel?: string;
  capability?: Capability;
  icon: 'home' | 'calendar' | 'megaphone' | 'members' | 'roles';
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Home', capability: 'dashboard', icon: 'home' },
  { href: '/events', label: 'Events', capability: 'events', icon: 'calendar' },
  {
    href: '/announcements',
    label: 'Announcements',
    shortLabel: 'News',
    capability: 'announcements',
    icon: 'megaphone',
  },
  { href: '/members', label: 'Members', capability: 'members', icon: 'members' },
  { href: '/roles', label: 'Access', capability: 'roles', icon: 'roles' },
];

function NavIcon({ name }: { name: NavItem['icon'] }) {
  const paths: Record<NavItem['icon'], React.ReactNode> = {
    home: <path d="M3 10.7 12 3l9 7.7V21h-6v-6H9v6H3V10.7Z" />,
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    megaphone: (
      <>
        <path d="m3 11 14-6v14L3 13v-2Z" />
        <path d="M7 15v4a2 2 0 0 0 2 2h2v-4" />
      </>
    ),
    members: (
      <>
        <circle cx="9" cy="8" r="4" />
        <path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M17 14a7 7 0 0 1 5 7" />
      </>
    ),
    roles: (
      <>
        <path d="M12 3 4 7v5c0 5 3.4 8 8 10 4.6-2 8-5 8-10V7l-8-4Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
  };

  return (
    <svg
      viewBox="0 0 24 24"
      width="23"
      height="23"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

/**
 * Authenticated admin shell with a permission-filtered bottom navigation on all screen sizes.
 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [sectionVisit, setSectionVisit] = useState(0);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { firebaseUser, userProfile, access, signOut } = useAdminAuth();
  const visitedPaths = useRef<string[]>([]);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  useEffect(() => {
    const payload = { type: 'sfvga-admin-opened' };
    if (window.parent !== window) {
      window.parent.postMessage(payload, process.env.NEXT_PUBLIC_MEMBER_WEB_ORIGIN || 'https://sfvga-cabe6.web.app');
    }
    (window as Window & { ReactNativeWebView?: { postMessage: (message: string) => void } })
      .ReactNativeWebView?.postMessage(JSON.stringify(payload));
  }, []);
  useEffect(() => {
    if (pathname && visitedPaths.current.at(-1) !== pathname) visitedPaths.current.push(pathname);
  }, [pathname]);

  useEffect(() => {
    const onBack = (event: MessageEvent) => {
      const origin = process.env.NEXT_PUBLIC_MEMBER_WEB_ORIGIN || 'https://sfvga-cabe6.web.app';
      if (event.data?.type !== 'sfvga-back' ||
          !isTrustedAdminSessionMessage(event, window.parent, window, [origin, 'http://localhost:8081'], false)) return;
      window.parent.postMessage({ type: 'sfvga-back-handled' }, event.origin);
      const visible = (element: HTMLElement) => element.getClientRects().length > 0;
      const dialogs = [...document.querySelectorAll<HTMLElement>('dialog[open],[role="dialog"],[role="alertdialog"]')].filter(visible);
      const dialog = dialogs.at(-1);
      if (dialog) {
        const cancel = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(button =>
          visible(button) && /^(cancel|close)$/i.test((button.getAttribute('aria-label') || button.textContent || '').trim()));
        cancel?.click();
        return;
      }
      const cancelEdit = [...document.querySelectorAll<HTMLButtonElement>('main form button')].find(button =>
        visible(button) && button.textContent?.trim() === 'Cancel');
      if (cancelEdit) { cancelEdit.click(); return; }
      const previous = visitedPaths.current;
      previous.pop();
      if (previous.length) { router.push(previous[previous.length - 1]); return; }
      const segments = (pathname || '/dashboard').split('/').filter(Boolean);
      if (segments.length > 1) {
        let parent = '/' + segments.slice(0, -1).join('/');
        if (segments[0] === 'events') {
          if (segments.length > 2 && !hasEventPermission(access, segments[1], 'events.view')) parent = '/events';
          if (parent === '/events' && !hasCapability(access, 'events')) { notifyMemberAppClosed(); return; }
        }
        router.push(parent);
      } else if (pathname !== '/dashboard' && hasCapability(access, 'dashboard')) router.push('/dashboard');
      else notifyMemberAppClosed();
    };
    window.addEventListener('message', onBack);
    return () => window.removeEventListener('message', onBack);
  }, [access, pathname, router]);


  useEffect(() => {
    if (!access?.isSuperAdmin) return;
    void queryClient.prefetchQuery({
      queryKey: ['admin', 'organizationRoles'],
      queryFn: fetchAdminRoles,
      staleTime: 5 * 60_000,
    });
  }, [access?.isSuperAdmin, queryClient]);

  const canViewMembers = hasCapability(access, 'members');
  useEffect(() => {
    if (!canViewMembers) return;
    router.prefetch('/members');
    void queryClient.prefetchQuery({
      queryKey: ['admin', 'members', 'organization'],
      queryFn: () => functionsClient.members.list(),
      staleTime: 5 * 60_000,
    });
  }, [canViewMembers, queryClient, router]);

  const handleSignOut = async () => {
    if (signingOut) return;
    // Capture before Firebase notifies the guard, which may already close the embed.
    const embedded = isEmbeddedInMemberApp();
    setSigningOut(true);
    setSignOutError(null);
    try {
      await signOut();
      queryClient.clear();
      if (embedded) notifyMemberAppClosed();
      else router.replace('/session');
    } catch {
      setSignOutError('Couldn’t sign out. Please try again.');
      setSigningOut(false);
    }
  };

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.capability || hasCapability(access, item.capability),
  );

  const parentSection = visibleItems.find(item => pathname?.startsWith(item.href + '/'));

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-20 flex min-h-[72px] gap-2 py-2 items-center justify-between border-b border-border bg-canvas/95 px-4 backdrop-blur md:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <Image src="/logo.png" alt="SFVGA logo" width={48} height={48} className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 object-contain" />
          <div className="min-w-0 break-normal">
            <p className="font-editorial text-base leading-tight font-bold text-ink sm:text-lg">
              SFVGA Administration
            </p>
            <p className="text-xs font-medium text-muted">Access: {adminAccessLabel(access)}</p>
          </div>
        </div>
        <div className="ml-1 flex shrink-0 items-center gap-1 sm:gap-4">
          <AdminNotifications />
          <span className="hidden text-sm text-muted lg:inline">
            {userProfile?.displayName || firebaseUser?.phoneNumber || 'Admin'}
          </span>
          <button
            onClick={() => void handleSignOut()}
            aria-label="Sign out" title="Sign out" disabled={signingOut} aria-busy={signingOut}
            className="min-h-11 min-w-11 rounded-full border border-border bg-surface px-3 text-sm font-semibold text-brand shadow-sm hover:bg-brandSoft sm:px-4 sm:text-sm"
          >
            <svg className="h-5 w-5 sm:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M10 4H4v16h6m4-12 4 4-4 4m-6-4h12" /></svg>
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <main key={sectionVisit} className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:px-8 lg:pt-4">
        {signOutError ? <p role="alert" className="mb-3 text-brand">{signOutError}</p> : null}
        {parentSection ? <Link href={parentSection.href} className="mb-3 inline-flex min-h-12 items-center gap-2 text-base font-medium text-brand"><span aria-hidden="true">←</span> Back to {parentSection.label.toLowerCase()}</Link> : null}
        {children}
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 flex min-h-[74px] items-center justify-around border-t border-border bg-canvas/95 px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_8px_rgba(68,48,38,0.035)] backdrop-blur"
        aria-label="Admin navigation"
      >
        {visibleItems.map((item) => {
          const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={event => {
                if (pathname === item.href) {
                  event.preventDefault();
                  setSectionVisit(visit => visit + 1);
                }
              }}
              aria-current={active ? 'page' : undefined}
              aria-label={item.label}
              className={`flex min-h-[74px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-0.5 text-[13px] font-semibold ${
                active ? 'text-accentStrong' : 'text-muted'
              }`}
            >
              <span className={active ? 'rounded-full bg-accentSoft px-1 py-1.5 sm:px-4' : 'px-1 py-1.5 sm:px-4'}>
                <NavIcon name={item.icon} />
              </span>
              {item.shortLabel ? (
                <>
                  <span className="sm:hidden">{item.shortLabel}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </>
              ) : (
                item.label
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
