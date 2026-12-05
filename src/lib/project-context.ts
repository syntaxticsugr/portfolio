import type { Experience, Project } from '../content/types';

/** Employment facts come from the résumé; independent projects may supply a role. */
export function getProjectContext(
  project: Pick<Project, 'company' | 'role'>,
  experiences: readonly Experience[],
) {
  const experience = experiences.find((item) => item.company === project.company);
  return { experience, role: experience?.title || project.role || '' };
}
