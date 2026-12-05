import Image from 'next/image';
import Link from 'next/link';
import { site } from '../content';
import { routes } from '../lib/routes';
import { assetUrl, safeUrl } from '../lib/urls';
import { getProjectContext } from '../lib/project-context';
import { Heading, Lines } from '../components/ui';
import { CompanyLogo } from '../components/ui/CompanyLogo';
import { ExperienceTimeline } from '../components/resume/ExperienceTimeline';
import './case-study.css';

export default function CaseStudyPage({ companyKey }: { companyKey: 'vediq' | 'heytheo' }) {
  const copy = site.caseStudies[companyKey];
  const shared = site.caseStudies.shared;
  const project = site.home.work.projects.find((item) => item.id === copy.project);
  if (!project) throw new Error(`Missing work project for build notes: ${companyKey}`);
  const company = site.companies[project.company];
  const { experience, role } = getProjectContext(project, site.resume.experience.items);

  return (
    <main id="main">
      <article className="case-study shell">
        <Link className="case-back" href={`${routes.home}#work`}>
          <span aria-hidden="true">←</span> {shared.backLabel}
        </Link>
        <header className="case-heading">
          <CompanyLogo
            company={project.company}
            className={`case-brand case-brand-${project.company}`}
          />
          <h1>
            <Heading copy={copy.heading} />
          </h1>
          <p className="case-byline">
            {shared.authorLabel}{' '}
            <Link rel="author" href={routes.resume}>
              {site.shared.identity.name}
            </Link>
          </p>
        </header>
        <figure className="case-preview">
          <Image
            src={assetUrl(project.preview.image)}
            alt={project.preview.alt}
            width={project.preview.width}
            height={project.preview.height}
            preload
          />
          <figcaption className="case-preview-footer">
            <span className="case-preview-label">{project.preview.caption}</span>
            <a
              className="case-public-link"
              href={safeUrl(company.url)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {shared.publicLinkLabel} <span aria-hidden="true">↗</span>
            </a>
          </figcaption>
        </figure>
        <div className="case-body">
          <aside className="case-role">
            <h2>{shared.roleLabel}</h2>
            <p>{role}</p>
            {experience?.arrangement && <p className="case-meta">{experience.arrangement}</p>}
            {experience && (
              <ExperienceTimeline
                stages={experience.timeline}
                label={site.resume.experience.timelineLabel}
                className="case-timeline"
              />
            )}
          </aside>
          <div className="case-prose">
            <section>
              <h2>{copy.contextHeading}</h2>
              <p>
                <Lines text={copy.context} />
              </p>
              <p>
                <Lines text={copy.responsibility} />
              </p>
            </section>
            <section>
              <h2>{shared.contributionsHeading}</h2>
              {project.details.map((part) => (
                <section className="case-contribution" key={part.heading}>
                  <h3>{part.heading}</h3>
                  <ul>
                    {part.items.map((item, index) => (
                      <li key={index}>
                        <Lines text={item} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </section>
            <p className="case-evidence">{copy.evidenceNote}</p>
            <Link className="button button-coral" href={`${routes.home}#contact`}>
              {shared.contactLabel} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </article>
    </main>
  );
}
