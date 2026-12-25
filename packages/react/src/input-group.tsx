'use client';
import { inputGroupBehaviors } from 'formafui/behaviors';
import { useImperativeHandle, type ComponentPropsWithRef } from 'react';
import { styleOptions, type FieldLooks } from './essentials/options.js';
import { useBehavior } from './use-behavior.js';

export type InputGroupProps = ComponentPropsWithRef<'div'> &
  Omit<FieldLooks, 'size' | 'controlSize'> & {
    size?: FieldLooks['controlSize'] | undefined;
    /** A button after the input that empties it. */
    clearable?: boolean | undefined;
    /** Its name, in front of the name of the input. */
    clearLabel?: string | undefined;
    /** A button at the end that copies what is in the input, also in one that is only to be read. */
    copyable?: boolean | undefined;
    /** Its name, in front of the name of the input. */
    copyLabel?: string | undefined;
    /** Show that the value is being checked. */
    loading?: boolean | undefined;
  };

/**
 * One field made of an Input and what belongs to it: an icon, a unit, a prefix or a button. With a
 * `tone` of success, warning or danger it also shows the sign for it.
 */
export function InputGroup({
  size,
  tone,
  appearance,
  fullWidth,
  clearable,
  clearLabel,
  copyable,
  copyLabel,
  loading,
  ref,
  ...props
}: InputGroupProps) {
  const root = useBehavior<HTMLDivElement>(inputGroupBehaviors, {
    structure: `${clearable} ${copyable}`,
    refresh: clearable || copyable,
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <div
      {...props}
      {...styleOptions({
        size,
        tone,
        appearance,
        clearable,
        copyable,
        loading,
        'full-width': fullWidth,
        'clear-label': clearLabel,
        'copy-label': copyLabel,
      })}
      data-fui="input-group"
      ref={root}
    />
  );
}
