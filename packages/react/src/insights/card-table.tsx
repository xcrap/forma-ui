'use client';
import { useEffect, useImperativeHandle, useRef, type ComponentPropsWithRef } from 'react';
import { tableBehaviors } from '@forma-ui/core/behaviors';
import { enhanceHydrated } from '@forma-ui/core/hydrated';

/** A table that turns into cards. Its script writes the name of the column beside each value. */
export function CardTable({ ref, ...props }: ComponentPropsWithRef<'table'>) {
  const root = useRef<HTMLTableElement>(null);
  useImperativeHandle(ref, () => root.current!, []);
  useEffect(() => {
    const table = root.current!;
    if (!table.closest('[data-fui="table-frame"]')) return enhanceHydrated(tableBehaviors, table);
    // A frame around it does that, as soon as it knows that React has taken over this part.
    table.dispatchEvent(new Event('fui:hydrated'));
  }, []);
  return <table {...props} ref={root} />;
}
