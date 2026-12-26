'use client';
import type { ComponentPropsWithRef, ElementType } from 'react';
import type { Parts } from '../parts.js';
import type { Tone } from '../primitives.js';
import { useWords } from '../words.js';
import { styleOptions } from './options.js';

export type LinkProps = ComponentPropsWithRef<'a'> & {
  /** `muted` steps back, and `neutral` has the color of the words around it. */
  tone?: 'neutral' | 'muted' | Tone | undefined;
  /** The line under the words. Leave it there in a text, where color alone says too little. */
  underline?: 'always' | 'hover' | 'none' | undefined;
  /** It leaves the site: a small arrow, a new tab and words for a screen reader. */
  external?: boolean | undefined;
  /** What a screen reader says after the words of an external link. `null` says nothing. */
  externalLabel?: string | null | undefined;
  /** The link component of your router. It receives every prop of the link. */
  linkAs?: ElementType | undefined;
  parts?: Parts<{ 'sr-label': 'span' }> | undefined;
};

/** A link that stands by itself. An `Icon` before or after its words is a part of it. */
export function Link({
  tone,
  underline,
  external,
  externalLabel,
  linkAs: Anchor = 'a',
  parts,
  target = external ? '_blank' : undefined,
  children,
  ...props
}: LinkProps) {
  const word = useWords('link');
  const said =
    externalLabel === undefined
      ? word(target === '_blank' ? 'newTabLabel' : 'externalLabel')
      : externalLabel;
  return (
    <Anchor
      {...props}
      {...styleOptions({ tone, underline, external })}
      target={target}
      data-fui="link"
    >
      {children}
      {external && said && (
        <span {...parts?.['sr-label']} data-part="sr-label">
          {` (${said})`}
        </span>
      )}
    </Anchor>
  );
}
