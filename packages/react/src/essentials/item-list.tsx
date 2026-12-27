'use client';
import { useImperativeHandle, type ComponentPropsWithRef } from 'react';
import { itemListBehaviors } from 'formafui/behaviors';
import { useBehavior } from '../use-behavior.js';
import { styleOptions } from './options.js';

/** Rows of one list, with a hairline between them. Put each `Item` in a `<li>`. */
export function ItemList({
  appearance,
  ref,
  ...props
}: ComponentPropsWithRef<'ul'> & {
  /** One frame around all rows. In a card the list needs none. */
  appearance?: 'outline' | undefined;
}) {
  const root = useBehavior<HTMLUListElement>(itemListBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <ul role="list" {...props} ref={root} {...styleOptions({ appearance })} data-fui="item-list" />
  );
}
