'use client';

import { useCallback, type ComponentPropsWithRef } from 'react';

export type CheckboxProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'children'> & {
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

  return <input {...props} ref={attach} type="checkbox" data-ui="checkbox" />;
}
