import { NextResponse } from 'next/server';

// envedine.com/r/<restaurant> opens the guest menu.
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const url = new URL(req.url);
  return NextResponse.redirect(new URL(`/r/${encodeURIComponent(slug)}/menu.html${url.search}`, req.url), 307);
}
