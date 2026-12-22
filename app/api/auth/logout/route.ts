import { NextResponse } from 'next/server';
import { endSession } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST() {
  await endSession();
  // A relative address: behind Nginx the server only knows itself as localhost.
  return new NextResponse(null, { status: 303, headers: { Location: '/' } });
}
