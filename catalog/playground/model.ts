import type { ReactElement } from 'react';

export type Choice = {
  label: string;
  values: readonly string[];
  initial: string;
  /** Another choice, and those of its values that leave this one nothing to change. */
  idle?: readonly [label: string, ...values: string[]];
};
export type Lab = {
  choices: readonly Choice[];
  render: (values: readonly string[]) => ReactElement;
  nativeScript?: string;
  /** What the sample does when one of its buttons sends a form: values of a choice, one by one. */
  reply?: Reply;
};
export type Reply = { choice: string; to: (value: string) => readonly string[] };

export function choice(
  label: string,
  values: readonly string[],
  initial = values[0],
  idle?: Choice['idle'],
): Choice {
  return { label, values, initial, idle };
}
/** Whether a choice changes nothing beside what else is chosen. */
export function isIdle({ idle }: Choice, choices: readonly Choice[], options: readonly string[]) {
  if (!idle) return false;
  const [label, ...values] = idle;
  return values.includes(options[choices.findIndex((other) => other.label === label)]);
}
/** An option's attribute value. The component's own default stays out of the source. */
export function unless<Option extends string>(standard: string, value: string) {
  return value === standard ? undefined : (value.toLowerCase() as Option);
}
export function defineLab(
  choices: Lab['choices'],
  render: Lab['render'],
  { nativeScript, reply }: Pick<Lab, 'nativeScript' | 'reply'> = {},
): Lab {
  return { choices, render, nativeScript, reply };
}
