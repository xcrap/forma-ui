'use client';
import { fieldBehaviors } from '@forma-ui/core/behaviors';
import { useImperativeHandle, type ComponentPropsWithRef, type Ref } from 'react';
import { styleOptions } from './essentials/options.js';
import { useBehavior } from './use-behavior.js';

/** What to say when a rule of the control is broken. The browser has a sentence for the others. */
export interface FieldMessages {
  required?: string;
  /** Not an address, for `type="email"` and `type="url"`. */
  type?: string;
  pattern?: string;
  /** Shorter than `minLength`. */
  short?: string;
  /** Longer than `maxLength`. */
  long?: string;
  min?: string;
  max?: string;
  step?: string;
  /** Something that the control cannot read, like half a date. */
  bad?: string;
  /** For every rule without words of its own. */
  any?: string;
}

export type FieldProps = ComponentPropsWithRef<'div'> & {
  layout?: 'stacked' | 'inline';
  messages?: FieldMessages;
};

/** The element of a component that says what is wrong with the controls inside it. */
function useFieldRoot<T extends HTMLElement>(ref: Ref<T> | undefined) {
  const root = useBehavior<T>(fieldBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return root;
}

/** Holds a label, a control and what is said about it. A broken rule is reported below the control. */
export function Field({ layout, messages = {}, ref, ...props }: FieldProps) {
  const root = useFieldRoot(ref);
  const words = Object.entries(messages).map(([rule, text]) => [
    rule === 'any' ? 'error' : 'error-' + rule,
    text,
  ]);
  return (
    <div
      {...props}
      {...styleOptions({ layout, ...Object.fromEntries(words) })}
      data-ui="field"
      ref={root}
    />
  );
}

export type CheckboxGroupProps = ComponentPropsWithRef<'fieldset'> & {
  layout?: 'list' | 'inline' | 'cards' | 'pills';
};

export function CheckboxGroup({ layout, ref, ...props }: CheckboxGroupProps) {
  // The inline list predates the other layouts and is a variant in the stylesheet.
  const options = layout === 'inline' ? { variant: layout } : { layout };
  return (
    <fieldset
      {...props}
      {...styleOptions(options)}
      data-ui="checkbox-group"
      ref={useFieldRoot(ref)}
    />
  );
}

/** A label that holds one text block and one switch, checkbox or select. */
export function SettingsRow({
  controlPosition,
  ref,
  ...props
}: ComponentPropsWithRef<'label'> & { controlPosition?: 'leading' | 'trailing' }) {
  return (
    <label
      {...props}
      {...styleOptions({ position: controlPosition })}
      data-ui="settings-row"
      ref={useFieldRoot(ref)}
    />
  );
}
