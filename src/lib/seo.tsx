import 'server-only';
import type { Metadata } from 'next';
import { site } from '../content';
import { formatText } from './format';
import { routes, type PageKey } from './routes';

export const isPreview = process.env.SITE_PREVIEW === 'true';
export const origin = new URL(site.seo.origin).origin;
const identity = { ...site.shared.identity, website: site.shared.identity.website.label };
const imageTypes: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

function imageType(path: string) {
  return imageTypes[path.split('.').pop()?.toLowerCase() ?? ''];
}

const socialImage = {
  url: new URL(site.seo.socialImage.path, `${origin}/`).href,
  width: site.seo.socialImage.width,
  height: site.seo.socialImage.height,
  alt: site.seo.socialImage.alt,
  type: imageType(site.seo.socialImage.path),
};
const personId = `${origin}/#person`;
const websiteId = `${origin}/#website`;
const organizationId = (company: string) => `${origin}/#org-${company}`;

function pageCopy(key: PageKey) {
  return key === 'vediq' || key === 'heytheo' ? site.caseStudies[key] : site[key];
}

function caseStudyImage(key: PageKey) {
  if (key !== 'vediq' && key !== 'heytheo') return undefined;
  const project = site.home.work.projects.find((item) => item.id === site.caseStudies[key].project);
  if (!project) throw new Error(`Missing work project for build notes: ${key}`);
  return {
    url: new URL(project.preview.image, `${origin}/`).href,
    width: project.preview.width,
    height: project.preview.height,
    alt: project.preview.alt,
    type: imageType(project.preview.image),
  };
}

/** Employers marked current on the résumé, linked by stable organization IDs. */
function currentEmployers() {
  return site.resume.experience.items
    .filter((item) => item.timeline.some((stage) => stage.current))
    .map((item) => {
      const company = site.companies[item.company as keyof typeof site.companies];
      return {
        '@type': 'Organization',
        '@id': organizationId(item.company),
        name: company.name,
        ...(company.url ? { url: company.url } : {}),
      };
    });
}

export function pageMetadata(key: PageKey): Metadata {
  const copy = pageCopy(key);
  const title = formatText(copy.pageTitle, identity);
  const description = formatText(copy.description, identity);
  const canonical = `${origin}${routes[key]}`;
  const image = caseStudyImage(key) ?? socialImage;

  return {
    title,
    description,
    alternates: { canonical },
    robots: isPreview
      ? { index: false, follow: false }
      : key === 'print'
        ? { index: false, follow: true }
        : { index: true, follow: true, 'max-image-preview': 'large' },
    openGraph: {
      title,
      description,
      url: canonical,
      type: key === 'vediq' || key === 'heytheo' ? 'article' : 'website',
      siteName: site.seo.siteName,
      locale: site.seo.language.replace('-', '_'),
      images: [image],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export function StructuredData({ page }: { page: PageKey }) {
  const copy = pageCopy(page);
  const canonical = `${origin}${routes[page]}`;
  const title = formatText(copy.pageTitle, identity);
  const description = formatText(copy.description, identity);
  const preview = caseStudyImage(page);
  const primaryImage = preview
    ? {
        '@type': 'ImageObject',
        url: preview.url,
        width: preview.width,
        height: preview.height,
      }
    : undefined;
  const webpage = {
    '@type': page === 'resume' ? 'ProfilePage' : 'WebPage',
    '@id': `${canonical}#webpage`,
    url: canonical,
    name: title,
    description,
    inLanguage: site.seo.language,
    isPartOf: { '@id': websiteId },
    about: { '@id': personId },
    ...(primaryImage ? { primaryImageOfPage: primaryImage } : {}),
    ...(['home', 'resume'].includes(page) ? { mainEntity: { '@id': personId } } : {}),
    ...(page === 'vediq' || page === 'heytheo'
      ? { breadcrumb: { '@id': `${canonical}#breadcrumb` } }
      : {}),
  };
  const graph: object[] = [
    {
      '@type': 'Person',
      '@id': personId,
      name: identity.name,
      alternateName: identity.handle,
      url: `${origin}/`,
      jobTitle: site.seo.person.jobTitle,
      hasOccupation: { '@type': 'Occupation', name: site.seo.person.jobTitle },
      worksFor: currentEmployers(),
      alumniOf: site.resume.education.items.map((item) => ({
        '@type': 'EducationalOrganization',
        name: item.institution,
      })),
      email: `mailto:${identity.email}`,
      homeLocation: { '@type': 'Place', name: identity.location },
      // Only identity profiles belong in sameAs; chat links are contact routes.
      sameAs: site.shared.socials
        .filter(
          (item) => item.enabled !== false && item.sameAs === true && /^https:\/\//.test(item.url),
        )
        .map((item) => item.url),
      knowsAbout: site.resume.profile.toolkit.items,
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      url: `${origin}/`,
      name: site.seo.siteName,
      inLanguage: site.seo.language,
      publisher: { '@id': personId },
    },
    webpage,
  ];
  if (page === 'vediq' || page === 'heytheo') {
    const study = site.caseStudies[page];
    const companyKey = site.home.work.projects.find((item) => item.id === study.project)!
      .company as keyof typeof site.companies;
    const company = site.companies[companyKey];
    graph.push(
      {
        '@type': 'Article',
        '@id': `${canonical}#article`,
        url: canonical,
        headline: `${study.heading.text} ${study.heading.accent}`.replace(/\s+/g, ' ').trim(),
        description,
        author: { '@id': personId },
        publisher: { '@id': personId },
        about: {
          '@type': 'Organization',
          '@id': organizationId(companyKey),
          name: company.name,
          ...(company.url ? { url: company.url } : {}),
        },
        mainEntityOfPage: { '@id': webpage['@id'] },
        image: primaryImage,
        inLanguage: site.seo.language,
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonical}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: company.name, item: canonical },
        ],
      },
    );
  }

  // Escape '<' so editable JSON cannot terminate the structured-data script.
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll(
          '<',
          '\\u003c',
        ),
      }}
    />
  );
}
