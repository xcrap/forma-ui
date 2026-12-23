import type { ReactElement } from 'react';

export type Choice = { label: string; values: readonly string[]; initial: string };
export type Lab = {
  choices: readonly Choice[];
  render: (values: readonly string[]) => ReactElement;
  nativeScript?: string;
};

export function choice(label: string, values: readonly string[], initial = values[0]): Choice {
  return { label, values, initial };
}
/** An option's attribute value. The component's own default stays out of the source. */
export function unless<Option extends string>(standard: string, value: string) {
  return value === standard ? undefined : (value.toLowerCase() as Option);
}
export function defineLab(
  choices: Lab['choices'],
  render: Lab['render'],
  nativeScript?: string,
): Lab {
  return { choices, render, nativeScript };
}
