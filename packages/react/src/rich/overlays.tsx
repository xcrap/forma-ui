'use client';
import {
  commandBehaviors,
  contextBehaviors,
  popoverBehaviors,
  tooltipBehaviors,
} from '@forma-ui/core/behaviors';
import {
  cloneElement,
  useId,
  useImperativeHandle,
  useRef,
  type ComponentPropsWithRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { MenuItems, type ActionItem } from '../menu-items.js';
import { Button, type ButtonProps } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';
import { useOpenState, type OpenStateProps } from '../use-open-state.js';

export type { ActionItem } from '../menu-items.js';
export type { OpenStateProps } from '../use-open-state.js';

export type CommandPaletteProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'onSelect'> &
  OpenStateProps & {
    /** The label of a button that opens it. Leave it out when a shortcut or `open` does. */
    trigger?: ReactNode;
    label: string;
    items: readonly ActionItem[];
    shortcut?: string;
    inline?: boolean;
    onSelect?: (value: string) => void;
    placeholder?: string;
    emptyText?: string;
    /** What to print under the results. A dialog shows the keys by default; null leaves it out. */
    hints?: ReactNode;
  };
const paletteKeys = (
  <>
    <span>
      <kbd>↑</kbd>
      <kbd>↓</kbd>
      Move
    </span>
    <span>
      <kbd>↵</kbd>
      Choose
    </span>
  </>
);
export function CommandPalette({
  trigger,
  label,
  items,
  shortcut,
  inline,
  onSelect,
  placeholder = 'Find a command…',
  emptyText = 'No matching commands',
  hints = inline ? null : paletteKeys,
  open,
  defaultOpen,
  onOpenChange,
  ref,
  ...props
}: CommandPaletteProps) {
  const presentation = inline ? 'inline' : 'dialog';
  const root = useBehavior<HTMLDivElement>(commandBehaviors, {
    event: 'ui:command',
    onEvent: (event) => onSelect?.(event.detail.value),
    structure: presentation,
  });
  const dialog = useRef<HTMLDialogElement>(null);
  useImperativeHandle(ref, () => root.current!, [root, presentation]);
  useOpenState(dialog, { open, defaultOpen, onOpenChange }, presentation);
  const generatedId = useId();
  const id = props.id ? props.id + '-dialog' : generatedId;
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
      {hints != null && (
        <div data-part="hints" aria-hidden="true">
          {hints}
        </div>
      )}
    </>
  );
  return (
    <div
      {...props}
      key={presentation}
      ref={root}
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
          {trigger != null && (
            <Button
              type="button"
              variant="secondary"
              aria-haspopup="dialog"
              aria-controls={id}
              data-command-open=""
            >
              {trigger}
            </Button>
          )}
          <dialog ref={dialog} id={id} aria-label={label} data-ui="dialog" {...{ closedby: 'any' }}>
            {pane}
          </dialog>
        </>
      )}
    </div>
  );
}
export type ContextMenuProps = Omit<ComponentPropsWithRef<'div'>, 'onSelect'> &
  OpenStateProps & {
    /** The label of the menu button. Leave it out only when the actions are also elsewhere. */
    trigger?: ReactNode;
    label: string;
    items: readonly ActionItem[];
    onSelect?: (value: string) => void;
  };
export function ContextMenu({
  trigger,
  label,
  items,
  onSelect,
  children,
  open,
  defaultOpen,
  onOpenChange,
  ref,
  ...props
}: ContextMenuProps) {
  const generatedId = useId();
  const id = props.id ? props.id + '-menu' : generatedId;
  const root = useBehavior<HTMLDivElement>(contextBehaviors, {
    event: 'ui:context-select',
    onEvent: (event) => onSelect?.(event.detail.value),
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  useOpenState(root, { open, defaultOpen, onOpenChange });
  return (
    <div {...props} ref={root} data-ui="context">
      {children}
      {trigger != null && (
        <Button
          variant="secondary"
          data-context-trigger=""
          aria-haspopup="menu"
          aria-expanded="false"
          aria-controls={id}
        >
          {trigger}
        </Button>
      )}
      <div role="menu" id={id} aria-label={label} popover="manual" data-part="surface">
        <MenuItems id={id} items={items} />
      </div>
    </div>
  );
}
export type OverlayPosition = 'top' | 'bottom' | 'left' | 'right';
export type PopoverProps = ComponentPropsWithRef<'div'> &
  OpenStateProps & {
    /** The label of the button. Leave it out and use `open` to open the panel from elsewhere. */
    trigger?: ReactNode;
    triggerProps?: Omit<ButtonProps, 'children' | 'type' | 'popoverTarget'>;
    label?: string;
    position?: OverlayPosition;
    hover?: boolean;
    gap?: number;
  };
export function Popover({
  trigger,
  triggerProps,
  label,
  children,
  position,
  hover,
  gap,
  open,
  defaultOpen,
  onOpenChange,
  ref,
  ...props
}: PopoverProps) {
  const generatedId = useId();
  const id = props.id ? props.id + '-panel' : generatedId;
  const root = useBehavior<HTMLDivElement>(popoverBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  useOpenState(root, { open, defaultOpen, onOpenChange });
  return (
    <div
      {...props}
      ref={root}
      data-ui="popover"
      data-position={position}
      data-hover={hover || undefined}
      data-gap={gap}
    >
      {trigger != null && (
        <Button variant="secondary" {...triggerProps} type="button" popoverTarget={id}>
          {trigger}
        </Button>
      )}
      <div
        id={id}
        // The browser closes an auto popover on its own, which would overrule `open`.
        popover={open === undefined ? 'auto' : 'manual'}
        role="group"
        aria-label={label}
        data-part="surface"
      >
        {children}
      </div>
    </div>
  );
}
export type TooltipProps = Omit<ComponentPropsWithRef<'span'>, 'children' | 'content'> & {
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
};
export function Tooltip({ content, children, position, activatable, ref, ...props }: TooltipProps) {
  const generatedId = useId();
  const id = props.id ? props.id + '-hint' : generatedId;
  const root = useBehavior<HTMLSpanElement>(tooltipBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <span {...props} ref={root} data-ui="tooltip" data-position={position}>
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
