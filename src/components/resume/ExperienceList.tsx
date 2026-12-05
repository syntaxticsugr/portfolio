import { site } from '../../content';
import { Lines } from '../ui';
import { experienceMetadata } from './resume-utils';

export function ExperienceList() {
  const experience = site.resume.experience;
  return (
    <div className="history-column">
      <h2 className="resume-label">{experience.title}</h2>
      {experience.items.map((item, index) => (
        <details
          className="experience-item"
          data-experience-id={item.id}
          open={index === 0 || undefined}
          key={item.id}
        >
          <summary>
            <div>
              <h3 className="experience-title">
                {site.companies[item.company]?.name ?? item.company}
              </h3>
              <span>{experienceMetadata(item)}</span>
            </div>
            <span className="experience-date">{item.dates}</span>
            <span className="expand-icon" aria-hidden="true">
              +
            </span>
          </summary>
          <div className="experience-body">
            <ol className="experience-timeline" aria-label={experience.timelineLabel} role="list">
              {item.timeline.map((stage, stageIndex) => (
                <li
                  className="experience-stage"
                  data-current={stage.current || undefined}
                  key={`${stage.label}-${stageIndex}`}
                >
                  <strong className="experience-stage-label">{stage.label}</strong>
                  <span className="experience-stage-dates">{stage.dates}</span>
                </li>
              ))}
            </ol>
            <p>
              <Lines text={item.summary} />
            </p>
            <ul>
              {item.highlights.map((highlight, highlightIndex) => (
                <li key={highlightIndex}>
                  <Lines text={highlight} />
                </li>
              ))}
            </ul>
            {item.note && (
              <p className="employment-note">
                <Lines text={item.note} />
              </p>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
