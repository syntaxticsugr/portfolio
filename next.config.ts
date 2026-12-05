import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Keep local agent notes in the ignored syntaxticsugr/ directory.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // All routes render at build time; deploy the out/ folder to static hosting.
  output: 'export',
  typedRoutes: true,
  // Static hosting has no on-demand image optimizer. Keep image URLs local.
  images: { unoptimized: true },
  trailingSlash: false,
  devIndicators: false,
};

export default nextConfig;
