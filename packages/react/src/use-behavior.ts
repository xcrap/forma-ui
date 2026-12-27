'use client';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { BehaviorList } from 'formafui/behaviors';
import { enhanceHydrated } from 'formafui/hydrated';
import { useLanguage } from './language.js';

interface BehaviorOptions {
  /** A `fui:*` event dispatched by the root element, with its handler. */
  event?: string | undefined;
  onEvent?: ((event: CustomEvent) => void) | undefined;
  /** Mount again when this changes, for markup that changes its shape. */
  structure?: string | boolean | undefined;
  /** Tell the behavior after every render, for views derived from controlled props. */
  refresh?: boolean | undefined;
}

/**
 * What the parts that a script makes are written in. It follows `<Words>` one render later: a page
 * can set its `lang`, which dates go by, in an effect of its own, and that runs after ours.
 */
export function useSpoken() {
  const language = useLanguage();
  const [spoken, speak] = useState(language);
  useEffect(() => speak(language), [language]);
  return spoken;
}

/**
 * The language to write numbers in: its own, or that of the page. The page is asked once it is
 * there, so the server can write the same text: in the language of `<Words>`, or else in English.
 */
export function usePageLanguage(root: RefObject<HTMLElement | null>, own?: string) {
  const spoken = useSpoken();
  const [page, setPage] = useState<string | undefined>(spoken.lang ?? 'en');
  // Before the page is painted, so nobody sees it in the other language first.
  useLayoutEffect(() => {
    setPage(root.current?.closest<HTMLElement>('[lang]')?.lang);
  }, [root, spoken]);
  try {
    return Intl.getCanonicalLocales((own ?? page)?.replaceAll('_', '-'))[0];
  } catch {
    return undefined;
  }
}

/** Attach a component's own behaviors to its root. Pass a list from `formafui/behaviors`. */
export function useBehavior<T extends HTMLElement>(
  behaviors: BehaviorList,
  { event, onEvent, structure, refresh }: BehaviorOptions = {},
) {
  const root = useRef<T>(null);
  const latest = useRef(onEvent);
  const spoken = useSpoken();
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
  }, [behaviors, event, structure, spoken]);
  useEffect(() => {
    if (refresh) root.current?.dispatchEvent(new Event('fui:refresh'));
  });
  return root;
}
