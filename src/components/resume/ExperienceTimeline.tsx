import type { Experience } from '../../content/types';

export function ExperienceTimeline({
  stages,
  label,
  className = '',
}: {
  stages: Experience['timeline'];
  label: string;
  className?: string;
}) {
  return (
    <ol className={`experience-timeline ${className}`.trim()} aria-label={label} role="list">
      {stages.map((stage, index) => (
        <li
          className="experience-stage"
          data-current={stage.current || undefined}
          key={`${stage.label}-${index}`}
        >
          <strong className="experience-stage-label">{stage.label}</strong>
          <span className="experience-stage-dates">{stage.dates}</span>
        </li>
      ))}
    </ol>
  );
}
