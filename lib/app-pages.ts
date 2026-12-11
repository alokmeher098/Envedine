import fs from 'fs';
import path from 'path';

// The restaurant screens are plain HTML + JS pages in app-src/. The server fills in each
// restaurant's settings (window.QM_CONFIG) and points the scripts at /static/js/.
export const PAGES = ['menu.html', 'kitchen.html', 'waiter.html', 'admin.html'] as const;
export const SCRIPTS = ['store.js', 'ui.js', 'qrcode.js', 'loader.js', 'ai.js'] as const;

const cache = new Map<string, string>();
const dev = process.env.NODE_ENV !== 'production';

export function readAppFile(rel: string): string {
  const hit = cache.get(rel);
  if (hit && !dev) return hit;
  const text = fs.readFileSync(path.join(process.cwd(), 'app-src', rel), 'utf8');
  cache.set(rel, text);
  return text;
}

const esc = (s: string) => s.replace(/</g, '\\u003c');

export function renderPage(page: string, config: Record<string, unknown> | null): string {
  let html = readAppFile(page);
  const cfg = config ? `<script>window.QM_CONFIG=${esc(JSON.stringify(config))};</script>` : '<script>window.QM_CONFIG={};</script>';
  html = html.replace('<script src="js/config.js"></script>', cfg);
  html = html.replace(/src="js\//g, 'src="/static/js/');
  return html;
}

export const htmlHeaders = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};
