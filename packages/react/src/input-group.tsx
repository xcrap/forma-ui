'use client';
import { inputGroupBehaviors } from '@forma-ui/core/behaviors';
import { useImperativeHandle, type ComponentPropsWithRef } from 'react';
import { styleOptions, type FieldLooks } from './essentials/options.js';
import { useBehavior } from './use-behavior.js';

export type InputGroupProps = ComponentPropsWithRef<'div'> &
  Omit<FieldLooks, 'size' | 'controlSize'> & {
    size?: FieldLooks['controlSize'];
    /** A button after the input that empties it. */
    clearable?: boolean;
    /** Its name, in front of the name of the input. */
    clearLabel?: string;
    /** Show that the value is being checked. */
    loading?: boolean;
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
  loading,
  ref,
  ...props
}: InputGroupProps) {
  const root = useBehavior<HTMLDivElement>(inputGroupBehaviors, {
    structure: clearable,
    refresh: clearable,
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
        loading,
        'full-width': fullWidth,
        'clear-label': clearLabel,
      })}
      data-fui="input-group"
      ref={root}
    />
  );
}
