'use client';
import {
  createContext,
  use,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cardStackBehaviors } from 'formafui/behaviors';
import { atOnce } from '../at-once.js';
import { styleOptions } from '../essentials/options.js';
import type { Parts } from '../parts.js';
import type { Tone } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';
import { useEvents } from '../use-events.js';

const Stack = createContext<{ name?: string; value?: string | null }>({});

export type CardStackProps = Omit<ComponentPropsWithRef<'ul'>, 'defaultValue' | 'value'> & {
  /** Names the stack, for example “Wallet”. */
  label?: string | undefined;
  /** The card in front, or `null` for none. With it, nothing moves until this value changes. */
  value?: string | null | undefined;
  /** The card that is in front at the start. */
  defaultValue?: string | null | undefined;
  /** Receives the card that comes forward, or `null` when it goes back. */
  onValueChange?: ((value: string | null) => void) | undefined;
};

/** Cards that lie on each other. A press brings one forward, and the others slide together below. */
export function CardStack({
  label,
  value,
  defaultValue,
  onValueChange,
  children,
  ref,
  ...props
}: CardStackProps) {
  const generated = useId();
  const name = props.id ? props.id + '-cards' : generated;
  const root = useBehavior<HTMLUListElement>(cardStackBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  const [initial] = useState(defaultValue ?? null);
  const [round, recheck] = useReducer((count: number) => count + 1, 0);
  const controlled = value !== undefined;
  const front = controlled ? value : initial;
  const known = useRef(front);
  // The browser may have opened or closed one since React wrote it.
  useLayoutEffect(() => {
    if (!controlled) return;
    known.current = front;
    for (const box of root.current!.querySelectorAll<HTMLDetailsElement>(':scope > li > details'))
      box.open = (box.parentElement as HTMLElement).dataset.value === front;
  }, [root, controlled, front, round]);
  useEvents(root, {
    'fui:before-card-change'(event) {
      if (!controlled) return;
      event.preventDefault();
      // Before the next press, which goes on from this one.
      atOnce(() => onValueChange?.(event.detail.value));
    },
    'fui:card-change'({ detail }) {
      if (detail.value === known.current) return;
      if (!controlled) known.current = detail.value;
      onValueChange?.(detail.value);
      // The browser opened it, to show a word that someone searched for.
      if (controlled) recheck();
    },
  });
  return (
    <ul role="list" aria-label={label} {...props} data-fui="card-stack" ref={root}>
      <Stack value={{ name, value: front }}>{children}</Stack>
    </ul>
  );
}

export type CardStackItemProps = Omit<ComponentPropsWithRef<'li'>, 'title' | 'value'> & {
  value: string;
  /** What it is. It can be read while the card lies in the stack. */
  title: ReactNode;
  /** A few words at the other end of the title, such as the kind of card. */
  detail?: ReactNode;
  /** A picture that fills the card: its address, or an image of your framework. */
  image?: string | ReactElement | undefined;
  /** The color of the words on a picture: `light` on a dark one, `dark` on a light one. */
  ink?: 'light' | 'dark' | undefined;
  /** Colors a card without a picture. */
  tone?: Tone | undefined;
  /** `solid` fills it with the full color. */
  appearance?: 'solid' | undefined;
  /** The large words of the card: a route, an amount, a number. */
  figure?: ReactNode;
  /** Small pairs at the foot of the card. */
  facts?: readonly { label: ReactNode; value: ReactNode }[] | undefined;
  /** What else is on the card. It stands at the end, beside the figure and the facts. */
  children?: ReactNode;
  parts?:
    | Parts<{
        card: 'details';
        summary: 'summary';
        title: 'strong';
        detail: 'small';
        body: 'div';
        figure: 'p';
        facts: 'dl';
        image: 'img';
      }>
    | undefined;
};

export function CardStackItem({
  value,
  title,
  detail,
  image,
  ink,
  tone,
  appearance,
  figure,
  facts,
  children,
  parts,
  ...props
}: CardStackItemProps) {
  const stack = use(Stack);
  return (
    <li {...props} {...styleOptions({ ink, tone, appearance })} data-value={value}>
      <details {...parts?.card} name={stack.name} open={stack.value === value}>
        <summary {...parts?.summary}>
          {typeof image === 'string' ? <img alt="" {...parts?.image} src={image} /> : image}
          <strong {...parts?.title}>{title}</strong>{' '}
          {detail != null && <small {...parts?.detail}>{detail}</small>}
        </summary>
        <div {...parts?.body} data-part="body">
          {figure != null && (
            <p {...parts?.figure} data-part="figure">
              {figure}
            </p>
          )}
          {facts && (
            <dl {...parts?.facts} data-part="facts">
              {facts.map((fact, at) => (
                <div key={at}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {children}
        </div>
      </details>
    </li>
  );
}
