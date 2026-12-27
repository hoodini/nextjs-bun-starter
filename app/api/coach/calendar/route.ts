/** GET what the plan calendar draws over the plan: a year of runs, and training races. */
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/get-user';
import { getCalendar } from '@/lib/coach/visual-data';

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth.userId) return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 401 });
  try {
    return NextResponse.json(await getCalendar(auth.userId));
  } catch (err) {
    console.error('calendar failed:', err);
    return NextResponse.json({ error: 'Could not load the calendar' }, { status: 500 });
  }
}
