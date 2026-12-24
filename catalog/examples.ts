import { lazy, type ComponentType } from 'react';

const sources = import.meta.glob<string>(['./snippets/*.{html,tsx}', './variants/*/*.{html,tsx}'], {
  query: '?raw',
  import: 'default',
});
const loaders = import.meta.glob<{ default: ComponentType }>([
  './snippets/*.tsx',
  './variants/*/*.tsx',
]);
const examples = new Map(Object.entries(loaders).map(([path, load]) => [path, lazy(load)]));
const requests = new Map<string, Promise<string>>();

export function variantsFor(id: string) {
  const directory = './variants/' + id + '/';
  return Object.keys(sources)
    .filter((path) => path.startsWith(directory) && path.endsWith('.html'))
    .map((path) => path.slice(directory.length, -5));
}

export function examplePath(id: string, variant: string) {
  return variant ? './variants/' + id + '/' + variant : './snippets/' + id;
}

export function sourceFor(path: string) {
  let request = requests.get(path);
  if (!request) {
    request = sources[path]();
    // What did not arrive is asked for again next time.
    request.catch(() => requests.delete(path));
    requests.set(path, request);
  }
  return request;
}

export function reactExampleFor(path: string) {
  return examples.get(path + '.tsx')!;
}
