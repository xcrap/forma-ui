'use client';

import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentPropsWithRef,
  type ElementType,
  type ReactNode,
} from 'react';
import {
  accordionBehaviors,
  dialogBehaviors,
  dropdownBehaviors,
  tabsBehaviors,
  toastBehaviors,
} from 'formafui/behaviors';
import type { NotifyTone } from 'formafui/toast';
import { atOnce } from './at-once.js';
import { MenuItems, type ActionItem, type MenuParts } from './menu-items.js';
import { styleOptions } from './essentials/options.js';
import { Icon } from './essentials.js';
import { keyed } from './keyed.js';
import { join, type PartProps, type Parts } from './parts.js';
import { Button, type ButtonProps, type ComponentSize, type Tone } from './primitives.js';
import { useBehavior } from './use-behavior.js';
import { useOpenState, type OpenStateProps } from './use-open-state.js';
import { useWords } from './words.js';

export type { ActionItem } from './menu-items.js';
export type { OpenChangeDetails, OpenStateProps } from './use-open-state.js';

export interface TabItem<Value extends string = string> {
  value: Value;
  label: ReactNode;
  content: ReactNode;
  icon?: ReactNode;
  /** A number after the label. */
  count?: ReactNode;
  /** Show a cross, and let Delete close the tab. The app removes the item in `onClose`. */
  closable?: boolean | undefined;
  disabled?: boolean | undefined;
  /** Attributes for this tab alone, such as `data-testid`. */
  props?: PartProps<'button'> | undefined;
}

type TabsLook = {
  /** The track is the default. */
  appearance?: 'underline' | 'pills' | undefined;
  size?: ComponentSize | undefined;
  tone?: Tone | undefined;
  /** Tabs share the width of the container. */
  fullWidth?: boolean | undefined;
};
const tabsLook = ({ appearance, size, tone, fullWidth }: TabsLook) =>
  styleOptions({ appearance, size, tone, 'full-width': fullWidth });

const TabLabel = ({ icon, label, count }: Pick<TabItem, 'icon' | 'label' | 'count'>) => (
  <>
    {icon}
    {label}
    {count != null && <span data-part="count">{count}</span>}
  </>
);

export type TabsProps<Value extends string = string> = Omit<
  ComponentPropsWithRef<'div'>,
  'children' | 'defaultValue'
> & {
  items: readonly TabItem<Value>[];
  value?: Value | undefined;
  orientation?: 'horizontal' | 'vertical' | undefined;
  label: string;
  defaultValue?: Value | undefined;
  onValueChange?: ((value: Value) => void) | undefined;
  /** Receives the value of the tab to close. Remove its item, and the one beside it opens. */
  onClose?: ((value: Value) => void) | undefined;
  /** `manual` waits for Enter or Space after the arrow keys, for panels that load. */
  activation?: 'automatic' | 'manual' | undefined;
  /** Mount all panels by default, keep each after its first visit, or mount only the active one. */
  mount?: 'always' | 'lazy' | 'active' | undefined;
  /** Hide the tab list while another control chooses the panel through `value`. */
  hideList?: boolean | undefined;
  /** `list` holds the tabs. */
  parts?: Parts<{ list: 'div'; tab: 'button'; panel: 'div' }> | undefined;
} & TabsLook;

// Each panel remembers its own visit. Moving it keeps that state and removing it clears it.
function TabContent({
  active,
  mount,
  children,
}: {
  active: boolean;
  mount: TabsProps['mount'];
  children: ReactNode;
}) {
  const [visited, setVisited] = useState(mount === 'lazy' && active);
  const keep = mount === 'lazy' && (active || visited);
  if (keep !== visited) setVisited(keep);
  return active || mount === 'always' || keep ? children : null;
}

export function Tabs<Value extends string = string>({
  items,
  label,
  value,
  orientation,
  defaultValue,
  onValueChange,
  onClose,
  activation,
  mount = 'always',
  hideList,
  appearance,
  size,
  tone,
  fullWidth,
  parts,
  ref,
  ...props
}: TabsProps<Value>) {
  const generatedId = useId();
  const prefix = props.id ?? generatedId;
  const root = useBehavior<HTMLDivElement>(tabsBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  const [selection, setSelection] = useState(defaultValue);
  // By place among the tabs that ever were, so closing one gives no other a new id.
  const [known] = useState(() => new Map<string, number>());
  const idOf = (part: string, { value }: TabItem) => {
    if (!known.has(value)) known.set(value, known.size);
    return `${prefix}-${part}-${known.get(value)}`;
  };
  const active =
    items.find((item) => item.value === (value ?? selection) && !item.disabled) ??
    items.find((item) => !item.disabled);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    function onChange(event: Event) {
      if (event.target !== element) return;
      const { value } = (event as CustomEvent<{ value: Value }>).detail;
      setSelection(value);
      onValueChange?.(value);
    }
    function beforeChange(event: Event) {
      if (event.target !== element || value === undefined) return;
      event.preventDefault();
      onValueChange?.((event as CustomEvent<{ value: Value }>).detail.value);
    }
    function close(event: Event) {
      if (event.target !== element) return;
      event.preventDefault();
      // The tab is gone before the next press, so that one cannot meet it again.
      atOnce(() => onClose?.((event as CustomEvent<{ value: Value }>).detail.value));
    }
    element.addEventListener('fui:tab-close', close);
    element.addEventListener('fui:before-tab-change', beforeChange);
    element.addEventListener('fui:tab-change', onChange);
    return () => {
      element.removeEventListener('fui:tab-close', close);
      element.removeEventListener('fui:before-tab-change', beforeChange);
      element.removeEventListener('fui:tab-change', onChange);
    };
  }, [root, onValueChange, onClose, value]);
  // Also after a choice that the script made: React then writes a plain `hidden` on the old panel.
  useEffect(() => {
    root.current?.dispatchEvent(new Event('fui:refresh'));
  }, [root, active?.value, orientation, hideList]);

  return (
    <div
      {...props}
      {...tabsLook({ appearance, size, tone, fullWidth })}
      {...styleOptions({ activation })}
      data-fui="tabs"
      ref={root}
    >
      <div
        {...parts?.list}
        role="tablist"
        aria-label={label}
        aria-orientation={hideList ? undefined : orientation}
        hidden={hideList || parts?.list?.hidden}
      >
        {items.map((item) => (
          <button
            {...join(parts?.tab, item.props)}
            key={item.value}
            type="button"
            role="tab"
            id={idOf('tab', item)}
            aria-controls={idOf('panel', item)}
            aria-keyshortcuts={item.closable ? 'Delete' : undefined}
            aria-selected={item === active}
            tabIndex={item === active ? 0 : -1}
            data-value={item.value}
            disabled={item.disabled}
          >
            <TabLabel {...item} />
            {item.closable && (
              <span data-part="close" aria-hidden="true">
                <Icon name="x" />
              </span>
            )}
          </button>
        ))}
      </div>
      {items.map((item) => (
        <div
          {...parts?.panel}
          key={item.value}
          role={hideList ? 'region' : 'tabpanel'}
          id={idOf('panel', item)}
          aria-labelledby={idOf('tab', item)}
          tabIndex={0}
          hidden={item !== active}
        >
          <TabContent active={item === active} mount={mount}>
            {item.content}
          </TabContent>
        </div>
      ))}
    </div>
  );
}

export type TabLinksProps = Omit<ComponentPropsWithRef<'nav'>, 'children'> & {
  /** Names the navigation. */
  label: string;
  items: readonly (Pick<TabItem, 'icon' | 'label' | 'count'> & {
    href: string;
    /** This is the page in view. */
    current?: boolean | undefined;
  })[];
  /** The link component of your router. */
  linkAs?: ElementType | undefined;
} & TabsLook;

/** Links that look like Tabs, for views with an address of their own. */
export function TabLinks({
  label,
  items,
  appearance,
  size,
  tone,
  fullWidth,
  linkAs: Link = 'a',
  ref,
  ...props
}: TabLinksProps) {
  const root = useBehavior<HTMLElement>(tabsBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <nav
      aria-label={label}
      {...props}
      {...tabsLook({ appearance, size, tone, fullWidth })}
      data-fui="tabs"
      ref={root}
    >
      {keyed(items, ({ href }) => href).map(({ item, key }) => (
        <Link key={key} href={item.href} aria-current={item.current ? 'page' : undefined}>
          <TabLabel {...item} />
        </Link>
      ))}
    </nav>
  );
}

export interface AccordionItem {
  value: string;
  title: ReactNode;
  content: ReactNode;
  /** A sign before the title. */
  icon?: ReactNode;
  /** A second, quieter line under the title. */
  description?: ReactNode;
  /** Shows the title and cannot be opened. */
  disabled?: boolean | undefined;
  /** Attributes for this section alone, such as `data-testid`. */
  props?: PartProps<'details'> | undefined;
}

export type AccordionProps = Omit<
  ComponentPropsWithRef<'div'>,
  'children' | 'defaultValue' | 'value'
> & {
  items: readonly AccordionItem[];
  /** What is open now. With it, nothing opens until this value changes. */
  value?: string | readonly string[] | undefined;
  /** What is open at the start. */
  defaultValue?: string | readonly string[] | undefined;
  /** Receives the values of all open sections. */
  onValueChange?: ((values: string[]) => void) | undefined;
  /** Opening one section closes the others. */
  exclusive?: boolean | undefined;
  size?: ComponentSize | undefined;
  /** One frame around all sections, or a filled ground. */
  appearance?: 'outline' | 'soft' | undefined;
  /** With an appearance, each section gets a frame of its own. */
  layout?: 'joined' | 'separate' | undefined;
  indicator?: 'chevron' | 'plus' | 'none' | undefined;
  indicatorPosition?: 'leading' | 'trailing' | undefined;
  /** `item` is every section, and `content` what it shows. */
  parts?: Parts<{ item: 'details'; summary: 'summary'; content: 'div' }> | undefined;
};

const openIn = (value: AccordionProps['value']) =>
  value === undefined || value === '' ? [] : typeof value === 'string' ? [value] : [...value];

export function Accordion({
  items,
  exclusive = false,
  value,
  defaultValue,
  onValueChange,
  size,
  appearance,
  layout,
  indicator,
  indicatorPosition,
  parts,
  ref,
  ...props
}: AccordionProps) {
  const generatedId = useId();
  const group = props.id ? props.id + '-group' : generatedId;
  const root = useBehavior<HTMLDivElement>(accordionBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  const [initial] = useState(() => openIn(defaultValue));
  const [round, recheck] = useReducer((count: number) => count + 1, 0);
  const controlled = value !== undefined;
  const open = openIn(value ?? initial);
  const wanted = open.join('\n');
  const known = useRef(wanted);
  // Before the browser tells that a section has opened, which can be sooner than an effect.
  useLayoutEffect(() => {
    if (controlled) known.current = wanted;
  }, [controlled, wanted]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    function listen(event: Event) {
      if (event.target !== element) return;
      const { values } = (event as CustomEvent<{ values: string[] }>).detail;
      if (event.type === 'fui:before-accordion-change') {
        if (!controlled) return;
        event.preventDefault();
        // Before the next press, which goes on from these.
        return atOnce(() => onValueChange?.(values));
      }
      // Closing one section and opening another is one change.
      const now = values.join('\n');
      if (now === known.current) return;
      if (!controlled) known.current = now;
      onValueChange?.(values);
      // The browser opened it, to show a word that someone searched for.
      if (controlled) recheck();
    }
    element.addEventListener('fui:before-accordion-change', listen);
    element.addEventListener('fui:accordion-change', listen);
    return () => {
      element.removeEventListener('fui:before-accordion-change', listen);
      element.removeEventListener('fui:accordion-change', listen);
    };
  }, [root, controlled, onValueChange]);
  useEffect(() => {
    if (!controlled) return;
    const values = wanted.split('\n');
    for (const item of root.current?.querySelectorAll<HTMLDetailsElement>(':scope > details') ?? [])
      item.open = values.includes(item.dataset.value!);
  }, [root, controlled, wanted, round]);

  return (
    <div
      {...props}
      {...styleOptions({
        size,
        appearance,
        layout: layout === 'joined' ? undefined : layout,
        indicator: indicator === 'chevron' ? undefined : indicator,
        'indicator-position': indicatorPosition === 'trailing' ? undefined : indicatorPosition,
      })}
      data-fui="accordion"
      ref={root}
    >
      {items.map((item) => (
        <details
          {...join(parts?.item, item.props)}
          key={item.value}
          name={exclusive ? group : undefined}
          open={open.includes(item.value)}
          data-value={item.value}
          {...styleOptions({ disabled: item.disabled })}
        >
          <summary
            {...parts?.summary}
            {...(item.disabled && { 'aria-disabled': true, tabIndex: -1 })}
          >
            {item.icon != null && (
              <span data-part="icon" aria-hidden="true">
                {item.icon}
              </span>
            )}
            {item.description == null ? (
              item.title
            ) : (
              <span>
                {item.title}
                <small data-part="description">{item.description}</small>
              </span>
            )}
          </summary>
          <div {...parts?.content}>{item.content}</div>
        </details>
      ))}
    </div>
  );
}

export type DialogProps = Omit<ComponentPropsWithRef<'dialog'>, 'open' | 'title'> &
  OpenStateProps & {
    title: ReactNode;
    /** One line under the title. It is read out with the title when the dialog opens. */
    description?: ReactNode;
    /** The label of a button that opens it. Leave it out and use `open` to open it from elsewhere. */
    trigger?: ReactNode;
    triggerProps?: Omit<ButtonProps, 'children' | 'type'> | undefined;
    closeLabel?: string | undefined;
    /** The close button in the corner. Leave it out only if another control closes the dialog. */
    dismissButton?: boolean | undefined;
    /** The width, or the height of a sheet that comes from the top or the bottom. */
    size?: ComponentSize | undefined;
    /** A sheet slides in from one side and keeps its actions in view. `full` takes the window. */
    layout?: 'center' | 'sheet' | 'full' | undefined;
    /** The edge a sheet belongs to. The default is the end of the reading direction. */
    side?: 'start' | 'end' | 'top' | 'bottom' | undefined;
    /**
     * Close on a click outside, and when a finger pushes a sheet back over its edge. Turn it off
     * when the dialog holds unsaved input.
     */
    dismissible?: boolean | undefined;
    /**
     * `group` is around the dialog and its trigger. The `children` of `dismiss` replace the cross.
     */
    parts?:
      | Parts<{ group: 'div'; title: 'h1'; description: 'p'; dismiss: 'button' }, 'dismiss'>
      | undefined;
  };

export function Dialog({
  title,
  description,
  trigger,
  triggerProps,
  children,
  id,
  ref,
  closeLabel,
  dismissButton = true,
  size,
  layout,
  side,
  dismissible = true,
  parts,
  open,
  defaultOpen,
  onOpenChange,
  ...props
}: DialogProps) {
  const generatedId = useId();
  const dialogId = id ?? generatedId;
  const say = useWords('dialog');
  const titleId = `${dialogId}-title`;
  const root = useBehavior<HTMLDivElement>(dialogBehaviors);
  const dialog = useRef<HTMLDialogElement>(null);
  useImperativeHandle(ref, () => dialog.current!, []);
  useImperativeHandle(parts?.group?.ref, () => root.current!, [root]);
  useOpenState(dialog, { open, defaultOpen, onOpenChange });
  return (
    <div
      {...parts?.group}
      data-fui="dialog-group"
      data-trigger={trigger == null ? 'none' : undefined}
      ref={root}
    >
      {trigger != null && (
        <Button {...triggerProps} type="button" data-dialog-open={dialogId}>
          {trigger}
        </Button>
      )}
      <dialog
        {...styleOptions({
          size,
          layout: layout === 'center' ? undefined : layout,
          side: layout === 'sheet' ? side : undefined,
        })}
        {...{ closedby: dismissible ? 'any' : 'closerequest' }}
        aria-describedby={description != null ? dialogId + '-description' : undefined}
        {...props}
        ref={dialog}
        id={dialogId}
        data-fui="dialog"
        aria-labelledby={titleId}
      >
        <h1 {...parts?.title} id={titleId}>
          {title}
        </h1>
        {description != null && (
          <p {...parts?.description} id={dialogId + '-description'}>
            {description}
          </p>
        )}
        {children}
        {dismissButton && (
          <DialogClose
            variant="ghost"
            {...parts?.dismiss}
            data-part="dismiss"
            aria-label={closeLabel ?? say('closeLabel')}
          >
            {parts?.dismiss?.children ?? <span aria-hidden="true">×</span>}
          </DialogClose>
        )}
      </dialog>
    </div>
  );
}

/** The part between the title and the actions. It scrolls while those stay where they are. */
export function DialogBody(props: ComponentPropsWithRef<'div'>) {
  return <div {...props} data-part="body" />;
}

/** The actions, on a ground of their own at the end of the dialog. */
export function DialogFooter(props: ComponentPropsWithRef<'div'>) {
  return <div {...props} data-part="footer" />;
}

export function DialogClose(props: Omit<ButtonProps, 'type'>) {
  return <Button {...props} type="button" data-dialog-close="" />;
}

export type DropdownProps = Omit<ComponentPropsWithRef<'div'>, 'title' | 'onSelect'> &
  OpenStateProps & {
    /** The label of the button. Leave it out and use `open` to open the panel from elsewhere. */
    label?: ReactNode;
    /** Set `data-indicator` to `none` for a button without the chevron. */
    triggerProps?:
      | (Omit<ButtonProps, 'children' | 'type' | 'popoverTarget'> & {
          'data-indicator'?: 'none' | undefined;
        })
      | undefined;
    /** Render a menu with arrow keys and typeahead instead of `children`. */
    items?: readonly ActionItem[] | undefined;
    /** Receives the value of the chosen item, after the menu has closed. */
    onSelect?: ((value: string) => void) | undefined;
    /** Names a menu that has no trigger to take its name from. */
    menuLabel?: string | undefined;
    /** The size of the rows, and of the button unless `triggerProps` says otherwise. */
    size?: ComponentSize | undefined;
    /** `end` lines the panel up with the end of the button. */
    align?: 'start' | 'end' | undefined;
    /** The link component of your router, for rows with an `href`. */
    linkAs?: ElementType | undefined;
    parts?: Parts<MenuParts & { panel: 'div' }> | undefined;
  };

export function Dropdown({
  label,
  children,
  triggerProps,
  items,
  onSelect,
  menuLabel,
  size,
  align,
  linkAs,
  parts,
  open,
  defaultOpen,
  onOpenChange,
  ref,
  ...props
}: DropdownProps) {
  const generatedId = useId();
  const panelId = props.id ? props.id + '-panel' : generatedId;
  const triggerId = triggerProps?.id ?? (items && panelId + '-trigger');
  const root = useBehavior<HTMLDivElement>(dropdownBehaviors, {
    event: 'fui:dropdown-select',
    onEvent: (event) => onSelect?.(event.detail.value),
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  useOpenState(root, { open, defaultOpen, onOpenChange });
  return (
    <div {...props} {...styleOptions({ size, align })} data-fui="dropdown" ref={root}>
      {label != null && (
        <Button
          size={size}
          {...triggerProps}
          id={triggerId}
          type="button"
          popoverTarget={panelId}
          aria-haspopup={items && 'menu'}
        >
          {label}
        </Button>
      )}
      <div
        {...parts?.panel}
        id={panelId}
        // The browser closes an auto popover on its own, which would overrule `open`.
        popover={open === undefined ? 'auto' : 'manual'}
        data-part="panel"
        {...(items && {
          role: 'menu',
          'aria-label': menuLabel,
          'aria-labelledby': menuLabel || label == null ? undefined : triggerId,
        })}
      >
        {items ? <MenuItems id={panelId} items={items} parts={parts} linkAs={linkAs} /> : children}
      </div>
    </div>
  );
}

export type ToastRegionProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  position?: 'top' | 'top-start' | 'top-end' | 'bottom' | 'bottom-start' | 'bottom-end' | undefined;
  /** Lay the messages on a pile that opens while a pointer or the focus is on it. */
  stack?: boolean | undefined;
  /** How many messages show at once. The default is 3. */
  limit?: number | undefined;
  /** `solid` is ink, or the full color of a message with a tone. */
  appearance?: 'outline' | 'solid' | undefined;
  /**
   * Messages that the page already has when it is rendered, such as “Saved” after a redirect, each
   * as `<div data-fui="toast">`. They are plain HTML, so what their buttons and links do is up to
   * the browser. For anything else call `notify()`.
   */
  children?: ReactNode;
};

/** React looks at nothing inside an element with this, and never writes into it again. */
const unwatched = { __html: '' };
const never = () => () => {};

export function ToastRegion({
  position,
  stack,
  limit,
  appearance,
  children,
  ref,
  ...props
}: ToastRegionProps) {
  const region = useBehavior<HTMLDivElement>(toastBehaviors);
  useImperativeHandle(ref, () => region.current!, [region]);
  const source = useRef<HTMLTemplateElement>(null);
  const isTaken = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const [wasWritten] = useState(!isTaken);
  // The messages of the page that have been dealt with, and what they said.
  const [known, setKnown] = useState<ReactNode>();
  const said = useRef<string[] | undefined>(undefined);
  const hasNews = isTaken && children !== known && Boolean(children);
  // Before the effects of the page, because a message in one comes together with this region.
  useLayoutEffect(() => {
    if (wasWritten) return;
    const element = region.current!;
    element.setAttribute('data-new', '');
    const timer = setTimeout(() => element.removeAttribute('data-new'), 500);
    return () => clearTimeout(timer);
  }, [region, wasWritten]);
  // The messages belong to notify(), which moves them and takes them away. So React makes its own
  // somewhere else, for as long as it takes to put a copy of each new one into the region.
  useLayoutEffect(() => {
    if (!isTaken || (children && !hasNews)) return;
    const messages = Array.from(source.current?.children ?? []);
    const now = messages.map(({ outerHTML }) => outerHTML);
    // Those of the server are in the region already.
    const before = said.current ?? (wasWritten ? now : []);
    said.current = now;
    const news = messages.filter(({ outerHTML }) => !before.includes(outerHTML));
    region.current!.append(...news.map((message) => message.cloneNode(true)));
    setKnown(children);
  }, [region, isTaken, wasWritten, children, hasNews]);
  return (
    <>
      <div
        {...props}
        {...styleOptions({ position, stack, limit, appearance })}
        ref={region}
        data-fui="toast-region"
        role="status"
        aria-atomic="true"
        {...(typeof document === 'undefined'
          ? { children }
          : { dangerouslySetInnerHTML: unwatched, suppressHydrationWarning: true })}
      />
      {hasNews && <template ref={source}>{children}</template>}
    </>
  );
}

export function ToastTrigger({
  targetId,
  message,
  tone,
  description,
  duration,
  action,
  actionHref,
  actionTarget,
  onAction,
  children,
  ref,
  ...props
}: Omit<ButtonProps, 'tone'> & {
  targetId: string;
  message: string;
  tone?: NotifyTone | undefined;
  description?: string | undefined;
  /** Milliseconds on screen: 5000, or 20000 with an action. Zero keeps it until it is dismissed. */
  duration?: number | undefined;
  /** The label of a button in the message, such as “Undo”. */
  action?: string | undefined;
  /** Makes it a link, such as “View”. */
  actionHref?: string | undefined;
  /** `_blank` opens that link in a new tab. */
  actionTarget?: string | undefined;
  /** Called when that button is pressed. Prevent the default to keep the message. */
  onAction?: ((event: Event) => void) | undefined;
}) {
  const button = useBehavior<HTMLButtonElement>(toastBehaviors);
  useImperativeHandle(ref, () => button.current!, [button]);
  const latest = useRef(onAction);
  const [act] = useState(() => (event: Event) => latest.current?.(event));
  useEffect(() => {
    latest.current = onAction;
  });
  useEffect(() => {
    // For good. “Undo” is there to be pressed after the row has gone, and this button with it.
    button.current?.addEventListener('fui:toast-action', act);
  }, [button, act]);
  return (
    <Button
      {...props}
      ref={button}
      data-toast-target={targetId}
      data-message={message}
      data-tone={tone}
      data-description={description}
      data-duration={duration}
      data-action={action}
      data-action-href={actionHref}
      data-action-target={actionTarget}
    >
      {children}
    </Button>
  );
}
