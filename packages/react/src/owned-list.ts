import { useLayoutEffect, useRef, useState } from 'react';
import { atOnce } from './at-once.js';

/**
 * A list that the page owns, or that the component keeps if the page only gives the first one. The
 * page answers a change by rendering the next list, now or later. Returns what to show, what the next
 * change starts from, and how to ask for one.
 */
export function useOwnedList<Item>(given: readonly Item[] | undefined, initial: readonly Item[]) {
  const [local, setLocal] = useState(initial);
  const current = given ?? local;
  // A second change can come before React has rendered the first one.
  const latest = useRef(current);
  // How many changes the page is working on, and the lists it got for them. The next one starts from
  // the last of these. Other items of the page win.
  const running = useRef(0);
  const sent = useRef<(readonly Item[])[]>([]);
  const rendered = useRef(current);
  useLayoutEffect(() => {
    if (current !== rendered.current && !sent.current.includes(current)) latest.current = current;
    rendered.current = current;
  });
  function change(next: readonly Item[], tell: () => void | Promise<unknown> | undefined) {
    atOnce(() => {
      if (!given) setLocal((latest.current = next));
      const answer = tell();
      // Without a promise, a list that stays as it is was a no.
      if (!(answer instanceof Promise)) return;
      running.current++;
      sent.current.push((latest.current = next));
      // One that fails is a no as well, and the browser still reports it.
      answer.finally(() => {
        if (--running.current) return;
        sent.current = [];
        latest.current = rendered.current;
      });
    });
  }
  return { current, latest, change };
}
