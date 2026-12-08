import 'server-only';
import { site } from '../content';
import { formatText } from './format';
import { routes } from './routes';
import { origin } from './seo';

/** Plain-text summaries for AI assistants, generated from the same content as the pages. */

type CompanyKey = keyof typeof site.companies;

const identity = { ...site.shared.identity, website: site.shared.identity.website.label };
const format = (text: string) => formatText(text, identity).replace(/\s+/g, ' ').trim();
const companyName = (key: string) => site.companies[key as CompanyKey].name;
const caseStudyKeys = ['vediq', 'heytheo'] as const;

function introduction() {
  const current = site.resume.experience.items
    .filter((item) => item.timeline.some((stage) => stage.current))
    .map((item) => `${item.title} at ${companyName(item.company)}`);
  return [
    `# ${identity.name}`,
    '',
    `> ${identity.name} (@${identity.handle}) is a ${site.seo.person.jobTitle.toLowerCase()} based in ${identity.location}.${current.length ? ` Currently ${current.join(' and ')}.` : ''}`,
    '',
    format(site.home.hero.description),
    '',
    ...site.resume.profile.paragraphs.flatMap((text) => [format(text), '']),
    `Toolkit: ${site.resume.profile.toolkit.items.join(', ')}.`,
    '',
  ];
}

function pages() {
  const link = (path: string, label: string, description: string) =>
    `- [${label}](${origin}${path}): ${format(description)}`;
  return [
    '## Pages',
    '',
    link(routes.home, 'Home', site.home.description),
    link(routes.resume, 'Résumé', site.resume.description),
    ...caseStudyKeys.map((key) =>
      link(routes[key], companyName(key), site.caseStudies[key].description),
    ),
    '',
  ];
}

function contact() {
  const profiles = site.shared.socials.filter(
    (item) => item.enabled !== false && item.sameAs === true,
  );
  return [
    '## Profiles',
    '',
    ...profiles.map((item) => `- [${item.label}](${item.url})`),
    '',
    '## Contact',
    '',
    `- Email: ${identity.email}`,
    `- Website: ${origin}/`,
    '',
  ];
}

function experience() {
  return [
    `## ${site.resume.experience.title}`,
    '',
    ...site.resume.experience.items.flatMap((item) => [
      `### ${item.title}, ${companyName(item.company)} (${item.dates})`,
      '',
      [item.employmentType, item.arrangement, item.location].filter(Boolean).join(' · '),
      ...(item.timeline.length > 1
        ? ['', ...item.timeline.map((stage) => `- ${stage.label}: ${stage.dates}`)]
        : []),
      '',
      format(item.summary),
      '',
      ...item.highlights.map((text) => `- ${format(text)}`),
      ...(item.note ? ['', format(item.note)] : []),
      '',
    ]),
  ];
}

function education() {
  return [
    `## ${site.resume.education.title}`,
    '',
    ...site.resume.education.items.map((item) => {
      const course = [item.course, item.specialisation].filter(Boolean).join(', ');
      return `- ${course} — ${item.institution} (${item.dates})${item.result ? `, ${item.result}` : ''}`;
    }),
    '',
  ];
}

function caseStudies() {
  return caseStudyKeys.flatMap((key) => {
    const study = site.caseStudies[key];
    const project = site.home.work.projects.find((item) => item.id === study.project);
    if (!project) throw new Error(`Missing work project for case study: ${key}`);
    return [
      `## ${companyName(project.company)} (${origin}${routes[key]})`,
      '',
      format(study.context),
      '',
      format(study.responsibility),
      '',
      ...project.details.flatMap((part) => [
        `### ${format(part.heading)}`,
        '',
        ...part.items.map((text) => `- ${format(text)}`),
        '',
      ]),
      format(study.evidenceNote),
      '',
    ];
  });
}

export function llmsSummary() {
  return [
    ...introduction(),
    ...pages(),
    ...contact(),
    '## Optional',
    '',
    `- [Full profile](${origin}/llms-full.txt): Experience, education and project details in one file.`,
    '',
  ].join('\n');
}

export function llmsFull() {
  return [...introduction(), ...contact(), ...experience(), ...education(), ...caseStudies()].join(
    '\n',
  );
}

export function textResponse(body: string) {
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
