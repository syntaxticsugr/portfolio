import { site } from '../../content';
import { Lines } from '../ui';

export function Education({ forPrint = false }: { forPrint?: boolean }) {
  return site.resume.education.items.map((item) => {
    const specialisation = (
      <p className="education-specialisation" aria-hidden={item.specialisation ? undefined : true}>
        {item.specialisation ? <Lines text={item.specialisation} /> : '\u00a0'}
      </p>
    );

    if (forPrint) {
      return (
        <div className="education-row" key={`${item.institution}-${item.dates}`}>
          <span className="date">{item.dates}</span>
          <h3>{item.course}</h3>
          {specialisation}
          <p className="education-institution">{item.institution}</p>
          <p className="education-detail">{item.result}</p>
        </div>
      );
    }

    return (
      <article key={`${item.institution}-${item.dates}`}>
        <span className="education-date">{item.dates}</span>
        <h3 className="education-course">{item.course}</h3>
        {specialisation}
        <p className="education-institution">{item.institution}</p>
        <span className="education-result">{item.result}</span>
      </article>
    );
  });
}
