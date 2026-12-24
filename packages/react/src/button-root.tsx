'use client';
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type MouseEvent,
} from 'react';
import type { ButtonProps } from './primitives.js';

let copying: typeof import('./copying.js') | undefined;
const loadCopying = async () => (copying ??= await import('./copying.js'));

/**
 * The element of a Button that answers a press. It is busy until the promise is over that its
 * `onClick` returns, unless the page says with `loading` whether it is.
 */
export function ButtonRoot({
  loading,
  copy,
  copyFrom,
  type,
  onClick,
  ref,
  ...props
}: ComponentPropsWithRef<'button'> & Pick<ButtonProps, 'loading' | 'copy' | 'copyFrom'>) {
  const root = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => root.current!, []);
  const [waiting, setWaiting] = useState(false);
  const busy = loading ?? waiting;
  const copies = copy !== undefined || copyFrom !== undefined;
  // Ready before the press, because Safari only copies during one.
  useEffect(() => {
    if (copies) loadCopying();
  }, [copies]);

  function wait(work: unknown) {
    if (typeof (work as Promise<unknown> | undefined)?.then !== 'function') return;
    setWaiting(true);
    // The promise that comes out of this fails as the first one does, so the page hears of it.
    Promise.resolve(work).finally(() => setWaiting(false));
  }
  function press(event: MouseEvent<HTMLButtonElement>) {
    // Not another `type`: the first press may still have to send the form.
    if (busy) return event.preventDefault();
    // What a handler returns is only known to the page.
    wait(onClick?.(event) as unknown);
    if (!copies || event.defaultPrevented) return;
    const text = typeof copy === 'function' ? copy() : copy;
    const write = ({ copyText }: typeof import('./copying.js')) =>
      copyText(root.current!, text, copyFrom);
    const copied = copying ? write(copying) : loadCopying().then(write);
    // Only a text that is still on its way takes any time.
    if (typeof text === 'object') wait(copied);
  }
  return (
    <button
      {...props}
      {...(busy && { 'aria-busy': true, 'aria-disabled': true })}
      // A plain button cannot submit the form a second time while the first request runs.
      type={loading ? 'button' : type}
      onClick={press}
      ref={root}
    />
  );
}
