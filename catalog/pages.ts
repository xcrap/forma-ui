import type { ComponentType } from 'react';
import { arriving } from './arriving';
import { examplesHere, fetchExamples, hasExamples } from './examples';
import { currentLanguage } from './components/language';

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
};
export type PageName = keyof typeof files;

const here = new Set<PageName>();
const requests: Partial<Record<PageName, Promise<Page>>> = {};

export const guideIds = [
  'installation',
  'theming',
  'control',
  'stack',
  'validation',
  'server-html',
  'accessibility',
] as const;

export function currentRoute() {
  // The components were a part of the overview once. Links to them there lead to their page.
  if (location.hash === '#/overview?section=components')
    history.replaceState(history.state, '', '#/components');
  return routeIn(location.hash);
}
export function routeIn(hash: string) {
  const route = hash.split('?')[0].replace(/^#\/?/, '') || 'overview';
  if (route === 'modal') return 'dialog';
  if (route === 'phone') return 'phone-input';
  return route;
}

/** The file that draws a page, unless the first script has it already. */
export function pageFor(route: string): PageName | undefined {
  if (hasExamples(route)) return 'detail';
  if (guideIds.some((id) => id === route)) return 'guides';
  return Object.hasOwn(files, route) && route !== 'detail' && route !== 'guides'
    ? (route as PageName)
    : undefined;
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

/** Fetches all that a page needs to be drawn in one piece. */
export async function fetchPage(route: string) {
  const name = pageFor(route);
  await Promise.all([
    name && fetchFile(name),
    name === 'detail' && fetchExamples(route, currentLanguage()),
  ]);
}
export function isHere(route: string) {
  const name = pageFor(route);
  return !name || (here.has(name) && (name !== 'detail' || examplesHere(route, currentLanguage())));
}
const idle = () =>
  new Promise<void>((resolve) => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => resolve());
    else setTimeout(resolve, 400);
  });
/**
 * Once the first page is up, the others are fetched, so every link after it opens at once. One after
 * the other and only while nothing else happens, so a press never waits for it.
 */
export async function fetchOthers(stopped: () => boolean) {
  for (const name of Object.keys(files) as PageName[]) {
    await idle();
    if (stopped()) return;
    await fetchFile(name).catch(() => {});
  }
}
