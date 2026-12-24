import { useSyncExternalStore } from 'react';
import {
  defaultTheme,
  encodeTheme,
  normalizeTheme,
  readTheme,
  saveTheme,
  watchTheme,
  type Look,
  type ThemeSettings,
} from '@forma-ui/core/theme';

/*
  One history for the quick panel, the workshop, the token guide and the overview, so a step taken in
  one can be taken back in another. It lasts as long as the page is open.
*/
type State = { theme: ThemeSettings; undo: string; redo: string };
type Step = { theme: ThemeSettings; what: string };

const past: Step[] = [];
const future: Step[] = [];
const listeners = new Set<() => void>();
let state: State | undefined;
let last = { what: '', at: 0 };

export const sameTheme = (left: Partial<ThemeSettings>, right: Partial<ThemeSettings>) =>
  encodeTheme(left) === encodeTheme(right);

function set(theme: ThemeSettings) {
  state = { theme, undo: past.at(-1)?.what ?? '', redo: future.at(-1)?.what ?? '' };
  for (const listener of listeners) listener();
}
const now = () => (state ??= { theme: readTheme(), undo: '', redo: '' });

function show(theme: ThemeSettings) {
  saveTheme(theme);
  set(theme);
}

/** Puts a whole theme in place of the one that is set. */
export function setTheme(input: Partial<ThemeSettings>, what: string) {
  const before = now().theme;
  const next = normalizeTheme(input);
  if (sameTheme(before, next)) return;
  const at = performance.now();
  // A slider that is dragged, or a color that is mixed, stays one step.
  if (what !== last.what || at - last.at > 1200) past.push({ theme: before, what });
  if (past.length > 100) past.shift();
  last = { what, at };
  future.length = 0;
  show(next);
}

export const changeTheme = (patch: Partial<ThemeSettings>, what: string) =>
  setTheme({ ...now().theme, ...patch }, what);

/**
 * Another look brings measures of its own. A color that was chosen by hand comes along, and so does
 * the density, because those are about the reader's own brand and screen.
 */
export function wearLook(look: Look, theme = now().theme): Partial<ThemeSettings> {
  const own = theme.accent === normalizeTheme({ look: theme.look }).accent;
  return { look, density: theme.density, ...(own ? {} : { accent: theme.accent }) };
}

function move(from: Step[], to: Step[]) {
  const step = from.pop();
  if (!step) return;
  to.push({ theme: now().theme, what: step.what });
  last = { what: '', at: 0 };
  show(step.theme);
}
export const undoTheme = () => move(past, future);
export const redoTheme = () => move(future, past);

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab, or a script on this page, can set the theme as well.
  const stop = watchTheme((theme) => {
    if (!sameTheme(theme, now().theme)) set(theme);
  });
  return () => {
    listeners.delete(listener);
    stop();
  };
}

/** The theme of the site, and the names of the steps that can be taken back or repeated. */
export const useThemeState = () => useSyncExternalStore(subscribe, now);
export const isFactory = (theme: ThemeSettings) => sameTheme(theme, defaultTheme);
