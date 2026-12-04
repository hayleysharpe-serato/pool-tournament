'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Status' },
  { href: '/schedule', label: 'Schedule' },
  { href: '/results', label: 'Results' },
  { href: '/rules', label: 'Rules' },
] as const;
const ADMIN_LINK = { href: '/admin', label: 'Admin' } as const;

/** The Admin link shows only to a signed-in admin. Others reach admin sign-in from the sign-in page. */
export function Nav({ showAdmin }: { showAdmin: boolean }) {
  return <NavLinks pathname={usePathname()} showAdmin={showAdmin} />;
}

/** Shown while the current path and viewer are not known yet (prerendered shell). */
export function NavFallback() {
  return <NavLinks pathname={null} showAdmin={false} />;
}

function NavLinks({ pathname, showAdmin }: { pathname: string | null; showAdmin: boolean }) {
  const links = showAdmin ? [...LINKS, ADMIN_LINK] : LINKS;
  return (
    <nav aria-label="Main" className="mx-auto flex max-w-3xl">
      {links.map((link) => {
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
