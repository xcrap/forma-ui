'use client';
import { useEffect, useRef } from 'react';
import { enhanceWith, type BehaviorList } from '@forma-ui/core/behaviors';

interface BehaviorOptions {
  /** A `ui:*` event dispatched by the root element, with its handler. */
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
  useEffect(() => {
    if (root.current) return enhanceWith(behaviors, root.current);
  }, [behaviors, structure]);
  useEffect(() => {
    if (refresh) root.current?.dispatchEvent(new Event('ui:refresh'));
  });
  useEffect(() => {
    const element = root.current;
    if (!element || !event || !onEvent) return;
    const listener = (e: Event) => {
      if (e.target === element) onEvent(e as CustomEvent);
    };
    element.addEventListener(event, listener);
    return () => element.removeEventListener(event, listener);
  }, [event, onEvent, structure]);
  return root;
}
