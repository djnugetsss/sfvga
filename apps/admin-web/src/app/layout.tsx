import Script from 'next/script';
import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/providers/AuthProvider';
import { QueryProvider } from '@/providers/QueryProvider';
import { AdminGuard } from '@/components/AdminGuard';

export const metadata: Metadata = {
  title: 'SFVGA Admin',
  description: 'SFVGA admin dashboard',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <Script src="/overlay-appearance.js" strategy="beforeInteractive"
          data-member-origin={process.env.NEXT_PUBLIC_MEMBER_WEB_ORIGIN || 'https://sfvga-cabe6.web.app'} />
        <Script src="/keyboard-layout.js" strategy="beforeInteractive"
          data-member-origin={process.env.NEXT_PUBLIC_MEMBER_WEB_ORIGIN || 'https://sfvga-cabe6.web.app'} />
        <QueryProvider>
          <AuthProvider>
            <AdminGuard>{children}</AdminGuard>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
