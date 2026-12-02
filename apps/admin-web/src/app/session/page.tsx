'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { signInWithCustomToken } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { safeAdminDestination } from '@/lib/adminDestination';
import { getFirebaseAuth } from '@/services/firebase';
import { captureAdminReturnFromQuery, notifyMemberAppClosed } from '@/lib/adminAppReturn';
import { isTrustedAdminSessionMessage } from '@/lib/adminSessionMessages';

const ADMIN_READY = 'sfvga-admin-ready';
const ADMIN_SESSION = 'sfvga-admin-session';
const MEMBER_ORIGIN = process.env.NEXT_PUBLIC_MEMBER_WEB_ORIGIN || 'https://sfvga-cabe6.web.app';
const MEMBER_ORIGINS = Array.from(
  new Set([MEMBER_ORIGIN, 'http://localhost:8081']),
);

type NativeBridgeWindow = Window & {
  ReactNativeWebView?: { postMessage: (message: string) => void };
};

export default function AdminSessionPage() {
  const router = useRouter();
  const [message, setMessage] = useState('Waiting for the SFVGA member app…');

  useEffect(() => {
    router.prefetch(safeAdminDestination(new URLSearchParams(window.location.search).get('target')));
    let used = false;
    captureAdminReturnFromQuery();
    const announceReady = () => {
      const payload = JSON.stringify({ type: ADMIN_READY });
      if (window.parent !== window) {
        MEMBER_ORIGINS.forEach((origin) =>
          window.parent.postMessage({ type: ADMIN_READY }, origin),
        );
      }
      (window as NativeBridgeWindow).ReactNativeWebView?.postMessage(payload);
    };

    const receiveToken = async (data: unknown) => {
      if (used) return;
      const payload =
        typeof data === 'string'
          ? (() => {
              try {
                return JSON.parse(data) as { type?: string; customToken?: string };
              } catch {
                return null;
              }
            })()
          : (data as { type?: string; customToken?: string } | null);
      if (payload?.type !== ADMIN_SESSION || !payload.customToken) return;

      used = true;
      setMessage('Opening the admin dashboard…');
      try {
        await signInWithCustomToken(getFirebaseAuth(), payload.customToken);
        router.replace(safeAdminDestination(new URLSearchParams(window.location.search).get('target')));
      } catch {
        used = false;
        setMessage('Admin access could not be verified. Return to the member app and try again.');
        const failure = { type: 'sfvga-admin-failed' };
        if (window.parent !== window) MEMBER_ORIGINS.forEach(origin => window.parent.postMessage(failure, origin));
        (window as NativeBridgeWindow).ReactNativeWebView?.postMessage(JSON.stringify(failure));
      }
    };
    const receiveWindow = (event: MessageEvent) => {
      if (
        !isTrustedAdminSessionMessage(
          event,
          window.parent,
          window,
          MEMBER_ORIGINS,
          Boolean((window as NativeBridgeWindow).ReactNativeWebView),
        )
      ) return;
      if (event.data?.type === 'sfvga-back') {
        window.parent.postMessage({ type: 'sfvga-back-handled' }, event.origin);
        notifyMemberAppClosed();
        return;
      }
      void receiveToken(event.data);
    };
    const receiveDocument: EventListener = (event) => {
      if (
        event instanceof MessageEvent &&
        (window as NativeBridgeWindow).ReactNativeWebView &&
        event.source === null &&
        event.origin === ''
      ) void receiveToken(event.data);
    };

    window.addEventListener('message', receiveWindow);
    document.addEventListener('message', receiveDocument);
    announceReady();
    const timer = window.setInterval(announceReady, 1000);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('message', receiveWindow);
      document.removeEventListener('message', receiveDocument);
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-md rounded-[14px] border border-border bg-surface p-6 text-center shadow-[0_1px_4px_rgba(74,38,43,0.025)]">
        <Image src="/logo.png" alt="SFVGA logo" width={72} height={72} className="mx-auto mb-6 h-[72px] w-[72px] object-contain" />
        <h1 className="font-editorial text-[28px] font-normal leading-[35px] text-brand">SFVGA Admin</h1>
        <p className="mt-2 text-base leading-6 text-muted">{message}</p>
      </div>
    </main>
  );
}
