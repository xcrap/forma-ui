'use client';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { BehaviorList } from '@forma-ui/core/behaviors';
import { enhanceHydrated } from '@forma-ui/core/hydrated';

interface BehaviorOptions {
  /** A `fui:*` event dispatched by the root element, with its handler. */
  event?: string;
  onEvent?: (event: CustomEvent) => void;
  /** Mount again when this changes, for markup that changes its shape. */
  structure?: string | boolean;
  /** Tell the behavior after every render, for views derived from controlled props. */
  refresh?: boolean;
}

/** Attach a component's own behaviors to its root. Pass a list from `@forma-ui/core/behaviors`. */
export function useBehavior<T extends HTMLElement>(
  behaviors: BehaviorList,
  { event, onEvent, structure, refresh }: BehaviorOptions = {},
) {
  const root = useRef<T>(null);
  const latest = useRef(onEvent);
  // At once, because a behavior can speak before the other effects have run, as after an action.
  useLayoutEffect(() => {
    latest.current = onEvent;
  });
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const listener = (e: Event) => {
      if (e.target === element) latest.current?.(e as CustomEvent);
    };
    // Before the behavior mounts, because one that remembers its state says so while it does.
    if (event) element.addEventListener(event, listener);
    const stop = enhanceHydrated(behaviors, element);
    return () => {
      stop();
      if (event) element.removeEventListener(event, listener);
    };
  }, [behaviors, event, structure]);
  useEffect(() => {
    if (refresh) root.current?.dispatchEvent(new Event('fui:refresh'));
  });
  return root;
}
