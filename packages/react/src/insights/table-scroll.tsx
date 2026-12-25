'use client';
import { useImperativeHandle, type ComponentPropsWithRef } from 'react';
import { tableBehaviors } from 'formafui/behaviors';
import { styleOptions } from '../essentials/options.js';
import { useBehavior } from '../use-behavior.js';

export type TableScrollProps = ComponentPropsWithRef<'div'> & {
  /** What stays in view while the rest scrolls. `--fui-table-height` limits the height. */
  sticky?: 'head' | 'column' | 'both' | undefined;
};

/** Lets a wide table scroll inside its own frame. While it does, Tab stops there. */
export function TableScroll({ sticky, ref, ...props }: TableScrollProps) {
  const root = useBehavior<HTMLDivElement>(tableBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return <div {...props} {...styleOptions({ sticky })} ref={root} data-fui="table-scroll" />;
}
