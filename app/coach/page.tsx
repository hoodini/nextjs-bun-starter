import { Suspense } from 'react';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { getHome, type HomeData } from '@/lib/coach/dashboard-data';
import { CoachDashboard, HomeSkeleton } from '@/components/coach/dashboard';

/**
 * The home screen. The server starts the loads when the request arrives and
 * streams the finished screen into the skeleton, so the browser never waits
 * for its own JavaScript before asking for data.
 */
export const dynamic = 'force-dynamic';

async function load(): Promise<HomeData | null> {
  try {
    const { userId } = await getAuthenticatedUser();
    return userId ? await getHome(userId) : null;
  } catch (error) {
    console.error('home preload failed; the page will fetch instead:', error);
    return null;
  }
}

export default function CoachHomePage() {
  return <Suspense fallback={<HomeSkeleton />}><CoachDashboard initial={load()} /></Suspense>;
}
