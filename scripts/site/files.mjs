import { globSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
export const read = (path) => readFile(new URL(path, root), 'utf8');
export const files = (pattern) => globSync(pattern, { cwd: root }).sort();

/** Clicks on Copy write here in place of the clipboard. */
export const keepCopies = () =>
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async (text) => void (window.copied = text) },
  });
