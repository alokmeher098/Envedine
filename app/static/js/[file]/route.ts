import { NextResponse } from 'next/server';
import { readAppFile, SCRIPTS } from '@/lib/app-pages';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  if (!(SCRIPTS as readonly string[]).includes(file)) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(readAppFile('js/' + file), {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': process.env.NODE_ENV === 'production' ? 'public, max-age=300' : 'no-store',
    },
  });
}
