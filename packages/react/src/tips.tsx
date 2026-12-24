'use client';
import { tipsBehaviors } from '@forma-ui/core/behaviors';
import { useImperativeHandle, type ComponentPropsWithRef } from 'react';
import { useBehavior } from './use-behavior.js';

/** A cluster that shows the names of its icon buttons. */
export function TipCluster({ ref, ...props }: ComponentPropsWithRef<'div'>) {
  const root = useBehavior<HTMLDivElement>(tipsBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return <div {...props} data-fui="cluster" data-tips="" ref={root} />;
}
