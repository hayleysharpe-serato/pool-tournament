'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Status' },
  { href: '/schedule', label: 'Schedule' },
  { href: '/results', label: 'Results' },
  { href: '/admin', label: 'Admin' },
] as const;

export function Nav() {
  return <NavLinks pathname={usePathname()} />;
}

/** Shown while the current path is not known yet (prerendered shell). */
export function NavFallback() {
  return <NavLinks pathname={null} />;
}

function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Main" className="mx-auto flex max-w-3xl">
      {LINKS.map((link) => {
        const active = pathname !== null && (link.href === '/' ? pathname === '/' : pathname.startsWith(link.href));
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-12 flex-1 items-center justify-center border-b-2 px-2 text-sm font-medium ${
              active
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-300'
                : 'border-transparent text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
