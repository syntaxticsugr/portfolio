import type { Route } from 'next';

// Infrastructure, not editorial content: each path is checked against App Router.
export const routes = {
  home: '/',
  resume: '/resume',
  print: '/resume-print',
  vediq: '/work/vediq',
  heytheo: '/work/heytheo',
} as const satisfies Record<string, Route>;

export type PageKey = keyof typeof routes;

export function routeFor(key: string) {
  return Object.hasOwn(routes, key) ? routes[key as PageKey] : undefined;
}
