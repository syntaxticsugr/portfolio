import { Fragment } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { site } from '../../content';
import { routeFor } from '../../lib/routes';
import { assetUrl, safeUrl } from '../../lib/urls';
import { getProjectContext } from '../../lib/project-context';
import { Heading, Lines } from '../ui';
import { CompanyLogo } from '../ui/CompanyLogo';
import { Symbol } from '../ui/Symbol';
import './WorkSection.css';

type Project = (typeof site.home.work.projects)[number];

function ProjectCard({ project }: { project: Project }) {
  const company = site.companies[project.company];
  const { experience, role } = getProjectContext(project, site.resume.experience.items);
  const scope = [role, experience?.dates, experience?.employmentType].filter(Boolean).join(' · ');
  const appearance = project.appearance || '';
  const category = project.category.split(' × ');
  const image = assetUrl(project.preview.image);
  const buildNote = project.caseStudy ? routeFor(project.caseStudy) : undefined;
  const headingId = `project-${project.id}-heading`;

  return (
    <article className={`work-project work-${appearance}`} aria-labelledby={headingId}>
      <div className="work-visual">
        <div className="work-label">
          <span className="work-category">
            {category.length === 2 ? (
              <>
                {category[0]} <span>× {category[1]}</span>
              </>
            ) : (
              project.category
            )}
          </span>
          <Symbol name={project.symbol} className="work-glyph" size={24} />
        </div>
        <a
          className="work-preview"
          href={safeUrl(company.url)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={project.preview.linkLabel}
        >
          <Image
            src={image}
            width={project.preview.width}
            height={project.preview.height}
            alt={project.preview.alt}
            loading="lazy"
          />
        </a>
        <span className="work-caption">{project.preview.caption}</span>
        <span className="work-sticker">
          <Lines text={project.sticker} />
        </span>
      </div>
      <div className="work-copy">
        <div className="work-title-row">
          <h3 id={headingId}>
            <CompanyLogo
              company={project.company}
              className={`work-brand-logo work-brand-${appearance}`}
            />
          </h3>
          <span className="work-role">{role}</span>
        </div>
        <details className="work-details">
          <summary>
            <span className="work-summary-copy">
              <Lines text={project.summary} />
            </span>
            <span className="work-expand-icon" aria-hidden="true">
              +
            </span>
          </summary>
          <div className="work-details-body">
            {project.details.map((part) => (
              <Fragment key={part.heading}>
                <h4>{part.heading}</h4>
                <ul>
                  {part.items.map((item) => (
                    <li key={item}>
                      <Lines text={item} />
                    </li>
                  ))}
                </ul>
              </Fragment>
            ))}
            <p className="work-scope-note">
              <Lines text={[scope, project.scopeNote].filter(Boolean).join('. ')} />
            </p>
            {buildNote && (
              <Link className="work-notes-link" href={buildNote}>
                {project.caseStudyLabel} <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
        </details>
      </div>
    </article>
  );
}

export function WorkSection() {
  const work = site.home.work;
  return (
    <section className="work-section shell" id="work" aria-labelledby="work-heading">
      <div className="section-heading">
        <div>
          <h2 id="work-heading">
            <Heading copy={work.heading} />
          </h2>
        </div>
        <p>
          <Lines text={work.intro} />
        </p>
      </div>
      <div className="work-grid-refined">
        {work.projects.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>
    </section>
  );
}
