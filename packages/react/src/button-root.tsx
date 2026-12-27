'use client';
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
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
  doneTick,
  onClick,
  ref,
  ...props
}: ComponentPropsWithRef<'button'> &
  Pick<ButtonProps, 'loading' | 'copy' | 'copyFrom' | 'doneTick'>) {
  const root = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => root.current!, []);
  // How many promises are on their way. A press can start two: that of the page, and a text to copy.
  const [waiting, setWaiting] = useState(0);
  const busy = loading ?? waiting > 0;
  // What a key starts is there at once, also the ring.
  const [keyed, setKeyed] = useState(false);
  const copies = copy !== undefined || copyFrom !== undefined;
  // Ready before the press, because Safari only copies during one.
  useEffect(() => {
    if (copies || doneTick) loadCopying();
  }, [copies, doneTick]);
  // What the button said and how it was pressed, once the work of that press went well.
  const done = useRef<{ words: string | null; atOnce: boolean }>(undefined);
  // Before the paint, or the words would be seen between the ring and the tick.
  useLayoutEffect(() => {
    const press = done.current;
    if (busy || waiting || !press) return;
    done.current = undefined;
    copying?.showDone(root.current!, press.words, press.atOnce);
    // Also when the promise ends, because a page can take its `loading` away before that.
  }, [busy, waiting]);
  // With the ring goes the mark of a key, which the tick of a copy still needs.
  useLayoutEffect(() => {
    const { dataset } = root.current!;
    if (!busy && keyed && dataset.tick) dataset.instant = '';
  }, [busy]);

  function wait(work: unknown, press?: typeof done.current) {
    if (typeof (work as Promise<unknown> | undefined)?.then !== 'function') return;
    // Pressed again while the tick is there. It says nothing about this work.
    copying?.showDone(root.current!, null);
    setWaiting((count) => count + 1);
    // The promise that comes out of this fails as the first one does, so the page hears of it.
    Promise.resolve(work)
      .then(
        () => (done.current = press),
        (fault) => {
          // An earlier press may have gone well. The tick would say it of this one.
          done.current = undefined;
          throw fault;
        },
      )
      .finally(() => setWaiting((count) => count - 1));
  }
  function press(event: MouseEvent<HTMLButtonElement>) {
    // Not another `type`: the first press may still have to send the form, and the Enter key sends a
    // form with one field that has no button for it.
    if (busy) return event.preventDefault();
    const words = root.current!.textContent;
    // A key makes a click without a place.
    const atOnce = event.detail === 0;
    setKeyed(atOnce);
    // What a handler returns is only known to the page.
    wait(onClick?.(event) as unknown, doneTick ? { words, atOnce } : undefined);
    if (!copies || event.defaultPrevented) return;
    const text = typeof copy === 'function' ? copy() : copy;
    const write = ({ copyText }: typeof import('./copying.js')) =>
      copyText(root.current!, text, copyFrom);
    const copied = copying ? write(copying) : loadCopying().then(write);
    // Only a text that is still on its way takes any time. The tick of a copy has its own mark.
    if (typeof text === 'object') wait(copied);
  }
  return (
    <button
      {...props}
      {...(busy && {
        'aria-busy': true,
        'aria-disabled': true,
        'data-instant': keyed ? '' : undefined,
      })}
      onClick={press}
      ref={root}
    />
  );
}
