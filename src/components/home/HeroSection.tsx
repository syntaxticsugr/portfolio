import { Fragment } from 'react';
import { site } from '../../content';
import { safeUrl } from '../../lib/urls';
import { Heading, Lines, Star } from '../ui';
import { CompanyLogo } from '../ui/CompanyLogo';
import { ProductLayers } from './ProductLayers';

export function HeroSection() {
  const hero = site.home.hero;
  const identity = site.shared.identity;

  return (
    <section className="hero shell" id="top" aria-labelledby="hero-heading">
      <div className="hero-eyebrow">
        <span className="eyebrow">
          <Star className="hero-spark" />
          {identity.name.toUpperCase()} / {hero.role}
        </span>
        <span className="hero-place">
          {identity.location} <span aria-hidden="true">·</span> {hero.remoteLabel}{' '}
          <span aria-hidden="true">·</span> {identity.timezone}
        </span>
      </div>
      <div className="hero-grid">
        <div className="hero-copy">
          <h1 id="hero-heading">
            <Heading copy={hero.heading} />
          </h1>
          <p className="hero-description">
            <Lines text={hero.description} />
          </p>
          <div className="hero-credibility">
            <p>{hero.brandsLabel}</p>
            <div className="current-brands">
              {hero.companies.map((company, index) => (
                <Fragment key={company}>
                  {index > 0 && <span className="brand-divider" aria-hidden="true" />}
                  <a
                    href={safeUrl(site.companies[company].url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={company === 'vediq' ? 'vediq-word' : 'theo-word'}
                  >
                    <CompanyLogo company={company} />
                  </a>
                </Fragment>
              ))}
            </div>
          </div>
          <div className="hero-actions">
            <a className="button button-coral" href={`#${hero.primaryAction.section}`}>
              {hero.primaryAction.label}{' '}
              <span className="button-direction" aria-hidden="true">
                ↓
              </span>
            </a>
            <a className="plain-link" href={`#${hero.secondaryAction.section}`}>
              {hero.secondaryAction.label}
            </a>
          </div>
        </div>
        <div className="hero-art">
          <ProductLayers content={hero.illustration} />
        </div>
      </div>
    </section>
  );
}
