'use client';
import {
  commandBehaviors,
  contextBehaviors,
  popoverBehaviors,
  tooltipBehaviors,
  type ContextAbout,
} from 'formafui/behaviors';
import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  type ComponentPropsWithRef,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from 'react';
import { awaitedChild } from '../awaited-child.js';
import { Icon } from '../essentials.js';
import { styleOptions } from '../essentials/options.js';
import { hasRows, MenuItems, type ActionItem, type MenuParts } from '../menu-items.js';
import { join, type Parts } from '../parts.js';
import { Button, type ButtonProps, type ComponentSize } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';
import { useEvents } from '../use-events.js';
import { useOpenState, type OpenChangeDetails, type OpenStateProps } from '../use-open-state.js';
import { useWords } from '../words.js';

export type { ActionItem } from '../menu-items.js';
export type { OpenChangeDetails, OpenStateProps } from '../use-open-state.js';
export type { ContextAbout } from 'formafui/behaviors';

export type CommandPaletteProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'onSelect'> &
  OpenStateProps & {
    /** The label of a button that opens it. Leave it out when a shortcut or `open` does. */
    trigger?: ReactNode;
    label: string;
    /**
     * Rows with `items` of their own open those as the next page. The `icon` of a row can also be an
     * `<Avatar>`, a `<Progress layout="ring">`, or a `<Badge dot>` without words.
     */
    items: readonly ActionItem[];
    shortcut?: string | undefined;
    inline?: boolean | undefined;
    /** `frameless` leaves out the border and shadow, for a list inside a menu or a card. */
    appearance?: 'frameless' | undefined;
    size?: ComponentSize | undefined;
    onSelect?: ((value: string) => void) | undefined;
    /** Receives what is typed, to fetch rows from a server. */
    onQueryChange?: ((query: string) => void) | undefined;
    /** Set it to false when `items` are the results of a search already. */
    filter?: boolean | undefined;
    /** Say that rows are on their way. */
    loading?: boolean | undefined;
    placeholder?: string | undefined;
    emptyText?: string | undefined;
    backLabel?: string | undefined;
    /** What to print under the results. A dialog shows the keys by default; null leaves it out. */
    hints?: ReactNode;
    /** The link component of your router, for rows with an `href`. */
    linkAs?: ElementType | undefined;
    parts?:
      | Parts<{
          dialog: 'dialog';
          search: 'div';
          input: 'input';
          close: 'button';
          actions: 'div';
          'group-title': 'strong';
          row: 'button';
          leading: 'span';
          trailing: 'span';
          shortcut: 'kbd';
          empty: 'p';
          hints: 'div';
        }>
      | undefined;
  };
const paletteKeys = (move: string, choose: string) => (
  <>
    <span>
      <kbd>↑</kbd>
      <kbd>↓</kbd>
      {move}
    </span>
    <span>
      <kbd>↵</kbd>
      {choose}
    </span>
  </>
);
type CommandGroup = { page?: string | undefined; title: ReactNode; rows: ActionItem[] };
/** The rows by page and group. A page without groups takes its title from the row that opens it. */
function pagesOf(items: readonly ActionItem[], opener?: ActionItem): CommandGroup[] {
  const groups = Array.from(new Set(items.map((item) => item.group ?? '')));
  return [
    ...groups.map((group) => ({
      page: opener?.value,
      title: group || opener?.label,
      rows: items.filter((item) => (item.group ?? '') === group),
    })),
    ...items.filter(hasRows).flatMap((item) => pagesOf(item.items!, item)),
  ];
}
/** An icon stands by itself. Anything else before a name gets the place of one. */
const leadingOf = (icon: ReactNode, props?: ComponentPropsWithRef<'span'>) =>
  icon == null || (isValidElement(icon) && icon.type === Icon) ? (
    icon
  ) : (
    <span aria-hidden="true" {...props} data-part="leading">
      {icon}
    </span>
  );
export function CommandPalette({
  trigger,
  label,
  items,
  shortcut,
  inline,
  appearance,
  size,
  onSelect,
  onQueryChange,
  filter = true,
  loading,
  placeholder,
  emptyText,
  backLabel,
  hints,
  linkAs: Link = 'a',
  parts,
  open,
  defaultOpen,
  onOpenChange,
  ref,
  ...props
}: CommandPaletteProps) {
  const presentation = inline ? 'inline' : 'dialog';
  const say = useWords('command');
  if (hints === undefined && !inline) hints = paletteKeys(say('moveHint'), say('chooseHint'));
  const root = useBehavior<HTMLDivElement>(commandBehaviors, {
    event: 'fui:command',
    onEvent: (event) => onSelect?.(event.detail.value),
    structure: presentation,
  });
  const dialog = useRef<HTMLDialogElement>(null);
  useImperativeHandle(ref, () => root.current!, [root, presentation]);
  useImperativeHandle(parts?.dialog?.ref, () => dialog.current!, [presentation]);
  useOpenState(dialog, { open, defaultOpen, onOpenChange }, presentation);
  const generatedId = useId();
  const id = props.id ? props.id + '-dialog' : generatedId;
  useEffect(() => {
    const element = root.current;
    const typed = (event: Event) =>
      onQueryChange?.((event as CustomEvent<{ query: string }>).detail.query);
    element?.addEventListener('fui:command-query', typed);
    return () => element?.removeEventListener('fui:command-query', typed);
  }, [root, onQueryChange, presentation]);
  const pages = pagesOf(items);
  const pane = (
    <>
      <div {...parts?.search} data-part="search">
        {pages.length > 1 && (
          <Button
            size="sm"
            variant="ghost"
            iconOnly
            hidden
            data-command-back=""
            aria-label={backLabel ?? say('backLabel')}
          >
            <Icon name="chevron-left" />
          </Button>
        )}
        <input
          {...parts?.input}
          type="search"
          data-fui="input"
          aria-label={label}
          placeholder={placeholder ?? say('placeholder')}
        />
        {!inline && (
          <Button
            size="sm"
            variant="ghost"
            {...parts?.close}
            data-command-close=""
            aria-label={say('closeLabel')}
          >
            Esc
          </Button>
        )}
      </div>
      <div {...parts?.actions} data-part="actions">
        {pages.map(({ page, title, rows }) => (
          <div data-command-group="" data-page={page} key={(page ?? '') + '/' + rows[0].group}>
            {title && (
              <strong {...parts?.['group-title']} data-part="group-title">
                {title}
              </strong>
            )}
            {rows.map((item) => {
              const opens = hasRows(item) ? item.value : undefined;
              const content = (
                <>
                  {leadingOf(item.icon, parts?.leading)}
                  {item.label}
                  {item.trailing != null && (
                    <>
                      {' '}
                      <span {...parts?.trailing} data-part="trailing">
                        {item.trailing}
                      </span>
                    </>
                  )}
                  {item.shortcut && (
                    <kbd {...parts?.shortcut} data-part="shortcut">
                      {item.shortcut}
                    </kbd>
                  )}
                  {item.description && <small>{item.description}</small>}
                </>
              );
              const own = join(parts?.row, item.props);
              return item.href && !item.disabled ? (
                <Link
                  {...(own as ComponentPropsWithRef<'a'>)}
                  key={item.value}
                  href={item.href}
                  data-command={item.value}
                  data-keywords={item.keywords}
                  data-tone={item.tone}
                >
                  {content}
                </Link>
              ) : (
                <button
                  {...own}
                  type="button"
                  key={item.value}
                  disabled={item.disabled}
                  data-command={item.value}
                  data-opens={opens}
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
      <p {...parts?.empty} data-part="empty" hidden>
        {emptyText ?? say('emptyLabel')}
      </p>
      {hints != null && (
        <div {...parts?.hints} data-part="hints" aria-hidden="true">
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
      data-fui="command"
      data-trigger={!inline && trigger == null ? 'none' : undefined}
      {...styleOptions({ appearance, size, loading, filter: filter ? undefined : 'none' })}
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
          <dialog
            {...parts?.dialog}
            ref={dialog}
            id={id}
            aria-label={label}
            data-fui="dialog"
            {...{ closedby: 'any' }}
          >
            {pane}
          </dialog>
        </>
      )}
    </div>
  );
}
export type ContextMenuProps = Omit<ComponentPropsWithRef<'div'>, 'onSelect'> &
  Omit<OpenStateProps, 'onOpenChange'> & {
    /** The label of the menu button. Leave it out only when the actions are also elsewhere. */
    trigger?: ReactNode;
    label: string;
    items: readonly ActionItem[];
    /**
     * Receives the value of the chosen item, and what the menu was opened on: the element that was
     * pressed, and the value of the nearest `data-context-value` around it.
     */
    onSelect?: ((value: string, about: ContextAbout) => void) | undefined;
    /**
     * Called when it opens or closes, or asks to when `open` is set. The second argument says why,
     * and what the menu is about. Change `items` here.
     */
    onOpenChange?: ((open: boolean, details: OpenChangeDetails & ContextAbout) => void) | undefined;
    /** Open only on what has a `data-context-value`. The rest keeps the browser's own menu. */
    valuesOnly?: boolean | undefined;
    /** Leave the browser's own menu alone. The menu button is disabled too. */
    disabled?: boolean | undefined;
    /** The size of the rows and of the button. */
    size?: ComponentSize | undefined;
    triggerProps?: Omit<ButtonProps, 'children' | 'type'> | undefined;
    /** The link component of your router, for rows with an `href`. */
    linkAs?: ElementType | undefined;
    parts?: Parts<MenuParts & { surface: 'div' }> | undefined;
  };
export function ContextMenu({
  trigger,
  label,
  items,
  onSelect,
  valuesOnly,
  disabled,
  size,
  triggerProps,
  linkAs,
  parts,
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
    event: 'fui:context-select',
    onEvent({ detail: { value, target, context } }) {
      onSelect?.(value, { target, context });
    },
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  const about = useRef<ContextAbout>({});
  const note = ({ detail: { target, context } }: CustomEvent<ContextAbout>) => {
    about.current = { target, context };
  };
  // Before useOpenState, so that what the menu is about is known when it reports.
  useEvents(root, { 'fui:before-open-change': note, 'fui:open-change': note });
  useOpenState(root, {
    open,
    defaultOpen,
    onOpenChange:
      onOpenChange && ((next, details) => onOpenChange(next, { ...details, ...about.current })),
  });
  return (
    <div
      {...props}
      {...styleOptions({ size, 'values-only': valuesOnly, disabled })}
      ref={root}
      data-fui="context"
    >
      {children}
      {trigger != null && (
        <Button
          variant="secondary"
          size={size}
          disabled={disabled}
          {...triggerProps}
          data-context-trigger=""
          aria-haspopup="menu"
          aria-expanded="false"
          aria-controls={id}
        >
          {trigger}
        </Button>
      )}
      <div
        {...parts?.surface}
        role="menu"
        id={id}
        aria-label={label}
        popover="manual"
        data-part="surface"
      >
        <MenuItems id={id} items={items} parts={parts} linkAs={linkAs} />
      </div>
    </div>
  );
}
export type OverlayPosition = 'top' | 'bottom' | 'left' | 'right';
export type OverlayAlign = 'start' | 'center' | 'end';
export type OverlayPlacement = {
  /** The side it opens on. It takes the opposite one where there is no room. */
  position?: OverlayPosition | undefined;
  /** Which edge or middle of the trigger it lines up with. */
  align?: OverlayAlign | undefined;
  /** Pixels between it and the trigger. */
  gap?: number | undefined;
  /** Point at the trigger. A panel that has to scroll drops the arrow. */
  arrow?: boolean | undefined;
};
export type PopoverProps<Modal extends boolean = false> = ComponentPropsWithRef<'div'> &
  OpenStateProps &
  OverlayPlacement & {
    /** The label of the button. Leave it out and use `open` to open the panel from elsewhere. */
    trigger?: ReactNode;
    /** Use the button in `trigger` itself. It must pass its props to a button. */
    triggerAsChild?: boolean | undefined;
    triggerProps?: Omit<ButtonProps, 'children' | 'type' | 'popoverTarget'> | undefined;
    label?: string | undefined;
    size?: ComponentSize | undefined;
    /** As wide as the button that opens it. */
    width?: 'trigger' | undefined;
    /** Under 30rem of window, come from the bottom as a sheet. */
    narrow?: 'sheet' | undefined;
    hover?: boolean | undefined;
  } & (Modal extends true
    ? {
        /** Keep focus in the panel. Pressing outside closes it without activating the page. */
        modal: true;
        parts?: Parts<{ surface: 'dialog' }> | undefined;
      }
    : { modal?: false | undefined; parts?: Parts<{ surface: 'div' }> | undefined });
export function Popover({
  trigger,
  triggerAsChild,
  triggerProps,
  label,
  children,
  size,
  width,
  narrow,
  position,
  align,
  gap,
  arrow,
  hover,
  modal,
  parts,
  open,
  defaultOpen,
  onOpenChange,
  ref,
  ...props
}: PopoverProps<boolean>) {
  const generatedId = useId();
  const id = props.id ? props.id + '-panel' : generatedId;
  const structure = `${narrow} ${!!modal} ${!!triggerAsChild}`;
  const root = useBehavior<HTMLDivElement>(popoverBehaviors, { structure });
  useImperativeHandle(ref, () => root.current!, [root]);
  useOpenState(root, { open, defaultOpen, onOpenChange }, structure);
  const candidate = triggerAsChild && awaitedChild(trigger);
  const child = isValidElement<ButtonProps>(candidate) ? candidate : null;
  const button = join(child?.props, triggerProps);
  const triggerId = button?.id ?? id + '-trigger';
  const invoker = {
    ...button,
    type: 'button' as const,
    ...(modal
      ? {
          id: triggerId,
          command: 'show-modal',
          commandfor: id,
          'aria-haspopup': 'dialog' as const,
          'aria-controls': id,
          'aria-expanded': false,
        }
      : { popoverTarget: id }),
  };
  return (
    <div
      {...props}
      {...styleOptions({
        size,
        width,
        narrow,
        position,
        align,
        gap,
        arrow,
        hover: !modal && hover,
      })}
      ref={root}
      data-fui="popover"
    >
      {child
        ? cloneElement(child, invoker)
        : trigger != null && (
            <Button variant="secondary" {...invoker}>
              {trigger}
            </Button>
          )}
      {modal ? (
        <dialog
          aria-labelledby={!label && trigger != null ? triggerId : undefined}
          aria-label={label}
          {...parts?.surface}
          {...{ closedby: 'any' }}
          id={id}
          data-part="surface"
        >
          {children}
        </dialog>
      ) : (
        <div
          {...parts?.surface}
          id={id}
          // The browser closes an auto popover on its own, which would overrule `open`.
          popover={open === undefined ? 'auto' : 'manual'}
          role="group"
          aria-label={label}
          data-part="surface"
        >
          {children}
        </div>
      )}
    </div>
  );
}
export type TooltipProps = Omit<ComponentPropsWithRef<'span'>, 'children' | 'content'> &
  OverlayPlacement & {
    content: ReactNode;
    /** `lg` is for a definition or a sentence. */
    size?: 'lg' | undefined;
    /** `outline` has the colors of a menu. The default is dark on light and light on dark. */
    appearance?: 'solid' | 'outline' | undefined;
    /** Milliseconds before a pointer opens it. The default is 400. */
    openDelay?: number | undefined;
    activatable?: boolean | undefined;
    /** `surface` is the hint. */
    parts?: Parts<{ surface: 'span' }> | undefined;
    children: ReactElement<{
      'aria-describedby'?: string | undefined;
      interestfor?: string | undefined;
      popoverTarget?: string | undefined;
      popoverTargetAction?: 'show' | undefined;
      'aria-expanded'?: boolean | undefined;
    }>;
  };
export function Tooltip({
  content,
  children,
  size,
  appearance,
  position,
  align,
  gap,
  arrow,
  openDelay,
  activatable,
  parts,
  ref,
  ...props
}: TooltipProps) {
  const generatedId = useId();
  const id = props.id ? props.id + '-hint' : generatedId;
  const root = useBehavior<HTMLSpanElement>(tooltipBehaviors);
  const child = awaitedChild(children);
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <span
      {...props}
      {...styleOptions({ size, appearance, position, align, gap, arrow, 'open-delay': openDelay })}
      ref={root}
      data-fui="tooltip"
    >
      {cloneElement(child, {
        interestfor: id,
        ...(activatable
          ? { popoverTarget: id, popoverTargetAction: 'show' as const, 'aria-expanded': false }
          : {}),
        'aria-describedby': [child.props['aria-describedby'], id].filter(Boolean).join(' '),
      })}
      <span {...parts?.surface} role="tooltip" popover="hint" id={id}>
        {content}
      </span>
    </span>
  );
}
