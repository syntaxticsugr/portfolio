import { site } from '../../content';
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
