/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Netlify builds its own server bundle; a VPS uses the standalone server.
  output: process.env.NETLIFY ? undefined : 'standalone',
  outputFileTracingIncludes: { '/**': ['./app-src/**/*', './db/**/*'] },
  async headers() {
    const prod = process.env.NODE_ENV === 'production';
    // Only our own scripts, images stored in the database, and Google Fonts. Blocks injected
    // scripts from other sites, data being sent elsewhere, and other sites framing our pages.
    const csp = [
      "default-src 'self'", "script-src 'self' 'unsafe-inline'" + (prod ? '' : " 'unsafe-eval'"),
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob:", "connect-src 'self'", "frame-ancestors 'self'", "base-uri 'self'",
      "form-action 'self'", "object-src 'none'",
    ].join('; ');
    return [{ source: '/:path*', headers: [
      { key: 'Content-Security-Policy', value: csp },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      ...(prod ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ] }];
  },
};
export default nextConfig;
