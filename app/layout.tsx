import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import Link from 'next/link';
import { Suspense } from 'react';
import { Nav, NavFallback } from '@/components/nav';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: { default: 'Pool tournament', template: '%s · Pool tournament' },
  description: 'Pools, fixtures, results and the knockout bracket for the work pool tournament.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
          <div className="mx-auto flex max-w-3xl items-center px-4 pt-3">
            <Link href="/" className="flex items-center gap-2 text-base font-bold tracking-tight">
              <span aria-hidden className="inline-block size-5 rounded-full bg-zinc-900 ring-4 ring-emerald-600/30 dark:bg-zinc-100">
                <span className="sr-only">8 ball</span>
              </span>
              Pool tournament
            </Link>
          </div>
          <Suspense fallback={<NavFallback />}>
            <Nav />
          </Suspense>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">{children}</main>
      </body>
    </html>
  );
}
