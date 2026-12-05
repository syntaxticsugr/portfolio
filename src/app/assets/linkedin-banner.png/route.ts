import { site } from '../../../content';
import { createSocialCard } from '../../../components/social/SocialCard';

export const dynamic = 'force-static';

// Reuse the social renderer with a layout sized for a LinkedIn profile cover.
export function GET() {
  return createSocialCard(site, 'linkedin');
}
