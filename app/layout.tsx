import type { Metadata, Viewport } from 'next';
import { IM_Fell_English, UnifrakturMaguntia } from 'next/font/google';
import { Suspense } from 'react';
import { Brand } from '@/components/brand';
import { ChalkUp } from '@/components/chalk-up';
import { ConsoleNote } from '@/components/console-note';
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
            <Brand />
          </div>
          <Suspense fallback={<NavFallback />}>
            <SiteNav />
          </Suspense>
          <Suspense fallback={null}>
            <ViewerBar />
          </Suspense>
        </header>
        <ConsoleNote />
        <ChalkUp />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">{children}</main>
      </body>
    </html>
  );
}
