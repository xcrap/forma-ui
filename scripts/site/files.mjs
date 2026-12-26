import { join } from 'node:path';
import { globSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const site = process.env.FUI_CHECK_SITE;
export const read = (path) =>
  readFile(
    site && /^dist[\\/]/.test(path) ? join(site, path.slice(5)) : new URL(path, root),
    'utf8',
  );
export const files = (pattern) => {
  if (site && pattern.startsWith('dist/'))
    return globSync(pattern.slice(5), { cwd: site })
      .map((file) => join('dist', file))
      .sort();
  return globSync(pattern, { cwd: root }).sort();
};

/** Clicks on Copy write here in place of the clipboard. */
export const keepCopies = () =>
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async (text) => void (window.copied = text) },
  });
