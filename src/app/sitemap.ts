import type { MetadataRoute } from 'next';
import { site } from '../content';
import { isPreview, origin } from '../lib/seo';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  if (isPreview) return [];
  const pages: Record<string, { path: string; lastmod?: string }> = site.seo.pages;
  return Object.entries(pages)
    .filter(([key]) => key !== 'print')
    .map(([, page]) => ({
      url: `${origin}${page.path}`,
      ...(page.lastmod ? { lastModified: page.lastmod } : {}),
    }));
}
