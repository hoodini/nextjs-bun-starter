/** GET everything the home screen shows, in one request (the refresh after a sync). */
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { getHome } from '@/lib/coach/dashboard-data';

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth.userId) return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 401 });
  try {
    return NextResponse.json(await getHome(auth.userId));
  } catch (err) {
    console.error('home failed:', err);
    return NextResponse.json({ error: 'Could not load your dashboard' }, { status: 500 });
  }
}
