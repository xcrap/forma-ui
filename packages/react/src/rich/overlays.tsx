'use client';
import {
  commandBehaviors,
  contextBehaviors,
  popoverBehaviors,
  tooltipBehaviors,
} from '@forma-ui/core/behaviors';
import {
  cloneElement,
  Fragment,
  useId,
  type ReactElement,
  type ReactNode,
  type ComponentPropsWithoutRef,
} from 'react';
import { Button } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';

export interface ActionItem {
  value: string;
  label: string;
  href?: string;
  keywords?: string;
  group?: string;
  description?: string;
  kind?: 'checkbox' | 'radio';
  checked?: boolean;
  disabled?: boolean;
  /** Shown before the label, for example `<Icon name="copy" />`. */
  icon?: ReactNode;
  /** Shown at the end of the row. It is a hint: bind the keys yourself. */
  shortcut?: string;
  tone?: 'danger';
  /** Draw a line above this item in a context menu. */
  separator?: boolean;
}
export interface CommandPaletteProps {
  /** Set this for stable markup. The ids inside are derived from it. */
  id?: string;
  trigger: ReactNode;
  label: string;
  items: readonly ActionItem[];
  shortcut?: string;
  inline?: boolean;
  onSelect?: (value: string) => void;
  placeholder?: string;
  emptyText?: string;
}
export function CommandPalette({
  id: rootId,
  trigger,
  label,
  items,
  shortcut,
  inline,
  onSelect,
  placeholder = 'Find a command…',
  emptyText = 'No matching commands',
}: CommandPaletteProps) {
  const presentation = inline ? 'inline' : 'dialog';
  const root = useBehavior<HTMLDivElement>(commandBehaviors, {
    event: 'ui:command',
    onEvent: (event) => onSelect?.(event.detail.value),
    structure: presentation,
  });
  const generatedId = useId();
  const id = rootId ? rootId + '-dialog' : generatedId;
  const groups = Array.from(new Set(items.map((item) => item.group ?? '')));
  const pane = (
    <>
      <div data-part="search">
        <input type="search" data-ui="input" aria-label={label} placeholder={placeholder} />
        {!inline && (
          <Button size="sm" variant="ghost" data-command-close="" aria-label="Esc – Close commands">
            Esc
          </Button>
        )}
      </div>
      <div data-part="actions">
        {groups.map((group) => (
          <div data-command-group="" key={group}>
            {group && <strong data-part="group-title">{group}</strong>}
            {items
              .filter((item) => (item.group ?? '') === group)
              .map((item) => {
                const content = (
                  <>
                    {item.icon}
                    {item.label}
                    {item.shortcut && <kbd data-part="shortcut">{item.shortcut}</kbd>}
                    {item.description && <small>{item.description}</small>}
                  </>
                );
                return item.href && !item.disabled ? (
                  <a
                    key={item.value}
                    href={item.href}
                    data-command={item.value}
                    data-keywords={item.keywords}
                    data-tone={item.tone}
                  >
                    {content}
                  </a>
                ) : (
                  <button
                    type="button"
                    key={item.value}
                    disabled={item.disabled}
                    data-command={item.value}
                    data-keywords={item.keywords}
                    data-tone={item.tone}
                  >
                    {content}
                  </button>
                );
              })}
          </div>
        ))}
      </div>
      <p data-part="empty" hidden>
        {emptyText}
      </p>
    </>
  );
  return (
    <div
      key={presentation}
      ref={root}
      id={rootId}
      data-ui="command"
      data-inline={inline || undefined}
      data-shortcut={shortcut}
    >
      {inline ? (
        <section data-part="palette" aria-label={label}>
          {pane}
        </section>
      ) : (
        <>
          <Button
            type="button"
            variant="secondary"
            aria-haspopup="dialog"
            aria-controls={id}
            data-command-open=""
          >
            {trigger}
          </Button>
          <dialog id={id} aria-label={label} data-ui="dialog" {...{ closedby: 'any' }}>
            {pane}
          </dialog>
        </>
      )}
    </div>
  );
}
export interface ContextMenuProps {
  /** Set this for stable markup. The id of the menu is derived from it. */
  id?: string;
  trigger: ReactNode;
  label: string;
  items: readonly ActionItem[];
  onSelect?: (value: string) => void;
  children?: ReactNode;
}
export function ContextMenu({
  id: rootId,
  trigger,
  label,
  items,
  onSelect,
  children,
}: ContextMenuProps) {
  const generatedId = useId();
  const id = rootId ? rootId + '-menu' : generatedId;
  const root = useBehavior<HTMLDivElement>(contextBehaviors, {
    event: 'ui:context-select',
    onEvent: (event) => onSelect?.(event.detail.value),
  });
  return (
    <div ref={root} id={rootId} data-ui="context">
      {children}
      <Button
        variant="secondary"
        data-context-trigger=""
        aria-haspopup="menu"
        aria-expanded="false"
        aria-controls={id}
      >
        {trigger}
      </Button>
      <div role="menu" id={id} aria-label={label} popover="manual" data-part="surface">
        {items.map((item) => {
          const content = (
            <>
              {item.icon}
              {item.label}
              {item.shortcut && <kbd data-part="shortcut">{item.shortcut}</kbd>}
            </>
          );
          return (
            <Fragment key={item.value}>
              {item.separator && <div role="separator" />}
              {item.href && !item.disabled ? (
                <a
                  href={item.href}
                  role="menuitem"
                  tabIndex={-1}
                  data-value={item.value}
                  data-tone={item.tone}
                >
                  {content}
                </a>
              ) : (
                <button
                  type="button"
                  role={
                    item.kind === 'checkbox'
                      ? 'menuitemcheckbox'
                      : item.kind === 'radio'
                        ? 'menuitemradio'
                        : 'menuitem'
                  }
                  aria-checked={item.kind ? Boolean(item.checked) : undefined}
                  tabIndex={-1}
                  disabled={item.disabled}
                  data-value={item.value}
                  data-tone={item.tone}
                >
                  {content}
                </button>
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
export type OverlayPosition = 'top' | 'bottom' | 'left' | 'right';
export type PopoverProps = ComponentPropsWithoutRef<'div'> & {
  trigger: ReactNode;
  label?: string;
  position?: OverlayPosition;
  hover?: boolean;
  gap?: number;
};
export function Popover({
  trigger,
  label,
  children,
  position,
  hover,
  gap,
  ...props
}: PopoverProps) {
  const generatedId = useId();
  const id = props.id ? props.id + '-panel' : generatedId;
  const root = useBehavior<HTMLDivElement>(popoverBehaviors);
  return (
    <div
      ref={root}
      {...props}
      data-ui="popover"
      data-position={position}
      data-hover={hover || undefined}
      data-gap={gap}
    >
      <Button variant="secondary" popoverTarget={id}>
        {trigger}
      </Button>
      <div id={id} popover="auto" role="group" aria-label={label} data-part="surface">
        {children}
      </div>
    </div>
  );
}
export interface TooltipProps {
  /** Set this for stable markup. The id of the hint is derived from it. */
  id?: string;
  content: ReactNode;
  position?: OverlayPosition;
  activatable?: boolean;
  children: ReactElement<{
    'aria-describedby'?: string;
    interestfor?: string;
    popoverTarget?: string;
    popoverTargetAction?: 'show';
    'aria-expanded'?: boolean;
  }>;
}
export function Tooltip({ id: rootId, content, children, position, activatable }: TooltipProps) {
  const generatedId = useId();
  const id = rootId ? rootId + '-hint' : generatedId;
  const root = useBehavior<HTMLSpanElement>(tooltipBehaviors);
  return (
    <span ref={root} id={rootId} data-ui="tooltip" data-position={position}>
      {cloneElement(children, {
        interestfor: id,
        ...(activatable
          ? { popoverTarget: id, popoverTargetAction: 'show' as const, 'aria-expanded': false }
          : {}),
        'aria-describedby': [children.props['aria-describedby'], id].filter(Boolean).join(' '),
      })}
      <span role="tooltip" popover="hint" id={id}>
        {content}
      </span>
    </span>
  );
}
