import { NextResponse } from 'next/server';
import { staffMemberId } from '@/lib/team';
import { accountFromToken, SESSION_COOKIE } from '@/lib/auth';
import { bySlug, canManage } from '@/lib/restaurant';
import { access, TEAM } from '@/lib/plans';
import { htmlHeaders, PAGES, renderPage } from '@/lib/app-pages';

export const runtime = 'nodejs';

function notice(title: string, text: string, status = 200) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FBF8F3;color:#17171C;font:16px/1.5 system-ui,sans-serif;padding:20px;box-sizing:border-box}
div{max-width:420px;text-align:center}h1{font-size:22px}a{color:#3F5600;font-weight:700}</style></head>
<body><div><h1>${title}</h1><p>${text}</p></div></body></html>`;
  return new NextResponse(html, { status, headers: htmlHeaders });
}

// /r/<restaurant>/menu.html, kitchen.html, waiter.html, admin.html
export async function GET(req: Request, ctx: { params: Promise<{ slug: string; page: string }> }) {
  const { slug, page } = await ctx.params;
  if (!(PAGES as readonly string[]).includes(page)) return notice('Page not found', 'Please check the link.', 404);
  const r = await bySlug(slug);
  if (!r) return notice('Restaurant not found', 'Please check the link or scan the QR code again.', 404);
  const acc = access(r);
  if (page === 'waiter.html' && (acc.plan === 'starter' || acc.plan === 'cart')) {
    return notice('Waiter page', 'The waiter page is part of the Growth plan. The owner can upgrade in their Envedine account.');
  }
  const token = /(?:^|;\s*)ed_session=([^;]+)/.exec(req.headers.get('cookie') || '')?.[1];
  const acct = token && SESSION_COOKIE ? await accountFromToken(decodeURIComponent(token)) : null;
  const owner = await canManage(acct, r);
  const staff = acct && !owner ? !!(await staffMemberId(acct.id, r.id)) : false;
  return new NextResponse(
    renderPage(page, { api: `/api/r/${r.slug}/rpc/`, slug: r.slug, plan: acc.plan, team: TEAM[acc.plan], ownerSession: owner, staffSession: staff }),
    { headers: htmlHeaders },
  );
}
