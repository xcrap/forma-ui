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
export function defineLab(
  choices: Lab['choices'],
  render: Lab['render'],
  nativeScript?: string,
): Lab {
  return { choices, render, nativeScript };
}
