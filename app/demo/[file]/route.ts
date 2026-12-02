import { NextResponse } from 'next/server';
import { htmlHeaders, PAGES, renderPage } from '@/lib/app-pages';

export const runtime = 'nodejs';

// Try-it-yourself demo: the same screens with a sample restaurant, kept in the visitor's browser.
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  if (file === 'index.html') return new NextResponse(renderPage('demo.html', null), { headers: htmlHeaders });
  if (!(PAGES as readonly string[]).includes(file)) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(renderPage(file, null), { headers: htmlHeaders });
}
