'use client';
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentPropsWithRef,
} from 'react';
import { useWords } from './words.js';

declare const process: { env: { NODE_ENV?: string | undefined } };

/** The label of a FormField. Only the page shows what the element with the control's id is. */
export function FieldLabel({
  control,
  group,
  optional,
  children,
  ref,
  ...props
}: ComponentPropsWithRef<'label'> & {
  optional?: boolean | string | undefined;
  control: string;
  /** Known before the page is there, as for a RadioGroup. */
  group: boolean;
}) {
  const say = useWords('field');
  const label = useRef<HTMLLabelElement>(null);
  useImperativeHandle(ref, () => label.current!, []);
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
  return (
    <label {...props} htmlFor={unlabelable ? undefined : control} ref={label}>
      {children}
      {optional && (
        <span data-part="optional">{optional === true ? say('optionalLabel') : optional}</span>
      )}
    </label>
  );
}
