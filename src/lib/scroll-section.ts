interface SectionPosition {
  id: string;
  top: number;
}

/** Active navigation follows the page geometry, regardless of menu item order. */
export function sectionAtPosition(
  sections: readonly SectionPosition[],
  readingLine: number,
  atBottom: boolean,
): string | null {
  const ordered = [...sections].sort((first, second) => first.top - second.top);
  const eligible = atBottom ? ordered : ordered.filter((section) => section.top <= readingLine);
  return eligible.at(-1)?.id ?? null;
}
