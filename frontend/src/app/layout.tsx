import type { Metadata } from 'next';
import './globals.css';
import { AppProviders } from '@/lib/providers';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'EventPulse — Multi-Tenant Event & Ticketing SaaS',
  description:
    'Discover technical conferences and workshops, manage multi-tenant organizer workspaces, process Stripe tickets with QR check-in, and govern platform operations.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=JetBrains+Mono:wght@500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased">
        <AppProviders>
          <AppShell>{children}</AppShell>
        </AppProviders>
      </body>
    </html>
  );
}
