import type { Metadata, Viewport } from 'next';
import { IM_Fell_English, UnifrakturMaguntia } from 'next/font/google';
import Link from 'next/link';
import { Suspense } from 'react';
import { NavFallback } from '@/components/nav';
import { SiteNav } from '@/components/site-nav';
import { ViewerBar } from '@/components/viewer-bar';
import './globals.css';

/** Gothic type for the site name and headings. */
const blackletter = UnifrakturMaguntia({
  variable: '--font-blackletter',
  weight: '400',
  subsets: ['latin'],
});

/** Old-style serif for everything else, so names and scores stay easy to read. */
const body = IM_Fell_English({
  variable: '--font-body',
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: { default: 'Cue Point', template: '%s · Cue Point' },
  description: 'Cue Point: pools, fixtures, results and the knockout bracket for the work pool tournament.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#22150c' },
    { media: '(prefers-color-scheme: dark)', color: '#22150c' },
  ],
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`dark ${blackletter.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
          <div className="mx-auto flex max-w-3xl items-center px-4 pt-3">
            <Link href="/" className="flex items-center gap-2">
              <span
                aria-hidden
                className="relative inline-flex size-7 items-center justify-center rounded-full bg-black ring-2 ring-emerald-500"
              >
                <span className="inline-flex size-3.5 items-center justify-center rounded-full bg-zinc-50 text-[0.55rem] font-bold leading-none text-black">
                  8
                </span>
              </span>
              <span className="font-gothic text-3xl leading-none">Cue Point</span>
            </Link>
          </div>
          <Suspense fallback={<NavFallback />}>
            <SiteNav />
          </Suspense>
          <Suspense fallback={null}>
            <ViewerBar />
          </Suspense>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">{children}</main>
      </body>
    </html>
  );
}
