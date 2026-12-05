import Image from 'next/image';
import { site } from '../../content';
import { assetUrl } from '../../lib/urls';

// Keep brand data out of the shared primitives imported by Client Components.
export function CompanyLogo({ company, className = '' }: { company: string; className?: string }) {
  const info = site.companies[company];
  if (!info) return <>{company}</>;
  return info.logo ? (
    <Image
      className={className}
      src={assetUrl(info.logo)}
      alt={info.name}
      width={info.width}
      height={info.height}
      loading="eager"
    />
  ) : (
    <>{info.name}</>
  );
}
