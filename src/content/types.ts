import type data from './site.json';

/** Reusable content shapes. The rest of the hierarchy follows the JSON directly. */
export interface HeadingCopy {
  text: string;
  accent: string;
  accentOnNewLine: boolean;
  suffix?: string;
  eyebrow?: string;
}

export interface SocialLink {
  label: string;
  handle: string;
  url: string;
  enabled?: boolean;
  /** Identity profile for schema.org Person.sameAs; leave contact-only links unset. */
  sameAs?: boolean;
}

export interface Company {
  name: string;
  url: string;
  logo: string;
  width: number;
  height: number;
}

export interface Project {
  id: string;
  company: string;
  appearance: string;
  category: string;
  symbol: string;
  preview: {
    image: string;
    alt: string;
    width: number;
    height: number;
    linkLabel: string;
    caption: string;
  };
  sticker: string;
  role?: string;
  summary: string;
  details: { heading: string; items: string[] }[];
  caseStudy?: string;
  caseStudyLabel?: string;
}

export type Experience = (typeof data.resume.experience.items)[number];
export type Education = (typeof data.resume.education.items)[number];
export type IllustrationStage = { label: string; title: string; description: string };
export type CaseStudy = typeof data.caseStudies.vediq;
export type BrandCopy = typeof data.shared.brand;
export type NavigationCopy = typeof data.shared.navigation;
export type CopyEmailCopy = typeof data.shared.copyEmail;
export type ProductLayersCopy = typeof data.home.hero.illustration;
export type ProcessBoardCopy = typeof data.home.approach.processBoard;

export type SiteContent = Omit<typeof data, 'shared' | 'companies' | 'home'> & {
  shared: Omit<typeof data.shared, 'socials'> & { socials: SocialLink[] };
  companies: Record<string, Company>;
  home: Omit<typeof data.home, 'work'> & {
    work: Omit<typeof data.home.work, 'projects'> & { projects: Project[] };
  };
};
