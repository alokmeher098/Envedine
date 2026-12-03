/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Netlify builds its own server bundle; a VPS uses the standalone server.
  output: process.env.NETLIFY ? undefined : 'standalone',
  outputFileTracingIncludes: { '/**': ['./app-src/**/*', './db/**/*'] },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ] }];
  },
};
export default nextConfig;
