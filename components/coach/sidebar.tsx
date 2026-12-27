'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { LogOut, User, UtensilsCrossed } from 'lucide-react';
import { Brand } from '@/components/coach/bottom-nav';
import { NAV, prefetchOf } from '@/components/coach/nav-items';

export function CoachSidebar() {
  const pathname = usePathname();
  const row = 'flex items-center gap-3 px-3 min-h-10 rounded-[11px] text-[15px] font-medium';
  const link = (n: (typeof NAV)[number]) => {
    const on = pathname === n.href;
    return (
      <Link key={n.href} href={n.href} prefetch={prefetchOf(n.href)} aria-current={on ? 'page' : undefined} className={`${row} ${on ? '' : 'rc-press'}`}
        style={on ? { background: 'var(--rc-orange-soft)', color: 'var(--rc-ink)' } : { color: 'var(--rc-ink-2)' }}>
        <n.icon className="w-[18px] h-[18px] shrink-0" style={{ color: on ? '#B8440A' : 'var(--rc-ink-3)' }} aria-hidden />{n.label}
      </Link>
    );
  };
  return (
    <aside className="hidden md:flex flex-col fixed left-0 top-0 h-screen w-[232px] z-40 px-3 py-5 overflow-y-auto" style={{ background: 'var(--rc-surface)', borderRight: '1px solid var(--rc-line)' }}>
      <div className="px-3 pb-5"><Brand /></div>
      <nav aria-label="Main" className="flex flex-col gap-0.5">
        {NAV.filter((n) => n.tab).map(link)}
        <div className="my-3 mx-3" style={{ borderTop: '1px solid var(--rc-line)' }} />
        {NAV.filter((n) => !n.tab).map(link)}
      </nav>
      <div className="mt-auto pt-3 flex flex-col gap-0.5" style={{ color: 'var(--rc-ink-3)' }}>
        <Link href="/caltrack" className={`${row} rc-press`}><UtensilsCrossed className="w-[18px] h-[18px]" aria-hidden />CalTrack</Link>
        <Link href="/" className={`${row} rc-press`}><User className="w-[18px] h-[18px]" aria-hidden />Portfolio site</Link>
        <button type="button" onClick={() => signOut({ callbackUrl: '/' })} className={`${row} rc-press text-left`}><LogOut className="w-[18px] h-[18px]" aria-hidden />Sign out</button>
      </div>
    </aside>
  );
}
