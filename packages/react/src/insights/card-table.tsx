'use client';
import { useEffect, useImperativeHandle, useRef, type ComponentPropsWithRef } from 'react';
import { enhanceWith, tableBehaviors } from '@forma-ui/core/behaviors';

/** A table that turns into cards. Its script writes the name of the column beside each value. */
export function CardTable({ ref, ...props }: ComponentPropsWithRef<'table'>) {
  const root = useRef<HTMLTableElement>(null);
  useImperativeHandle(ref, () => root.current!, []);
  useEffect(() => {
    const table = root.current!;
    // A frame around it already does.
    if (!table.closest('[data-fui="table-frame"]')) return enhanceWith(tableBehaviors, table);
  }, []);
  return <table {...props} ref={root} />;
}
