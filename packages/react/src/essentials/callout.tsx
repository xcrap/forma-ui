'use client';
import { useImperativeHandle, type ComponentPropsWithRef, type ReactNode } from 'react';
import { calloutBehaviors } from 'formafui/behaviors';
import { Icon } from '../essentials.js';
import type { Parts } from '../parts.js';
import type { ComponentSize, Tone } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';
import { useWords } from '../words.js';
import { styleOptions } from './options.js';

export type CalloutProps = ComponentPropsWithRef<'aside'> & {
  tone?: 'neutral' | Tone | undefined;
  /** How much ink it takes. `ghost` has no box, for a remark in the text around it. */
  appearance?: 'soft' | 'outline' | 'solid' | 'ghost' | undefined;
  size?: ComponentSize | undefined;
  heading?: ReactNode;
  icon?: ReactNode;
  /** One or two buttons under the text. */
  actions?: ReactNode;
  /** `inline` puts the actions at the end of the row, and under the text where it is narrow. */
  layout?: 'inline' | undefined;
  dismissible?: boolean | undefined;
  dismissLabel?: string | undefined;
  /** Called on dismiss. Remember the choice here, or call `preventDefault()` to keep the callout. */
  onDismiss?: ((event: CustomEvent) => void) | undefined;
  /** The `children` of `dismiss` replace the cross. */
  parts?:
    | Parts<
        { icon: 'span'; heading: 'strong'; body: 'div'; actions: 'div'; dismiss: 'button' },
        'dismiss'
      >
    | undefined;
};

export function Callout({
  tone,
  appearance,
  size,
  heading,
  icon,
  actions,
  layout,
  dismissible,
  dismissLabel,
  onDismiss,
  parts,
  hidden,
  children,
  ref,
  ...props
}: CalloutProps) {
  const say = useWords('callout');
  const root = useBehavior<HTMLElement>(calloutBehaviors, {
    event: 'fui:dismiss',
    onEvent(event) {
      onDismiss?.(event);
      if (hidden !== undefined) event.preventDefault();
    },
    structure: dismissible,
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <aside
      {...props}
      {...styleOptions({ appearance, size, layout })}
      ref={root}
      hidden={hidden}
      data-fui="callout"
      data-tone={tone}
    >
      {icon && (
        <span {...parts?.icon} data-part="icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <div>
        {heading != null && (
          <strong {...parts?.heading} data-part="heading">
            {heading}
          </strong>
        )}
        {children != null && (
          <div {...parts?.body} data-part="body">
            {children}
          </div>
        )}
        {actions != null && (
          <div {...parts?.actions} data-part="actions">
            {actions}
          </div>
        )}
      </div>
      {dismissible && (
        <button
          {...parts?.dismiss}
          type="button"
          data-part="dismiss"
          aria-label={dismissLabel ?? say('dismissLabel')}
        >
          {parts?.dismiss?.children ?? <Icon name="x" />}
        </button>
      )}
    </aside>
  );
}
