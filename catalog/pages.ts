import type { ComponentType } from 'react';
import { guideIds, routeIn } from './addresses';
import { aboutHere, fetchAbout } from './about';
import { arriving } from './arriving';
import { examplesHere, fetchExamples, hasExamples } from './examples';
import { currentLanguage } from './components/language';

export { routeIn };

type Page = ComponentType<Record<string, unknown>>;
const page = (component: unknown) => component as Page;

/* The start page and the showcase are part of the first script. These come when they are asked for. */
const files = {
  components: async () => page((await import('./components/Gallery')).Gallery),
  detail: async () => page((await import('./components/Detail')).Detail),
  guides: async () => page((await import('./components/Guides')).default),
  themes: async () => {
    const module = await import('./components/Themes');
    await module.looksArrived();
    return page(module.Themes);
  },
  tokens: async () => page((await import('./components/Tokens')).Tokens),
  patterns: async () => page((await import('./components/Patterns')).Patterns),
  changelog: async () => page((await import('./components/Changelog')).Changelog),
};
export type PageName = keyof typeof files;

const here = new Set<PageName>();
const requests: Partial<Record<PageName, Promise<Page>>> = {};

/** The file that draws a page, unless the first script has it already. */
export function pageFor(route: string): PageName | undefined {
  if (hasExamples(route)) return 'detail';
  if (guideIds.some((id) => id === route)) return 'guides';
  return Object.hasOwn(files, route) && route !== 'detail' ? (route as PageName) : undefined;
}

export function fetchFile(name: PageName) {
  requests[name] ??= arriving(
    files[name]().then((component) => {
      here.add(name);
      return component;
    }),
  );
  // One that did not arrive is asked for again, but not by the page that is just giving up on it.
  requests[name].catch(() => setTimeout(() => delete requests[name], 1000));
  return requests[name];
}

/** The start page and the showcase need no file of their own. */
export const isPage = (route: string) =>
  route === 'overview' || route === 'showcase' || pageFor(route) !== undefined;

/** Fetches all that a page needs to be drawn in one piece. */
export async function fetchPage(route: string) {
  const name = pageFor(route);
  await Promise.all([
    name && fetchFile(name),
    name === 'detail' && fetchAbout(route),
    name === 'detail' && fetchExamples(route, currentLanguage()),
  ]);
}
export function isHere(route: string) {
  const name = pageFor(route);
  if (name && !here.has(name)) return false;
  return name !== 'detail' || (aboutHere(route) && examplesHere(route, currentLanguage()));
}
