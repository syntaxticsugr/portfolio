import { site } from '../../content';

export type ExperienceItem = (typeof site.resume.experience.items)[number];

export function experienceMetadata(item: ExperienceItem, forPrint = false) {
  return [
    forPrint ? '' : item.title,
    item.employmentType,
    forPrint ? item.location : '',
    item.arrangement,
  ]
    .filter(Boolean)
    .join(' · ');
}
