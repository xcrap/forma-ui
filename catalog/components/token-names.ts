import stylesheet from '../../packages/core/styles/tokens.css?raw';

/* Names come from the stylesheet itself, so the page of the variables cannot fall behind it. */
// These have a value and no component reads them, so setting one would change nothing.
const unread = ['accent-hover', 'danger-solid-hover', 'on-danger', 'shadow-inset', 'weight-bold'];
export const names = [
  ...new Set(
    Array.from(stylesheet.matchAll(/^\s*--fui-(?!look-)([\w-]+):/gm), ([, name]) => name).concat(
      // The general variables that the stylesheet reads and leaves to you.
      ['field-focus', 'on-raised', 'select-indicator'],
    ),
  ),
]
  .filter((name) => !unread.includes(name))
  .sort();
/*
  Every component works these out again, so that they follow what is set on any part of the page. A
  value on :root never arrives there: it is the variable behind them that has to be set.
*/
const derived = new Map(
  Array.from(
    (/\[data-fui\]\)[^{]*\{([^}]*--fui-space-half:[^}]*)\}/.exec(stylesheet)?.[1] ?? '').matchAll(
      /^\s*--([\w-]+):([^;]*);/gm,
    ),
    ([, name, value]) => [name, value] as const,
  ),
);
/** The variable that another one is worked out from. */
export function behind(name: string): string | undefined {
  for (const [, next] of (derived.get(name) ?? '').matchAll(/var\(--((?!fui-look-)[\w-]+)/g)) {
    const found = derived.has(next) ? behind(next) : next.startsWith('fui-') && next.slice(4);
    if (found) return found;
  }
}

/** What the stylesheet gives a variable, without the look that could take its place. */
export function written(name: string) {
  const [, value = ''] = new RegExp(`^\\s*--fui-${name}:([^;]*);`, 'm').exec(stylesheet) ?? [];
  const [light, dark] = value.split(/var\(--_dark, (?=.*\)$)/s);
  return [light.replace(/var\(--_light, /, ''), dark ?? ''].map((side, index) => {
    let text = side.replace(/\s+/g, ' ').trim();
    // The last bracket belonged to --_light or --_dark.
    if (dark !== undefined) text = text.slice(0, -1);
    const [, own] = /^var\(--fui-look-[\w-]+, (.*)\)$/.exec(text) ?? [];
    const shown = index && dark === undefined ? '' : (own ?? text);
    // Steps on the way that are no names for a page to use.
    return /--_|--fui-look-/.test(shown) ? '' : shown;
  });
}
