'use client';

import { useEffect } from 'react';
import type { Session } from 'next-auth';
import { SessionProvider } from 'next-auth/react';

/**
 * The coach pages' session, already known from the server.
 *
 * `themeClass` also goes on <body> while a coach page is open: sheets, menus
 * and selects are drawn there, outside the page, and without the theme every
 * colour variable in them is empty (a white Save button on white).
 */
export function CoachSession({ session, themeClass, children }: { session: Session; themeClass: string; children: React.ReactNode }) {
  useEffect(() => {
    const classes = themeClass.split(' ').filter((c) => !document.body.classList.contains(c));
    document.body.classList.add(...classes);
    return () => document.body.classList.remove(...classes);
  }, [themeClass]);
  return <SessionProvider session={session}>{children}</SessionProvider>;
}
