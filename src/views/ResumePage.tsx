import Link from 'next/link';
import { site } from '../content';
import { routes } from '../lib/routes';
import { Heading, PageIcon } from '../components/ui';
import { ProfileCard } from '../components/resume/ProfileCard';
import { ExperienceList } from '../components/resume/ExperienceList';
import { Education } from '../components/resume/Education';
import './resume.css';

export default function ResumePage() {
  const resume = site.resume;
  return (
    <main id="main">
      <section
        className="resume-section refined-resume"
        id="experience"
        aria-labelledby="experience-heading"
      >
        <div className="shell">
          <div className="section-heading resume-heading">
            <div>
              <span className="eyebrow">{resume.heading.eyebrow}</span>
              <h1 id="experience-heading">
                <Heading copy={resume.heading} />
              </h1>
            </div>
            <Link className="button button-dark" href={routes.print}>
              {resume.printButtonLabel} <PageIcon />
            </Link>
          </div>
          <div className="resume-columns">
            <ProfileCard />
            <ExperienceList />
          </div>
          <div className="refined-education" id="education">
            <h2 className="resume-label">{resume.education.title}</h2>
            <div className="education-grid">
              <Education />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
