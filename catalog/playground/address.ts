import { useSyncExternalStore } from 'react';
import { looks, type Look } from '@forma-ui/core/theme';
import type { Knob } from '../styling';
import { accept, brief, type KnobValues } from './knobs';
import type { Choice } from './model';

/** How the stage differs from the site around it. Nothing here gets into the copied source. */
export type Stage = {
  look?: Look;
  mode?: 'light' | 'dark';
  density?: 'compact' | 'comfortable';
  direction?: 'rtl';
  /** In px. The whole stage when it is not set. */
  width?: number;
};
export type Setup = { options: readonly string[]; knobs: KnobValues; stage: Stage };

export const narrowest = 280;
export const widest = 1600;

/*
  #/button?size=large&--fui-button-radius=16px&stage=dark,rtl,390&section=reference

  An option by the name on the page, a variable by its own name, and the stage. Whatever comes in is
  looked up among the choices that the page offers, so nothing from the address gets any further.
*/
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const reserved = new Set(['section', 'stage']);
const keyOf = ({ label }: Choice) =>
  reserved.has(slug(label)) ? slug(label) + '-option' : slug(label);
/** Symbols and words that differ only in them go by their place in the list. */
function nameOf({ values }: Choice, value: string) {
  const name = slug(value);
  const clear = name && values.filter((other) => slug(other) === name).length === 1;
  return clear ? name : String(values.indexOf(value));
}

export const parametersIn = (hash: string) => new URLSearchParams(hash.split('?')[1] ?? '');

function readStage(text: string) {
  const stage: Stage = {};
  for (const word of text.split(',')) {
    if (word === 'light' || word === 'dark') stage.mode = word;
    else if (word === 'compact' || word === 'comfortable') stage.density = word;
    else if (word === 'rtl') stage.direction = word;
    else if (Object.hasOwn(looks, word)) stage.look = word as Look;
    else if (/^\d{3,4}$/.test(word))
      stage.width = Math.min(widest, Math.max(narrowest, Number(word)));
  }
  return stage;
}

/** What an address asks for, or undefined when it names nothing that this page has. */
export function readSetup(
  hash: string,
  choices: readonly Choice[],
  knobs: readonly Knob[],
): Setup | undefined {
  const parameters = parametersIn(hash);
  let named = false;
  const options = choices.map((choice) => {
    const asked = parameters.get(keyOf(choice));
    const value = choice.values.find((item) => nameOf(choice, item) === asked);
    named ||= value !== undefined;
    return value ?? choice.initial;
  });
  const values: Record<string, string> = {};
  for (const knob of knobs) {
    const value = accept(knob, parameters.get(knob.name) ?? '');
    if (value !== undefined) values[knob.name] = value;
  }
  const stage = readStage(parameters.get('stage') ?? '');
  if (!named && !Object.keys(values).length && !Object.keys(stage).length) return undefined;
  return { options, knobs: values, stage };
}

/** The part of the address that says what is set. Empty when everything is as it comes. */
export function writeSetup(
  { options, knobs: values, stage }: Setup,
  choices: readonly Choice[],
  knobs: readonly Knob[],
) {
  const parts = choices.flatMap((choice, index) =>
    options[index] === choice.initial ? [] : [keyOf(choice) + '=' + nameOf(choice, options[index])],
  );
  for (const knob of knobs)
    if (values[knob.name] !== undefined)
      parts.push(knob.name + '=' + brief(knob, values[knob.name]));
  const words = [stage.look, stage.mode, stage.density, stage.direction, stage.width].filter(
    (word) => word !== undefined,
  );
  if (words.length) parts.push('stage=' + words.join(','));
  return parts.join('&');
}

/* The page around the playground builds its own links from this, so they keep what is set. */
let current = '';
const listeners = new Set<() => void>();
export function shareSetup(query: string) {
  if (query === current) return;
  current = query;
  for (const listener of listeners) listener();
}
export const useSharedSetup = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
