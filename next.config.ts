import type { NextConfig } from 'next';

const development = process.env.NODE_ENV === 'development';
const pdfApiOrigin = development ? process.env.RESUME_PDF_API_ORIGIN : undefined;

const nextConfig: NextConfig = {
  // Keep local agent notes in the ignored syntaxticsugr/ directory.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // All routes render at build time; deploy the out/ folder to static hosting.
  output: development ? undefined : 'export',
  typedRoutes: true,
  // Static hosting has no on-demand image optimizer. Keep image URLs local.
  images: { unoptimized: true },
  trailingSlash: false,
  devIndicators: false,
  ...(pdfApiOrigin
    ? {
        async rewrites() {
          return [{ source: '/api/resume.pdf', destination: `${pdfApiOrigin}/api/resume.pdf` }];
        },
      }
    : {}),
};

export default nextConfig;
