'use client';
import { Children, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import type { ComponentSize } from '../primitives.js';
import { useWords } from '../words.js';
import { styleOptions } from './options.js';
import { avatarToneOf, initialsOf, type AvatarTone } from './person.js';

export type Presence = 'online' | 'away' | 'busy' | 'offline';

export type AvatarProps = ComponentPropsWithRef<'span'> & {
  /** The person. It gives the initials, a color that stays the same, and the accessible name. */
  name?: string | undefined;
  /** A picture. The initials show until it has loaded, and when it cannot. */
  src?: string | undefined;
  /** What the picture shows, when there is no `name`. An empty text leaves the name out. */
  alt?: string | undefined;
  /** `contain` shows all of a thing, such as a product, on white. */
  fit?: 'cover' | 'contain' | undefined;
  /** Whether the person is there. The shape of the mark says it as well as its color. */
  presence?: Presence | undefined;
  /**
   * A `<Badge placement="corner">` over the picture or the initials: a count, a `dot` without words
   * or one icon. It is not read out, so say what it means in `aria-label`.
   */
  badge?: ReactNode;
  size?: ComponentSize | undefined;
  shape?: 'circle' | 'rounded' | 'square' | undefined;
  tone?: AvatarTone | undefined;
};

export function Avatar({
  name,
  src,
  alt,
  fit,
  presence,
  badge,
  size,
  shape,
  tone = name ? avatarToneOf(name) : undefined,
  children,
  ...props
}: AvatarProps) {
  const say = useWords('avatar');
  const [broken, setBroken] = useState<string>();
  const label = [alt ?? name, presence && say(`${presence}Label`)].filter(Boolean).join(', ');
  return (
    <span
      role={(label || props['aria-label']) && !props['aria-hidden'] ? 'img' : undefined}
      aria-label={label && !props['aria-hidden'] ? label : undefined}
      {...props}
      {...styleOptions({ size, shape, tone, fit, presence })}
      data-fui="avatar"
    >
      {children ?? (name && fit !== 'contain' ? initialsOf(name) : undefined)}
      {src && src !== broken && (
        <img
          // It may have failed before React was here to hear it.
          ref={(image) => {
            if (image?.currentSrc && image.complete && !image.naturalWidth) setBroken(src);
          }}
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setBroken(src)}
        />
      )}
      {badge}
    </span>
  );
}

export type AvatarGroupProps = ComponentPropsWithRef<'div'> & {
  /** How many are shown. The others become one number at the end. */
  max?: number | undefined;
  /** How many there are, when the rest is not on the page. */
  total?: number | undefined;
  size?: ComponentSize | undefined;
};

/** Overlapping avatars. Set `--fui-avatar-ring` when the group does not sit on a surface. */
export function AvatarGroup({ max, total, size, children, ...props }: AvatarGroupProps) {
  const say = useWords('avatar');
  const people: ReactNode[] = Children.toArray(children);
  const shown = max === undefined ? people : people.slice(0, max);
  const rest = (total ?? people.length) - shown.length;
  return (
    <div role="group" {...props} {...styleOptions({ size })} data-fui="avatar-group">
      {shown}
      {rest > 0 && (
        <span
          data-fui="avatar"
          data-part="rest"
          role="img"
          aria-label={say('moreLabel', { count: rest })}
        >
          +{rest}
        </span>
      )}
    </div>
  );
}
