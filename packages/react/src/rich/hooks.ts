'use client';
import { useEffect, useRef } from 'react';
import { enhance } from '@forma-ui/core';

export function useBehavior<T extends HTMLElement>(
  event?: string,
  handler?: (event: CustomEvent) => void,
  mountKey?: string,
) {
  const root = useRef<T>(null);
  useEffect(() => {
    if (root.current) return enhance(root.current);
  }, [mountKey]);
  useEffect(() => {
    const element = root.current;
    if (!element || !event || !handler) return;
    const listener = (e: Event) => {
      if (e.target === element) handler(e as CustomEvent);
    };
    element.addEventListener(event, listener);
    return () => element.removeEventListener(event, listener);
  }, [event, handler, mountKey]);
  return root;
}
