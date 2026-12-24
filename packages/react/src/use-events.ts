'use client';
import { useEffect, useRef, type RefObject } from 'react';

type Handlers = Record<string, ((event: CustomEvent) => void) | undefined>;

/** Listen to several `fui:*` events of a component. An event without a handler is left alone. */
export function useEvents(
  root: RefObject<HTMLElement | null>,
  handlers: Handlers,
  structure?: string | boolean,
) {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  const names = Object.keys(handlers).join();
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const life = new AbortController();
    for (const name of names.split(','))
      element.addEventListener(
        name,
        (event) => {
          if (event.target === element) latest.current[name]?.(event as CustomEvent);
        },
        { signal: life.signal },
      );
    return () => life.abort();
  }, [root, names, structure]);
}
