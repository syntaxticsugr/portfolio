import { Fragment } from 'react';
import Link from 'next/link';
import { activeSocials, site } from '../content';
import { routes } from '../lib/routes';
import { safeUrl } from '../lib/urls';
import { formatText } from '../lib/format';
import { Lines } from '../components/ui';
import { Education } from '../components/resume/Education';
import { PrintButton } from '../components/resume/PrintButton';
import { experienceMetadata } from '../components/resume/resume-utils';
import './print-resume.css';

function LinkedText({ label, href }: { label: string; href: string }) {
  const destination = safeUrl(href);
  return destination ? <a href={destination}>{label}</a> : <>{label}</>;
}

export default function PrintResumePage() {
  const { identity } = site.shared;
  const { resume, print } = site;
  const handle = identity.handle.startsWith('@') ? identity.handle : `@${identity.handle}`;
  const templateValues = {
    name: identity.name,
    handle,
    email: identity.email,
    location: identity.location,
    website: identity.website.label,
  };

  return (
    <>
      <nav className="toolbar" aria-label={print.actionsLabel}>
        <Link href={routes.resume}>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="m15 6-6 6 6 6"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {print.backLabel}
        </Link>
        <PrintButton label={print.printLabel} />
      </nav>
      <main className="paper" id="main">
        <header className="identity">
          <div>
            <h1>{identity.name}</h1>
            <p className="role">{print.role}</p>
          </div>
          <div className="identity-contact">
            <p>{identity.location}</p>
            <LinkedText label={identity.website.label} href={identity.website.url} />
            <LinkedText label={identity.email} href={`mailto:${identity.email}`} />
          </div>
        </header>
        <p className="summary">
          <Lines text={print.summary} />
        </p>
        <section aria-labelledby="experience-title">
          <h2 id="experience-title">{resume.experience.title}</h2>
          {resume.experience.items.map((item) => {
            const company = site.companies[item.company];
            return (
              <article className="job" key={item.id}>
                <div className="job-heading">
                  <h3>
                    {item.title} ·{' '}
                    <LinkedText label={company?.name ?? item.company} href={company?.url ?? ''} />
                  </h3>
                  <span className="date">{item.dates}</span>
                </div>
                <p className="job-meta">{experienceMetadata(item, true)}</p>
                <p className="job-intro">
                  <Lines text={item.printSummary} />
                </p>
                <ul>
                  {item.printHighlights.map((highlight, index) => (
                    <li key={index}>
                      <Lines text={highlight} />
                    </li>
                  ))}
                </ul>
                {item.printNote && (
                  <p className="timeline">
                    <Lines text={item.printNote} />
                  </p>
                )}
              </article>
            );
          })}
        </section>
        <div className="resume-details">
          <div className="details-heading">
            <p>{identity.name}</p>
            <span>{print.detailsHeading}</span>
          </div>
          <section aria-labelledby="education-title">
            <h2 id="education-title">{resume.education.title}</h2>
            <div className="education-list">
              <Education forPrint />
            </div>
          </section>
          <section className="secondary-section" aria-labelledby="skills-title">
            <h2 id="skills-title">{print.skills.title}</h2>
            <dl className="skills">
              {print.skills.items.map((group) => (
                <Fragment key={group.label}>
                  <dt>{group.label}</dt>
                  <dd>{group.items.join(', ')}</dd>
                </Fragment>
              ))}
            </dl>
          </section>
          <section className="secondary-section project" aria-labelledby="independent-title">
            <h2 id="independent-title">{print.independentWork.title}</h2>
            {print.independentWork.items.map((project) => (
              <article key={project.title}>
                <h3>
                  <LinkedText label={project.title} href={project.url} />
                </h3>
                <p>
                  <Lines text={project.description} />
                </p>
                <p className="job-meta">{project.meta}</p>
              </article>
            ))}
          </section>
          <section className="secondary-section" aria-labelledby="contact-title">
            <h2 id="contact-title">{print.contactTitle}</h2>
            <p>{formatText(print.contactTemplate, templateValues)}</p>
            <div className="contact-links">
              {activeSocials.map((social) => (
                <LinkedText key={social.label} label={social.label} href={social.url} />
              ))}
            </div>
            <p className="contact-note">{handle}</p>
          </section>
          <p className="print-footer">{formatText(print.footerTemplate, templateValues)}</p>
        </div>
      </main>
    </>
  );
}
