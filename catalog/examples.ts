import { use, type ComponentType } from 'react';
import { prepare } from '@forma-ui/core';
import { arriving } from './arriving';
import files from 'virtual:examples';
import type { Language } from './components/language';

/** What the page of a component shows, by the name of the example. The first one has none. */
export type Examples = {
  html: Record<string, string>;
  /** The original source. Both HTML and Tailwind use the same component markup. */
  source: Record<string, string>;
  /** Only in React. An HTML example draws itself from its source. */
  components?: Record<string, ComponentType>;
};

const here = new Set<string>();
const requests = new Map<string, Promise<Examples>>();

export const hasExamples = (id: string) => Boolean(files[id]);
export const variantsFor = (id: string) => files[id]?.names.filter(Boolean) ?? [];
export const examplesHere = (id: string, language: Language) => here.has(id + language);

async function load(id: string, language: Language): Promise<Examples> {
  const parts = files[id];
  if (!parts) throw new Error('There are no examples of ' + id);
  if (language !== 'react') {
    const html = await parts.html();
    // With the code of its components here, an example is complete in the first frame that shows it.
    const template = document.createElement('template');
    template.innerHTML = Object.values(html).join('');
    await prepare(template.content);
    return { html, source: html };
  }
  // A React example comes with its HTML too, which finds the rules that either one needs.
  const [html, source, components] = await Promise.all([parts.html(), parts.tsx(), parts.react()]);
  return { html, source, components };
}

export function fetchExamples(id: string, language: Language) {
  const key = id + language;
  let request = requests.get(key);
  if (!request) {
    request = arriving(
      load(id, language).then((examples) => {
        here.add(key);
        return examples;
      }),
    );
    // What did not arrive is asked for again, but not by the page that is just giving up on it.
    request.catch(() => setTimeout(() => requests.delete(key), 1000));
    requests.set(key, request);
  }
  return request;
}

/** All examples of a component. The page waits for them once and is then drawn whole. */
export const useExamples = (id: string, language: Language) => use(fetchExamples(id, language));
