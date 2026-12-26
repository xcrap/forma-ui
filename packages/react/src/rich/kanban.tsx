'use client';
import { kanbanBehaviors } from 'formafui/behaviors';
import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react';
import { atOnce } from '../at-once.js';
import { Icon } from '../essentials.js';
import { styleOptions } from '../essentials/options.js';
import { join, type PartProps, type Parts } from '../parts.js';
import type { ComponentSize, Tone } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';
import { useWords } from '../words.js';

export interface KanbanCard {
  id: string;
  title: string;
  lane: string;
  meta?: ReactNode;
  details?: ReactNode;
  footer?: ReactNode;
  /** Makes the title a link, and the whole card a place to press. */
  href?: string | undefined;
  /** Stays where it is: it cannot be picked up and shows no move buttons. */
  locked?: boolean | undefined;
  /** Attributes for this card alone, such as `data-testid`. */
  props?: PartProps<'article'> | undefined;
}
export interface KanbanLane {
  id: string;
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  /** A dot before the title. */
  tone?: Tone | undefined;
  /** How many cards it should hold. One more is still accepted, and the count says so. */
  limit?: number | undefined;
  /** Buttons or a menu at the end of the title. */
  actions?: ReactNode;
}
const moves = [
  ['up', 'upLabel', '↑'],
  ['down', 'downLabel', '↓'],
  ['previous', 'previousLabel', '←'],
  ['next', 'nextLabel', '→'],
] as const;

export type KanbanProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  label: string;
  lanes: readonly KanbanLane[];
  cards?: readonly KanbanCard[] | undefined;
  defaultCards?: readonly KanbanCard[] | undefined;
  size?: ComponentSize | undefined;
  /** The heading level of the lanes that fits the page around the board. */
  level?: 2 | 3 | 4 | undefined;
  reorderable?: boolean | undefined;
  /** Shown inside a lane that holds no cards. */
  emptyText?: string | undefined;
  /** Return a promise when you answer later, so that a move in between keeps this one. */
  onCardsChange?: ((next: KanbanCard[]) => void | Promise<unknown>) | undefined;
  /** Makes the title a button, and the whole card a place to press. */
  onCardClick?: ((card: KanbanCard) => void) | undefined;
  /** Puts a button for a new card at the end of every lane. */
  onAddCard?: ((lane: string) => void) | undefined;
  /** What stands in a card, in place of its title, `meta`, `details` and `footer`. */
  renderCard?: ((card: KanbanCard) => ReactNode) | undefined;
  /** `lane` is every column, and `card` every card. */
  parts?:
    | Parts<{
        lanes: 'div';
        lane: 'section';
        count: 'span';
        cards: 'div';
        card: 'article';
        moves: 'div';
      }>
    | undefined;
};
export function Kanban({
  label,
  lanes,
  cards,
  defaultCards = [],
  size,
  level = 3,
  reorderable,
  emptyText,
  onCardsChange,
  onCardClick,
  onAddCard,
  renderCard,
  parts,
  ref,
  ...props
}: KanbanProps) {
  const say = useWords('kanban');
  const Title = `h${level}` as const;
  const [local, setLocal] = useState(defaultCards);
  const current = cards ?? local;
  // A second move can come before React has rendered the first one.
  const latest = useRef(current);
  // How many moves the page is working on, and the lists it got for them. The next move starts from
  // the last of these. Other cards of the page win.
  const running = useRef(0);
  const given = useRef<(readonly KanbanCard[])[]>([]);
  const rendered = useRef(current);
  useLayoutEffect(() => {
    if (current !== rendered.current && !given.current.includes(current)) latest.current = current;
    rendered.current = current;
  });
  const root = useBehavior<HTMLDivElement>(kanbanBehaviors, {
    event: 'fui:kanban-move',
    onEvent(event) {
      event.preventDefault();
      const { card: id, to, before } = event.detail;
      const moving = latest.current.find((card) => card.id === id);
      if (!moving) return;
      const result = latest.current.filter((card) => card.id !== id);
      const index = before == null ? -1 : result.findIndex((card) => card.id === before);
      result.splice(index < 0 ? result.length : index, 0, { ...moving, lane: to });
      atOnce(() => {
        if (!cards) setLocal((latest.current = result));
        const answer = onCardsChange?.(result);
        // Without a promise, cards that stay as they are were a no.
        if (!(answer instanceof Promise)) return;
        running.current++;
        given.current.push((latest.current = result));
        // One that fails is a no as well, and the browser still reports it.
        answer.finally(() => {
          if (--running.current) return;
          given.current = [];
          latest.current = rendered.current;
        });
      });
    },
  });
  useImperativeHandle(ref, () => root.current!, [root]);

  const titleOf = ({ title, ...card }: KanbanCard) => {
    if (card.href)
      return (
        <a href={card.href} data-part="title" onClick={() => onCardClick?.({ title, ...card })}>
          {title}
        </a>
      );
    if (onCardClick)
      return (
        <button type="button" data-part="title" onClick={() => onCardClick({ title, ...card })}>
          {title}
        </button>
      );
    return <strong data-part="title">{title}</strong>;
  };
  const contentOf = (card: KanbanCard) => (
    <>
      {card.details ? (
        <details>
          <summary data-part="title">{card.title}</summary>
          <div data-part="brief">{card.details}</div>
        </details>
      ) : (
        titleOf(card)
      )}
      {card.meta && <small>{card.meta}</small>}
      {card.footer && <div data-part="card-footer">{card.footer}</div>}
    </>
  );
  return (
    <div
      {...props}
      ref={root}
      role="region"
      aria-label={label}
      data-fui="kanban"
      {...styleOptions({ size })}
    >
      <div {...parts?.lanes} data-part="lanes">
        {lanes.map((lane) => {
          const held = current.filter((card) => card.lane === lane.id);
          return (
            <section
              {...parts?.lane}
              key={lane.id}
              data-lane={lane.id}
              {...styleOptions({
                tone: lane.tone,
                limit: lane.limit,
                over: lane.limit != null && held.length > lane.limit,
              })}
            >
              <header>
                <Title>{lane.title}</Title>
                <span {...parts?.count} data-part="count">
                  {held.length + (lane.limit ? ' / ' + lane.limit : '')}
                </span>
                {lane.actions && <div data-part="actions">{lane.actions}</div>}
              </header>
              {lane.description && <small data-part="subheading">{lane.description}</small>}
              <div {...parts?.cards} data-part="cards" data-empty={emptyText}>
                {held.map((card) => (
                  <article
                    aria-label={renderCard ? card.title : undefined}
                    {...join(parts?.card, card.props)}
                    key={card.id}
                    data-card={card.id}
                    draggable={!card.locked}
                  >
                    {renderCard ? renderCard(card) : contentOf(card)}
                    {!card.locked && (
                      <div {...parts?.moves} data-part="moves">
                        {(reorderable ? moves : moves.slice(2)).map(([move, name, sign]) => (
                          <button
                            key={move}
                            type="button"
                            data-move={move}
                            aria-label={say(name, { name: card.title })}
                          >
                            {sign}
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
              {onAddCard && (
                <button type="button" data-part="add" onClick={() => onAddCard(lane.id)}>
                  <Icon name="plus" />
                  {say('addLabel')}
                </button>
              )}
              {lane.footer && <footer>{lane.footer}</footer>}
            </section>
          );
        })}
      </div>
      <span role="status" data-part="announcement" />
    </div>
  );
}
