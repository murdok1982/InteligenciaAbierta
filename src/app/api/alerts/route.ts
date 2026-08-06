import { NextResponse } from 'next/server';
import { buildAlertsResponse } from '@/lib/alertProviders';

export const dynamic = 'force-dynamic';

// Air-raid alerts. Provider depends on the active conflict (see alertProviders).
// Empty array = no active alerts (which is good)
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get('conflict');
  const data = await buildAlertsResponse(key);

  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=3' },
  });
}
