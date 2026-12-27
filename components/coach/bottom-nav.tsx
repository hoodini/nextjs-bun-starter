'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { LogOut, Menu, User, UtensilsCrossed } from 'lucide-react';
import { NAV, prefetchOf } from '@/components/coach/nav-items';
import { BottomSheet } from '@/components/coach/ui';

/** Phone navigation: a slim top bar with the menu, and five tabs at the bottom. */
export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const row = 'rc-press flex items-center gap-3.5 w-full min-h-[52px] px-3 rounded-[13px] text-[17px] font-medium';
  return (
    <>
      <header className="md:hidden sticky top-0 z-40 flex items-center justify-between pl-4 pr-1.5 h-[calc(48px+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)]" style={{ background: 'var(--rc-paper)' }}>
        <Brand />
        <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="grid place-items-center w-11 h-11 rounded-full"><Menu className="w-6 h-6" aria-hidden /></button>
      </header>
      <nav aria-label="Main" className="md:hidden fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 pb-[env(safe-area-inset-bottom,0px)]" style={{ background: 'var(--rc-surface)', borderTop: '1px solid var(--rc-line)' }}>
        {NAV.filter((n) => n.tab).map((n) => {
          const on = pathname === n.href;
          return (
            <Link key={n.href} href={n.href} prefetch={prefetchOf(n.href)} aria-current={on ? 'page' : undefined}
              className="flex flex-col items-center justify-center gap-0.5 h-[60px] text-[12px] font-medium" style={{ color: on ? 'var(--rc-ink)' : 'var(--rc-ink-3)' }}>
              <span className="grid place-items-center w-14 h-8 rounded-full" style={on ? { background: 'var(--rc-orange-soft)', color: '#B8440A' } : undefined}><n.icon className="w-[22px] h-[22px]" aria-hidden /></span>
              {n.label}
            </Link>
          );
        })}
      </nav>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Menu">
        <div className="-mx-2">
          {NAV.filter((n) => !n.tab).map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} aria-current={pathname === n.href ? 'page' : undefined} className={row} style={pathname === n.href ? { background: 'var(--rc-orange-soft)' } : undefined}>
              <n.icon className="w-5 h-5" style={{ color: 'var(--rc-ink-3)' }} aria-hidden />{n.label}
            </Link>
          ))}
          <div className="my-2 mx-3" style={{ borderTop: '1px solid var(--rc-line)' }} />
          <Link href="/caltrack" className={row}><UtensilsCrossed className="w-5 h-5" style={{ color: 'var(--rc-ink-3)' }} aria-hidden />CalTrack</Link>
          <Link href="/" className={row}><User className="w-5 h-5" style={{ color: 'var(--rc-ink-3)' }} aria-hidden />Portfolio site</Link>
          <button type="button" onClick={() => signOut({ callbackUrl: '/' })} className={row}><LogOut className="w-5 h-5" style={{ color: 'var(--rc-ink-3)' }} aria-hidden />Sign out</button>
        </div>
      </BottomSheet>
    </>
  );
}

/** Three stripes: the Israel Trail blaze. */
export function Brand() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span aria-hidden className="grid grid-rows-3 w-[22px] h-[26px] rounded-[4px] overflow-hidden -rotate-6" style={{ boxShadow: '0 0 0 1px var(--rc-line-2)' }}>
        <span style={{ background: '#fff' }} /><span style={{ background: 'var(--rc-blue)' }} /><span style={{ background: 'var(--rc-orange)' }} />
      </span>
      <span className="rc-display text-[23px]">RunCoach</span>
    </span>
  );
}
