import type { Viewport } from 'next';
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { barlow, barlowCondensed } from './fonts';
import { CoachSidebar } from '@/components/coach/sidebar';
import { MobileNav } from '@/components/coach/bottom-nav';
import { CoachSession } from '@/components/coach/coach-session';
import { PWAProvider } from '@/components/pwa/pwa-provider';

export const viewport: Viewport = { themeColor: '#ECEFF1' };

const theme = `runcoach-theme ${barlow.variable} ${barlowCondensed.variable}`;

/** The session is read on the server, so there is no loading screen while the browser asks for it. */
export default async function CoachLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) redirect('/');
  return (
    <CoachSession session={session} themeClass={theme}>
      <PWAProvider>
        <div className={`min-h-screen ${theme}`}>
          <CoachSidebar />
          <MobileNav />
          <main className="md:ml-[232px]">
            <div className="px-4 pt-3 pb-28 md:px-10 md:py-8 lg:px-12 max-w-[1320px]">{children}</div>
          </main>
        </div>
      </PWAProvider>
    </CoachSession>
  );
}
