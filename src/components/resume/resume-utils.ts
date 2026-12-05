import { site } from '../../content';

export type ExperienceItem = (typeof site.resume.experience.items)[number];

export function experienceMetadata(item: ExperienceItem) {
  return [item.title, item.arrangement].filter(Boolean).join(' · ');
}
