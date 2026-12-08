import { stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { routes } from '../../src/lib/routes.ts';
import { driveFileLinks } from '../../src/lib/drive-file.ts';
import { isSymbolName, symbolPaths } from '../../src/lib/symbols.ts';

const PUBLIC = fileURLToPath(new URL('../../public/', import.meta.url));
const SECTIONS = ['work', 'approach', 'contact'];

/** Validate editable content without importing React or changing the source JSON. */
export async function validateContent(content, { publicDirectory = PUBLIC } = {}) {
  const issues = [];
  const assets = [];
  const linkedCompanies = new Set();
  const get = (path) => path.split('.').reduce((value, key) => value?.[key], content);
  const text = (path, allowEmpty = false) => {
    const value = get(path);
    if (typeof value !== 'string' || (!allowEmpty && !value.trim()))
      issues.push(`${path} must be ${allowEmpty ? 'a quoted text value' : 'non-empty text'}.`);
  };
  const object = (path) => {
    const value = get(path);
    if (!value || typeof value !== 'object' || Array.isArray(value))
      issues.push(`${path} must be an object { ... }.`);
  };
  const list = (path, minimum = 0) => {
    const value = get(path);
    if (!Array.isArray(value)) {
      issues.push(`${path} must be a list [ ... ].`);
      return [];
    }
    if (value.length < minimum)
      issues.push(`${path} needs at least ${minimum} item${minimum === 1 ? '' : 's'}.`);
    return value;
  };
  const fields = (path, keys, optionalText = []) => {
    object(path);
    keys.forEach((key) => text(`${path}.${key}`, optionalText.includes(key)));
  };
  const strings = (path, minimum = 0) =>
    list(path, minimum).forEach((_, index) => text(`${path}.${index}`));
  const symbol = (path) => {
    if (!isSymbolName(get(path)))
      issues.push(`${path} must name a shared symbol: ${Object.keys(symbolPaths).join(', ')}.`);
  };
  const heading = (path) => {
    fields(path, ['text', 'accent'], ['accent']);
    if (typeof get(`${path}.accentOnNewLine`) !== 'boolean')
      issues.push(`${path}.accentOnNewLine must be true or false.`);
    for (const key of ['suffix', 'eyebrow'])
      if (get(`${path}.${key}`) !== undefined) text(`${path}.${key}`, true);
  };
  const dimension = (path) => {
    const value = get(path);
    if (!Number.isInteger(value) || value <= 0) issues.push(`${path} must be a positive integer.`);
  };
  const https = (path, allowEmpty = false) => {
    const value = get(path);
    if (allowEmpty && value === '') return;
    try {
      const url = new URL(value);
      if (
        typeof value !== 'string' ||
        url.protocol !== 'https:' ||
        !url.hostname ||
        url.username ||
        url.password
      )
        throw new Error('Invalid URL');
    } catch {
      issues.push(`${path} must be a valid HTTPS URL.`);
    }
  };
  const asset = (path, allowEmpty = false) => {
    const value = get(path);
    if (allowEmpty && value === '') return;
    if (
      typeof value !== 'string' ||
      !/^\/?assets\//.test(value) ||
      /[?#\\]/.test(value) ||
      value.split('/').includes('..')
    ) {
      issues.push(`${path} must name a local file under assets/.`);
    } else {
      assets.push({ path, value });
    }
  };
  const companyReference = (path, linked = false) => {
    const value = get(path);
    if (typeof value !== 'string' || !Object.hasOwn(content?.companies ?? {}, value))
      issues.push(`${path} must name a record in companies.`);
    else if (linked) linkedCompanies.add(value);
  };
  const uniqueRecords = (path, minimum = 0, linked = false) => {
    const seen = new Set();
    const items = list(path, minimum);
    items.forEach((item, index) => {
      const entry = `${path}.${index}`;
      object(entry);
      if (typeof item?.id !== 'string' || !/^[a-z][a-z0-9-]*$/i.test(item.id))
        issues.push(`${entry}.id needs a name using letters, numbers or hyphens.`);
      if (seen.has(item?.id)) issues.push(`${entry}.id duplicates "${item?.id}".`);
      seen.add(item?.id);
      companyReference(`${entry}.company`, linked);
    });
    return items;
  };

  fields('shared.identity', ['name', 'handle', 'email', 'location', 'timezone']);
  if (
    typeof get('shared.identity.email') === 'string' &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(get('shared.identity.email'))
  )
    issues.push('shared.identity.email must be an email address.');
  fields('shared.identity.website', ['label', 'url']);
  https('shared.identity.website.url');
  fields('shared.brand', ['primary', 'secondary', 'suffix', 'homeLabel'], ['secondary', 'suffix']);
  fields('shared.navigation', ['resumeLabel', 'menuLabel', 'label', 'skipLabel', 'backToTopLabel']);
  const sections = new Set();
  list('shared.navigation.items', 1).forEach((item, index) => {
    const path = `shared.navigation.items.${index}`;
    fields(path, ['label', 'section']);
    if (!SECTIONS.includes(item?.section))
      issues.push(`${path}.section must be work, approach or contact.`);
    if (sections.has(item?.section)) issues.push(`${path}.section duplicates a navigation item.`);
    sections.add(item?.section);
  });
  fields('shared.footer', ['tagline', 'note']);
  fields('shared.copyEmail', [
    'label',
    'copiedLabel',
    'ariaLabel',
    'copiedAriaLabel',
    'successMessage',
    'failureMessage',
  ]);
  list('shared.socials').forEach((item, index) => {
    const path = `shared.socials.${index}`;
    fields(path, ['label', 'handle', 'url'], ['url']);
    if (item?.enabled !== undefined && typeof item.enabled !== 'boolean')
      issues.push(`${path}.enabled must be true or false.`);
    if (item?.sameAs !== undefined && typeof item.sameAs !== 'boolean')
      issues.push(`${path}.sameAs must be true or false.`);
    if (item?.enabled === false) return;
    https(`${path}.url`);
  });

  object('companies');
  for (const key of Object.keys(get('companies') ?? {})) {
    const path = `companies.${key}`;
    fields(path, ['name', 'url', 'logo'], ['url', 'logo']);
    https(`${path}.url`, true);
    asset(`${path}.logo`, true);
    if (get(`${path}.logo`)) {
      dimension(`${path}.width`);
      dimension(`${path}.height`);
    }
  }

  for (const key of ['home', 'resume', 'print']) fields(key, ['pageTitle', 'description']);
  for (const path of [
    'home.hero.heading',
    'home.work.heading',
    'home.approach.heading',
    'home.contact.heading',
    'resume.heading',
  ])
    heading(path);
  fields('home.hero', ['role', 'remoteLabel', 'description', 'brandsLabel']);
  for (const key of ['primaryAction', 'secondaryAction']) {
    const path = `home.hero.${key}`;
    fields(path, ['label', 'section']);
    if (!SECTIONS.includes(get(`${path}.section`)))
      issues.push(`${path}.section must be work, approach or contact.`);
  }
  list('home.hero.companies').forEach((_, index) =>
    companyReference(`home.hero.companies.${index}`, true),
  );
  fields('home.hero.illustration', ['heading', 'caption', 'controlsLabel']);
  fields('home.hero.illustration.layers', ['interface', 'services', 'infrastructure']);
  fields('home.hero.illustration.motionLabels', ['pause', 'resume', 'reducedMotion']);
  fields('home.approach.processBoard', [
    'heading',
    'ideaNote',
    'codeNote',
    'launchStamp',
    'controlsLabel',
  ]);
  for (const [path, stages] of [
    ['home.hero.illustration', ['experience', 'intelligence', 'infrastructure']],
    ['home.approach.processBoard', ['idea', 'design', 'build', 'launch']],
  ])
    for (const stage of stages)
      fields(`${path}.stages.${stage}`, ['label', 'title', 'description']);

  text('home.work.intro');
  const projects = uniqueRecords('home.work.projects', 1, true);
  projects.forEach((item, index) => {
    const path = `home.work.projects.${index}`;
    fields(path, ['appearance', 'category', 'symbol', 'sticker', 'summary']);
    symbol(`${path}.symbol`);
    if (item?.role !== undefined) text(`${path}.role`);
    const experience = content?.resume?.experience?.items;
    if (
      !item?.role &&
      (!Array.isArray(experience) ||
        !experience.some(
          (entry) =>
            entry?.company === item?.company &&
            typeof entry?.title === 'string' &&
            entry.title.trim(),
        ))
    ) {
      issues.push(
        `${path}.role is required when the company has no matching résumé experience title.`,
      );
    }
    fields(`${path}.preview`, ['image', 'alt', 'linkLabel', 'caption']);
    asset(`${path}.preview.image`);
    dimension(`${path}.preview.width`);
    dimension(`${path}.preview.height`);
    list(`${path}.details`, 1).forEach((_, part) => {
      text(`${path}.details.${part}.heading`);
      strings(`${path}.details.${part}.items`, 1);
    });
    if (item?.caseStudy !== undefined) {
      if (!Object.hasOwn(routes, item.caseStudy) || !['vediq', 'heytheo'].includes(item.caseStudy))
        issues.push(`${path}.caseStudy must name an existing case-study route.`);
      text(`${path}.caseStudyLabel`);
    }
  });
  text('home.approach.intro');
  list('home.approach.steps', 1).forEach((_, index) => {
    const path = `home.approach.steps.${index}`;
    fields(path, ['symbol', 'title', 'description']);
    symbol(`${path}.symbol`);
  });
  fields('home.contact', ['eyebrow', 'intro']);

  text('resume.printButtonLabel');
  strings('resume.profile.paragraphs', 1);
  fields('resume.profile.quote', ['text', 'emphasis']);
  fields('resume.profile.note', ['text', 'emphasis']);
  text('resume.profile.toolkit.title');
  strings('resume.profile.toolkit.items');
  fields('resume.profile.toolkit.more', ['label', 'ariaLabel', 'url']);
  https('resume.profile.toolkit.more.url');
  text('resume.experience.title');
  text('resume.experience.timelineLabel');
  uniqueRecords('resume.experience.items', 1).forEach((_, index) => {
    const path = `resume.experience.items.${index}`;
    fields(
      path,
      ['title', 'employmentType', 'location', 'arrangement', 'dates', 'summary', 'note'],
      ['employmentType', 'note'],
    );
    strings(`${path}.highlights`);
    const timeline = list(`${path}.timeline`, 1);
    timeline.forEach((stage, stageIndex) => {
      const stagePath = `${path}.timeline.${stageIndex}`;
      fields(stagePath, ['label', 'dates']);
      if (typeof stage?.current !== 'boolean')
        issues.push(`${stagePath}.current must be true or false.`);
      if (stage?.current === true && stageIndex !== timeline.length - 1)
        issues.push(`${stagePath}.current can only be true for the final stage.`);
    });
  });
  text('resume.education.title');
  list('resume.education.items', 1).forEach((_, index) =>
    fields(
      `resume.education.items.${index}`,
      ['dates', 'institution', 'course', 'specialisation', 'result'],
      ['specialisation'],
    ),
  );

  fields('print', ['actionsLabel', 'backLabel', 'printLabel']);
  heading('print.heading');
  fields('print.document', ['url', 'title', 'description', 'fallbackText', 'linkLabel']);
  fields('print.viewer', [
    'loadingLabel',
    'loadingDescription',
    'errorTitle',
    'errorDescription',
    'retryLabel',
    'zoomInLabel',
    'zoomOutLabel',
    'resetZoomLabel',
    'zoomLabel',
    'pageLabel',
    'renderingLabel',
  ]);
  try {
    driveFileLinks(get('print.document.url'));
  } catch {
    issues.push(
      'print.document.url must be a Google Drive file link: https://drive.google.com/file/d/FILE_ID/view',
    );
  }

  fields('caseStudies.shared', [
    'authorLabel',
    'backLabel',
    'roleLabel',
    'contributionsHeading',
    'publicLinkLabel',
    'contactLabel',
  ]);
  for (const key of ['vediq', 'heytheo']) {
    const path = `caseStudies.${key}`;
    fields(path, [
      'project',
      'pageTitle',
      'description',
      'contextHeading',
      'context',
      'responsibility',
      'evidenceNote',
    ]);
    heading(`${path}.heading`);
    if (!projects.some((project) => project?.id === get(`${path}.project`)))
      issues.push(`${path}.project must reference a project id in home.work.projects.`);
  }

  fields('seo', ['origin', 'siteName', 'language']);
  https('seo.origin');
  try {
    if (new URL(get('seo.origin')).origin !== get('seo.origin'))
      issues.push('seo.origin must not include a path or trailing slash.');
  } catch {
    /* Reported above. */
  }
  fields('seo.socialImage', ['path', 'alt']);
  // This asset is generated by the matching static Next route, not copied from public/.
  if (!['assets/social-card.png', '/assets/social-card.png'].includes(get('seo.socialImage.path')))
    issues.push('seo.socialImage.path must match the generated route /assets/social-card.png.');
  dimension('seo.socialImage.width');
  dimension('seo.socialImage.height');
  if (get('seo.socialImage.width') !== 1200 || get('seo.socialImage.height') !== 630)
    issues.push('seo.socialImage dimensions must match the 1200 × 630 social-card canvas.');
  text('seo.person.jobTitle');
  object('seo.pages');
  for (const key of Object.keys(get('seo.pages') ?? {})) {
    if (!Object.hasOwn(routes, key))
      issues.push(
        `seo.pages.${key} must name an existing Next route. Add the page route before including it in the sitemap.`,
      );
  }
  for (const [key, route] of Object.entries(routes)) {
    if (get(`seo.pages.${key}.path`) !== route)
      issues.push(`seo.pages.${key}.path must match the Next route ${route}.`);
    const date = get(`seo.pages.${key}.lastmod`);
    if (
      date !== undefined &&
      (typeof date !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date)
    )
      issues.push(`seo.pages.${key}.lastmod must be a real YYYY-MM-DD date.`);
  }
  fields('notFound', ['pageTitle', 'heading', 'description', 'homeLabel', 'resumeLabel']);

  for (const key of linkedCompanies) {
    if (get(`companies.${key}.url`) === '')
      issues.push(
        `companies.${key}.url must be a valid HTTPS URL because this company is linked from the homepage.`,
      );
  }

  for (const { path, value } of assets) {
    const file = resolve(publicDirectory, value.replace(/^\//, ''));
    try {
      if (!file.startsWith(`${resolve(publicDirectory)}${sep}`) || !(await stat(file)).isFile())
        throw new Error('Not a public file');
    } catch {
      issues.push(`${path} points to a missing public asset: ${value}.`);
    }
  }
  return issues;
}
