import { Suspense } from 'react';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { getTrends, type TrendsData } from '@/lib/coach/visual-data';
import { Trends } from '@/components/coach/trends';
import Loading from '../loading';

export const dynamic = 'force-dynamic';

async function load(): Promise<TrendsData | null> {
  try {
    const { userId } = await getAuthenticatedUser();
    return userId ? await getTrends(userId) : null;
  } catch (error) {
    console.error('trends failed:', error);
    return null;
  }
}

export default function TrendsPage() {
  return <Suspense fallback={<Loading />}><Trends data={load()} /></Suspense>;
}
