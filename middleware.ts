import { NextResponse, type NextRequest } from 'next/server';

// CSRF protection: a form or script on another website must not be able to make a signed-in
// owner's browser change things here. Changes (POST etc.) are only accepted from our own pages.
export function middleware(req: NextRequest) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return NextResponse.next();
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
  const origin = req.headers.get('origin');
  if (origin) {
    let oh = '';
    try { oh = new URL(origin).host; } catch { /* bad origin */ }
    if (oh !== host) return NextResponse.json({ error: 'Request blocked.' }, { status: 403 });
  } else if (req.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.json({ error: 'Request blocked.' }, { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: ['/api/:path*'] };
