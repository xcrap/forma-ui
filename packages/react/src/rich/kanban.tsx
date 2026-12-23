'use client';
import { kanbanBehaviors } from '@forma-ui/core/behaviors';
import {
  useImperativeHandle,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react';
import { useBehavior } from '../use-behavior.js';

export interface KanbanCard {
  id: string;
  title: string;
  lane: string;
  meta?: ReactNode;
  details?: ReactNode;
  footer?: ReactNode;
}
export interface KanbanLane {
  id: string;
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
}
export type KanbanProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  label: string;
  lanes: readonly KanbanLane[];
  cards?: readonly KanbanCard[];
  defaultCards?: readonly KanbanCard[];
  reorderable?: boolean;
  /** Shown inside a lane that holds no cards. */
  emptyText?: string;
  onCardsChange?: (next: KanbanCard[]) => void;
};
export function Kanban({
  label,
  lanes,
  cards,
  defaultCards = [],
  reorderable,
  emptyText,
  onCardsChange,
  ref,
  ...props
}: KanbanProps) {
  const [local, setLocal] = useState(defaultCards);
  const current = cards ?? local;
  const board = useRef<HTMLDivElement>(null);
  const root = useBehavior<HTMLDivElement>(kanbanBehaviors, {
    event: 'ui:kanban-move',
    onEvent(event) {
      event.preventDefault();
      const { card: id, to, before } = event.detail;
      const moving = current.find((card) => card.id === id);
      if (!moving) return;
      const result = current.filter((card) => card.id !== id);
      const index = before == null ? -1 : result.findIndex((card) => card.id === before);
      result.splice(index < 0 ? result.length : index, 0, { ...moving, lane: to });
      const focus = board.current?.ownerDocument.activeElement;
      const direction =
        focus instanceof HTMLElement &&
        focus.closest('[data-card]')?.getAttribute('data-card') === id
          ? focus.dataset.move
          : undefined;
      if (!cards) setLocal(result);
      onCardsChange?.(result);
      if (direction)
        requestAnimationFrame(() => {
          const moved = Array.from(
            board.current?.querySelectorAll<HTMLElement>('[data-card]') || [],
          ).find((el) => el.dataset.card === id);
          moved?.querySelector<HTMLButtonElement>('[data-move="' + direction + '"]')?.focus();
        });
    },
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <div {...props} ref={root} role="region" aria-label={label} data-ui="kanban">
      <div ref={board} data-part="lanes">
        {lanes.map((lane) => (
          <section key={lane.id} data-lane={lane.id}>
            <header>
              <h3>{lane.title}</h3>
              <span data-part="count">
                {current.filter((card) => card.lane === lane.id).length}
              </span>
            </header>
            {lane.description && <small data-part="subheading">{lane.description}</small>}
            <div data-part="cards" data-empty={emptyText}>
              {current
                .filter((card) => card.lane === lane.id)
                .map((card) => (
                  <article key={card.id} data-card={card.id} draggable>
                    {card.details ? (
                      <details>
                        <summary data-part="title">{card.title}</summary>
                        <div data-part="brief">{card.details}</div>
                      </details>
                    ) : (
                      <strong data-part="title">{card.title}</strong>
                    )}
                    {card.meta && <small>{card.meta}</small>}
                    {card.footer && <div data-part="card-footer">{card.footer}</div>}
                    <div data-part="moves">
                      {reorderable && (
                        <>
                          <button
                            type="button"
                            data-move="up"
                            aria-label={'Move ' + card.title + ' up'}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            data-move="down"
                            aria-label={'Move ' + card.title + ' down'}
                          >
                            ↓
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        aria-label={'Move ' + card.title + ' to previous stage'}
                        data-move="previous"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        aria-label={'Move ' + card.title + ' to next stage'}
                        data-move="next"
                      >
                        →
                      </button>
                    </div>
                  </article>
                ))}
            </div>
            {lane.footer && <footer>{lane.footer}</footer>}
          </section>
        ))}
      </div>
      <span role="status" data-part="announcement" />
    </div>
  );
}
