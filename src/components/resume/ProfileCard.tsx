import { site } from '../../content';
import { safeUrl } from '../../lib/urls';
import { Lines, Star } from '../ui';

export function ProfileCard() {
  const { identity } = site.shared;
  const profile = site.resume.profile;
  const handle = identity.handle.startsWith('@') ? identity.handle : `@${identity.handle}`;

  return (
    <div className="resume-personal-column">
      <aside className="profile-card">
        <div className="profile-heading">
          <div className="profile-name">
            <h2 className="profile-title">{identity.name}</h2>
            <span>{handle}</span>
          </div>
          <Star className="profile-spark" />
        </div>
        {profile.paragraphs.map((paragraph, index) => (
          <p key={index}>
            <Lines text={paragraph} />
          </p>
        ))}
        <div className="profile-quote">
          <Lines text={profile.quote.text} />
          <br />
          <strong className="text-emphasis">
            <Lines text={profile.quote.emphasis} />
          </strong>
        </div>
        <div className="profile-tools">
          <h3 className="toolkit-title">{profile.toolkit.title}</h3>
          <div className="resume-tags">
            {profile.toolkit.items.map((tool, index) => (
              <span key={`${tool}-${index}`}>{tool}</span>
            ))}
            <a
              className="toolkit-more"
              href={safeUrl(profile.toolkit.more.url)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={profile.toolkit.more.ariaLabel}
            >
              {profile.toolkit.more.label}
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </aside>
      <div className="profile-note">
        <Star className="profile-note-spark" />
        <p>
          <Lines text={profile.note.text} />
          <br />
          <strong>
            <Lines text={profile.note.emphasis} />
          </strong>
        </p>
      </div>
    </div>
  );
}
