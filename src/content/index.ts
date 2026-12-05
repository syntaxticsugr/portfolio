import 'server-only';
import data from './site.json';
import type { SiteContent } from './types';

export const site: SiteContent = data;
export const activeSocials = site.shared.socials.filter(
  (link) => link.enabled !== false && link.url,
);
export * from './types';
