/*
  Safari's engine keeps the failure of a file that another file imports, and never asks for it again.
  Whatever imports it fails as well from then on. But it does ask again for a file that a script
  imports by itself. So this gets what is missing one by one, from the inside out, and then the outer
  file under another name, because its own name stays broken until the page is loaded again.

  It has no imports of its own, or it could end the same way.
*/
let times = 0;

/** Loads what `load` was to load. When it cannot find the file, the `error` stays what it was. */
export async function mend<T>(load: () => Promise<T>, error: unknown): Promise<T> {
  // What the script calls the file, also after a build. The page knows the whole address, because
  // the outer file did arrive.
  const name = /import\(\s*(["'`])(.+?)\1/.exec(String(load))?.[2].replace(/^[./]+|[?#].*/g, '');
  const loaded = performance
    .getEntriesByType('resource')
    .map((entry) => entry.name.replace(/#.*/, ''))
    .findLast((url) => name && url.replace(/\?.*/, '').endsWith('/' + name));
  if (!loaded) throw error;
  const seen = new Set<string>();
  async function complete(url: string): Promise<void> {
    if (seen.has(url)) return;
    seen.add(url);
    const text = await (await fetch(url)).text();
    for (const [, , path] of text.matchAll(/\b(?:from|import)\s*(["'])(\.{0,2}\/.+?)\1/g)) {
      const inner = new URL(path, url).href;
      await get(inner).catch(() => complete(inner));
    }
  }
  await complete(loaded);
  return get(loaded + '#again-' + ++times);
}
// An address that only the page knows. No build can look for it.
const get = (url: string) =>
  import(/* @vite-ignore */ /* webpackIgnore: true */ /* turbopackIgnore: true */ url);
