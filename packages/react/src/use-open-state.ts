'use client';
import { useEffect, useReducer, useRef, type RefObject } from 'react';

export interface OpenStateProps {
  /**
   * Decide yourself whether it is open. Every request to change it arrives in `onOpenChange`,
   * and nothing happens until this value does.
   */
  open?: boolean;
  /** Start open and let the component keep its own state. */
  defaultOpen?: boolean;
  /** Called when it opens or closes, or asks to when `open` is set. */
  onOpenChange?: (open: boolean) => void;
}

/**
 * Connect an overlay's `ui:before-open-change` and `ui:open-change` events to props. Call it after
 * `useBehavior`, and pass the same `structure`, so the behavior is mounted when this one runs.
 */
export function useOpenState(
  target: RefObject<HTMLElement | null>,
  { open, defaultOpen, onOpenChange }: OpenStateProps,
  structure?: string,
) {
  const expected = useRef(false);
  const [round, recheck] = useReducer((count: number) => count + 1, 0);
  const controlled = open !== undefined;

  useEffect(() => {
    const element = target.current;
    if (!element) return;
    function before(event: Event) {
      if (event.target !== element || !controlled) return;
      event.preventDefault();
      onOpenChange?.((event as CustomEvent<{ open: boolean }>).detail.open);
    }
    function after(event: Event) {
      const { open: next } = (event as CustomEvent<{ open: boolean }>).detail;
      if (event.target !== element || next === expected.current) return;
      if (!controlled) expected.current = next;
      onOpenChange?.(next);
      // The browser or a script got there first. Put it back unless the parent agrees.
      if (controlled) recheck();
    }
    element.addEventListener('ui:before-open-change', before);
    element.addEventListener('ui:open-change', after);
    return () => {
      element.removeEventListener('ui:before-open-change', before);
      element.removeEventListener('ui:open-change', after);
    };
  }, [target, controlled, onOpenChange, structure]);

  useEffect(() => {
    if (open !== undefined) apply(open);
  }, [open, round, structure]);
  useEffect(() => {
    if (!controlled && defaultOpen) apply(true);
  }, []);

  function apply(next: boolean) {
    expected.current = next;
    target.current?.dispatchEvent(new CustomEvent('ui:set-open', { detail: { open: next } }));
  }
}
