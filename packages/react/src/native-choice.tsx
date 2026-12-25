'use client';
import {
  useImperativeHandle,
  useInsertionEffect,
  useLayoutEffect,
  useRef,
  type ComponentPropsWithRef,
  type Ref,
} from 'react';

/*
  A form reset takes every control back to its default. React keeps the default of a controlled text
  at the value of the page, so the field stays as it is: what is shown, what is sent and what the
  page holds are the same. For boxes, radios and lists React does not, so it is done here. Nobody is
  called. A page that wants to start over changes its state in `onReset`, or in the action.
*/

/**
 * Keep the default of a control at the value of the page, after every render. One that a reset has
 * just taken back, as React does after an action, follows its default again.
 */
function useDefault<Control extends HTMLElement>(
  ref: Ref<Control> | undefined,
  keep: (control: Control) => void,
) {
  const own = useRef<Control>(null);
  useImperativeHandle(ref, () => own.current!, []);
  useLayoutEffect(() => keep(own.current!));
  return own;
}

/** The checkbox or radio inside a component. */
export function NativeBox({ ref, ...props }: ComponentPropsWithRef<'input'>) {
  const { checked } = props;
  const own = useDefault(ref, (box) => {
    if (checked != null) box.defaultChecked = checked;
  });
  return <input {...props} ref={own} />;
}

/** Make the options with these values the ones that a reset goes back to. */
export function keepOptions(select: HTMLSelectElement, value: unknown) {
  const chosen = new Set([value].flat().map(String));
  for (const option of select.options) {
    const on = chosen.has(option.value);
    // Of two with the same value a list with one choice takes the first, as React does.
    if (on && !select.multiple) chosen.clear();
    if (option.defaultSelected !== on) option.defaultSelected = on;
  }
}

/** The select inside a component. */
export function NativeSelect({ ref, ...props }: ComponentPropsWithRef<'select'>) {
  const { value, defaultValue } = props;
  const own = useDefault(ref, (select) => {
    if (value != null) keepOptions(select, value);
  });
  // React gives a text field its new default, but not a list. It has to be there before React takes
  // the form back after an action, and the other effects are too late for that.
  useInsertionEffect(() => {
    const select = own.current;
    if (!select || value != null || defaultValue == null) return;
    const chosen = Array.from(select.options, (option) => option.selected);
    keepOptions(select, defaultValue);
    // Only the reset goes there. Until then what is chosen stays.
    Array.from(select.options).forEach((option, index) => {
      if (option.selected !== chosen[index]) option.selected = chosen[index]!;
    });
  }, [JSON.stringify(defaultValue)]);
  return <select {...props} ref={own} />;
}
