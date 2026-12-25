'use client';
import { useEffect, useLayoutEffect, useReducer, useRef, type RefObject } from 'react';
import type { FormaEventMap, OpenReason } from '@forma-ui/core';

export interface OpenChangeDetails {
  /** What the person did. Missing when a script made the change. */
  reason?: OpenReason;
}

export interface OpenStateProps {
  /**
   * Decide yourself whether it is open. Every request to change it arrives in `onOpenChange`,
   * and nothing happens until this value does.
   */
  open?: boolean;
  /** Start open and let the component keep its own state. */
  defaultOpen?: boolean;
  /** Called when it opens or closes, or asks to when `open` is set. The second argument says why. */
  onOpenChange?: (open: boolean, details: OpenChangeDetails) => void;
}

/**
 * Connect an overlay's `fui:before-open-change` and `fui:open-change` events to props. Call it after
 * `useBehavior`, and pass the same `structure`, so the behavior is mounted when this one runs.
 */
export function useOpenState(
  target: RefObject<HTMLElement | null>,
  { open, defaultOpen, onOpenChange }: OpenStateProps,
  structure?: string,
) {
  const expected = useRef(false);
  const why = useRef<OpenReason>(undefined);
  const [round, recheck] = useReducer((count: number) => count + 1, 0);
  const controlled = open !== undefined;

  useEffect(() => {
    const element = target.current;
    if (!element) return;
    function before(event: FormaEventMap['fui:before-open-change']) {
      if (event.target !== element || !controlled) return;
      event.preventDefault();
      const { open: next, reason } = event.detail;
      why.current = reason;
      onOpenChange?.(next, { reason });
      // The parent agrees in the render that follows, or the reason is for nothing.
      recheck();
    }
    function after(event: FormaEventMap['fui:open-change']) {
      const { open: next, reason } = event.detail;
      if (event.target !== element || next === expected.current) return;
      if (!controlled) expected.current = next;
      onOpenChange?.(next, { reason });
      // The browser or a script got there first. Put it back unless the parent agrees.
      if (controlled) recheck();
    }
    element.addEventListener('fui:before-open-change', before);
    element.addEventListener('fui:open-change', after);
    return () => {
      element.removeEventListener('fui:before-open-change', before);
      element.removeEventListener('fui:open-change', after);
    };
  }, [target, controlled, onOpenChange, structure]);

  useEffect(() => {
    if (open !== undefined) apply(open);
  }, [open, round, structure]);
  // These run again when a page comes back that React has hidden with <Activity>, and twice in
  // StrictMode. By then the behavior has closed what was open, so this is what it was before that.
  const left = useRef(defaultOpen);
  useLayoutEffect(
    () => () => {
      left.current = expected.current;
    },
    [],
  );
  useEffect(() => {
    if (controlled) return;
    // A dialog waits for its page. A menu or a panel is over, unless the page starts with it open.
    if (left.current && (defaultOpen || target.current?.matches('dialog'))) apply(true);
    else expected.current = false;
  }, []);

  function apply(next: boolean) {
    expected.current = next;
    const detail = { open: next, reason: why.current };
    why.current = undefined;
    const element = target.current;
    const ask = () => element?.dispatchEvent(new CustomEvent('fui:set-open', { detail }));
    // The one that opens last is on top, and the effects of a dialog around this one come later.
    if (next && element?.parentElement?.closest('dialog:not([open])')) queueMicrotask(ask);
    else ask();
  }
}
