import { site } from '../../../content';
import { createSocialCard } from '../../../components/social/SocialCard';

export const dynamic = 'force-static';

// Exported to out/assets/social-card.png by Next; no request-time server needed.
export function GET() {
  return createSocialCard(site);
}
