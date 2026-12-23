'use client';
import { useEffect, useRef, useState, type ComponentPropsWithRef } from 'react';

declare const process: { env: { NODE_ENV?: string } };

/** The label of a FormField. Only the page shows what the element with the control's id is. */
export function FieldLabel({
  control,
  group,
  ...props
}: ComponentPropsWithRef<'label'> & {
  control: string;
  /** Known before the page is there, as for a RadioGroup. */
  group: boolean;
}) {
  const label = useRef<HTMLLabelElement>(null);
  const warned = useRef(false);
  const [unlabelable, setUnlabelable] = useState(group);
  useEffect(() => {
    // Not getElementById, which a tree that is not in the page yet does not have.
    const root = label.current!.getRootNode() as Element;
    const target = root.querySelector('[id=' + JSON.stringify(control) + ']');
    // A label can point at a control, not at a group. That one has aria-labelledby.
    const labelable = !!target && ('labels' in target || target.localName.includes('-'));
    setUnlabelable(!labelable);
    if (process.env.NODE_ENV === 'production' || warned.current) return;
    if (labelable || target?.matches('fieldset, [role]')) return;
    warned.current = true;
    console.warn(
      'FormField found no control for its label, hint and error: ' +
        label.current!.textContent!.trim() +
        '. Put one control inside it, or a component that passes id, aria-labelledby, ' +
        'aria-describedby and aria-invalid on to its control or group.',
    );
  });
  return <label {...props} htmlFor={unlabelable ? undefined : control} ref={label} />;
}
