'use client';

import { useCallback, type ComponentPropsWithRef } from 'react';
import { takeLooks, type ControlLooks } from './essentials/options.js';

export type CheckboxProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'children'> &
  ControlLooks & {
    indeterminate?: boolean;
  };

export function Checkbox({ indeterminate, ref, ...props }: CheckboxProps) {
  const attach = useCallback(
    (input: HTMLInputElement | null) => {
      if (input && indeterminate !== undefined) input.indeterminate = indeterminate;
      if (typeof ref === 'function') return ref(input);
      if (ref) ref.current = input;
    },
    [indeterminate, ref],
  );

  const [looks, input] = takeLooks(props);
  return <input {...input} {...looks} ref={attach} type="checkbox" data-ui="checkbox" />;
}
