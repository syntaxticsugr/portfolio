import { site } from '../../content';
import { Heading, Lines, Star } from '../ui';
import { ProcessBoard } from './ProcessBoard';

export function ApproachSection() {
  const approach = site.home.approach;
  return (
    <section
      className="approach-section refined-approach"
      id="approach"
      aria-labelledby="approach-heading"
    >
      <div className="shell">
        <div className="approach-heading-row">
          <div className="approach-intro">
            <h2 id="approach-heading">
              <Heading copy={approach.heading} />
            </h2>
          </div>
          <p>
            <Lines text={approach.intro} />
          </p>
        </div>
        <div className="approach-grid">
          <ProcessBoard content={approach.processBoard} />
          <div className="approach-steps">
            {approach.steps.map((step) => (
              <article key={step.title}>
                {step.symbol === '✳' ? (
                  <Star className="process-symbol" />
                ) : (
                  <span className="process-symbol" aria-hidden="true">
                    {step.symbol}
                  </span>
                )}
                <div>
                  <h3>{step.title}</h3>
                  <p>
                    <Lines text={step.description} />
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
