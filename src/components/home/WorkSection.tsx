import Image from 'next/image';
import Link from 'next/link';
import { site } from '../../content';
import { routeFor } from '../../lib/routes';
import { assetUrl } from '../../lib/urls';
import { getProjectContext } from '../../lib/project-context';
import { Heading, Lines } from '../ui';
import { CompanyLogo } from '../ui/CompanyLogo';
import { Symbol } from '../ui/Symbol';
import './WorkSection.css';

type Project = (typeof site.home.work.projects)[number];

function ProjectCard({ project }: { project: Project }) {
  const company = site.companies[project.company];
  const { role } = getProjectContext(project, site.resume.experience.items);
  const appearance = project.appearance || '';
  const category = project.category.split(' × ');
  const image = assetUrl(project.preview.image);
  const overviewHref = project.caseStudy ? routeFor(project.caseStudy) : undefined;
  const headingId = `project-${project.id}-heading`;

  const visual = (
    <>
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
      <div className="work-preview">
        <Image
          src={image}
          width={project.preview.width}
          height={project.preview.height}
          alt={project.preview.alt}
          loading="lazy"
        />
      </div>
      <span className="work-caption">{project.preview.caption}</span>
      <span className="work-sticker">
        <Lines text={project.sticker} />
      </span>
    </>
  );

  return (
    <article className={`work-project work-${appearance}`} aria-labelledby={headingId}>
      {overviewHref ? (
        <Link className="work-visual" href={overviewHref} aria-label={project.preview.linkLabel}>
          {visual}
        </Link>
      ) : (
        <div className="work-visual">{visual}</div>
      )}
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
        <div className="work-description">
          <p className="work-summary-copy">
            <Lines text={project.summary} />
          </p>
          {overviewHref && (
            <Link
              className="work-overview-link"
              href={overviewHref}
              aria-label={`${project.caseStudyLabel} — ${company.name}`}
            >
              <span className="work-overview-icon" aria-hidden="true">
                +
              </span>
            </Link>
          )}
        </div>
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
