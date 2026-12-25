import { use } from 'react';
import files from 'virtual:examples';
import { arriving } from './arriving';
import { getLab } from './playground';
import type { Lab } from './playground/model';
import type { Knob } from './styling';
import type { Part } from './styling/parts';
import type { Row } from './components/keyboard';
import type { ReferenceRow } from './components/reference-groups';

/** What is known of one component. The build takes it from the lists that have all of them. */
export type Facts = {
  /** Only of the components that have no rows of their own in the registry. */
  reference?: readonly ReferenceRow[];
  knobs: readonly Knob[];
  parts: readonly (Part & { selector: string })[];
  /** The types of its props, and the names that its `parts` takes. */
  types: Readonly<Record<string, string>>;
  partProps: readonly string[];
  keyboard?: readonly Row[];
};
/** What the page of a component has beside its examples. */
export type About = Facts & { lab: Lab };

const here = new Set<string>();
const requests = new Map<string, Promise<About>>();

export const aboutHere = (id: string) => here.has(id);

async function load(id: string): Promise<About> {
  const [facts, lab] = await Promise.all([files[id]!.facts(), getLab(id)]);
  here.add(id);
  return { ...facts, lab };
}

export function fetchAbout(id: string) {
  let request = requests.get(id);
  if (!request) {
    request = arriving(load(id));
    // As with the examples: asked for again, but not by the page that is just giving up on it.
    request.catch(() => setTimeout(() => requests.delete(id), 1000));
    requests.set(id, request);
  }
  return request;
}

export const useAbout = (id: string) => use(fetchAbout(id));
