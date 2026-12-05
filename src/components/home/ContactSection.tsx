import { activeSocials, site } from '../../content';
import { safeUrl } from '../../lib/urls';
import { Heading, Lines, Star } from '../ui';
import { CopyEmail } from './CopyEmail';

export function ContactSection() {
  const contact = site.home.contact;
  return (
    <section className="refined-contact shell" id="contact" aria-labelledby="contact-heading">
      <div className="refined-contact-top">
        <span className="eyebrow accent">{contact.eyebrow}</span>
        <Star className="refined-contact-spark" />
      </div>
      <h2 id="contact-heading">
        <Heading copy={contact.heading} />
      </h2>
      <div className="refined-contact-bottom">
        <p>
          <Lines text={contact.intro} />
        </p>
        <CopyEmail email={site.shared.identity.email} copy={site.shared.copyEmail} />
      </div>
      <div className="refined-socials">
        {activeSocials.map((social) => (
          <a
            key={social.label}
            href={safeUrl(social.url)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <strong>{social.label}</strong>
            <span>{social.handle}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
