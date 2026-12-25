'use client';

import {
  useCallback,
  useEffect,
  useRef,
  type ChangeEvent,
  type ComponentPropsWithRef,
} from 'react';
import { takeLooks, type ControlLooks } from './essentials/options.js';
import { NativeBox } from './native-choice.js';

export type CheckboxProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'size' | 'children'> &
  ControlLooks & {
    /** Neither on nor off. A press clears it, unless `checked` leaves the state to you. */
    indeterminate?: boolean | undefined;
  };

export function Checkbox({ indeterminate, onChange, ref, ...props }: CheckboxProps) {
  const latest = useRef(indeterminate);
  useEffect(() => {
    latest.current = indeterminate;
  });
  function change(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    onChange?.(event);
    // The browser has cleared it, and the page may keep it as it was without a new render.
    if (props.checked !== undefined && indeterminate)
      queueMicrotask(() => (input.indeterminate = latest.current ?? false));
  }
  const attach = useCallback(
    (input: HTMLInputElement | null) => {
      if (input && indeterminate !== undefined) input.indeterminate = indeterminate;
      if (typeof ref === 'function') return ref(input);
      if (ref) ref.current = input;
    },
    [indeterminate, ref],
  );

  const [looks, input] = takeLooks(props);
  return (
    <NativeBox
      {...input}
      {...looks}
      onChange={onChange || indeterminate ? change : undefined}
      ref={attach}
      type="checkbox"
      data-fui="checkbox"
    />
  );
}
