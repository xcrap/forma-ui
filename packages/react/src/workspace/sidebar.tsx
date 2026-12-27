'use client';
import {
  useEffect,
  useId,
  useImperativeHandle,
  useState,
  type ToggleEvent,
  type ComponentPropsWithRef,
  type ElementType,
  type ReactNode,
} from 'react';
import { sidebarBehaviors } from 'formafui/behaviors';
import { styleOptions } from '../essentials/options.js';
import { Icon } from '../essentials.js';
import { keyed } from '../keyed.js';
import { join, type PartProps, type Parts } from '../parts.js';
import { Button, type ButtonProps, type ComponentSize } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';
import { useWords } from '../words.js';

export interface SidebarLink {
  label: ReactNode;
  href: string;
  icon?: ReactNode;
  /** A quiet number at the end of the row. */
  count?: ReactNode;
  /** Something that asks for attention. The icon rail keeps it as a dot. */
  badge?: ReactNode;
  /** A separate button beside the link, such as Edit category. */
  action?: ReactNode;
  items?: undefined;
  /** Attributes for this link alone, such as `target` or `data-testid`. */
  props?: PartProps<'a'> | undefined;
}
export interface SidebarSection {
  /** A section is known by these words: it stays as the person left it for as long as they do. */
  label: ReactNode;
  icon?: ReactNode;
  /** Links one level down, behind a native disclosure. */
  items: readonly SidebarLink[];
  /** Starts open. A section also opens when the current page moves into it. */
  defaultOpen?: boolean | undefined;
}
export type SidebarItem = SidebarLink | SidebarSection;
export interface SidebarGroup {
  label?: ReactNode;
  /** A button beside the group heading. */
  action?: ReactNode;
  /** Short label links can wrap as chips. Sections and actions keep their rows. */
  layout?: 'rows' | 'chips' | undefined;
  items: readonly SidebarItem[];
}

/** What a sidebar hands down to its rows. */
type RowParts = Parts<{
  link: 'a';
  action: 'div';
  section: 'details';
  label: 'span';
  count: 'span';
  badge: 'span';
}>;

export type SidebarProps = ComponentPropsWithRef<'div'> & {
  /** Names the navigation for assistive technology. */
  label: string;
  groups: readonly SidebarGroup[];
  /** The `href` of the current page. */
  current?: string | undefined;
  /**
   * Links that stay in view at the end of the panel, such as settings and help. The other groups
   * scroll.
   */
  endGroups?: readonly SidebarGroup[] | undefined;
  /**
   * Above the groups: a brand, or a menu that switches workspace. Icon buttons after it stand at the
   * end of its row. One of them can be a `SidebarTrigger`.
   */
  header?: ReactNode;
  /**
   * The row between the header and the groups that looks for things: a `Button`, or a
   * `CommandPalette` whose `trigger` it is. Give the button an icon, a `<span data-part="label">`
   * and a `Kbd`. The rail keeps its icon.
   */
  search?: ReactNode;
  /** Below the groups: usually the signed-in person. */
  footer?: ReactNode;
  /** The panel sits on the left in LTR by default. Choose end to put it on the right. */
  placement?: 'start' | 'end' | undefined;
  /** The bar over the content. Its toggle stays beside the panel. */
  bar?: ReactNode;
  /** `inset` lifts the content off the shell as a panel of its own. */
  variant?: 'flush' | 'inset' | undefined;
  size?: ComponentSize | undefined;
  /** `solid` fills the link of the page on screen with the accent color. */
  appearance?: 'solid' | undefined;
  /** Under this width of the shell the panel is a sheet: 40, 48, 64 or 80rem. */
  breakpoint?: 'sm' | 'md' | 'lg' | 'xl' | undefined;
  /** `page` lets the whole page scroll. The panel and the bar stay in view. */
  scroll?: 'content' | 'page' | undefined;
  /** `narrow` shows the bar only where the panel is a sheet. */
  barVisibility?: 'always' | 'narrow' | undefined;
  /** A name to keep the folded panel and the open sections under, in this browser. */
  remember?: string | undefined;
  /** What stays when it collapses: a rail of icons, or nothing. Use `hide` without icons. */
  collapseMode?: 'rail' | 'hide' | undefined;
  collapsed?: boolean | undefined;
  defaultCollapsed?: boolean | undefined;
  onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
  /** Reports the modal sheet that replaces the panel in a narrow shell. */
  onSheetChange?: ((open: boolean) => void) | undefined;
  toggleLabel?: string | undefined;
  closeLabel?: string | undefined;
  /** Your router's link component. It receives `href` and `aria-current`. */
  linkAs?: ElementType | undefined;
  /**
   * `section` holds links one level down. The `children` of `close` and `toggle` replace their icons.
   */
  parts?:
    | (RowParts &
        Parts<
          {
            panel: 'div';
            nav: 'nav';
            header: 'div';
            search: 'div';
            close: 'button';
            groups: 'div';
            group: 'div';
            chips: 'div';
            'group-label': 'p';
            footer: 'div';
            content: 'div';
            bar: 'div';
            toggle: 'button';
            body: 'div';
          },
          'close' | 'toggle'
        >)
    | undefined;
};

const nameOf = (item: SidebarItem) => (item.items ? item.label : item.href);

function LinkRow({
  link,
  chip,
  current,
  as: Link,
  parts,
}: {
  link: SidebarLink;
  chip?: boolean;
  current?: string | undefined;
  as: ElementType;
  parts?: RowParts | undefined;
}) {
  return (
    <>
      <Link
        {...join(parts?.link, link.props)}
        {...(chip && { 'data-fui': 'badge' })}
        href={link.href}
        aria-current={link.href === current ? 'page' : undefined}
      >
        {link.icon}
        <span {...parts?.label} data-part="label">
          {link.label}
        </span>
        {link.count != null && (
          <span {...parts?.count} data-part="count">
            {link.count}
          </span>
        )}
        {link.badge != null && (
          <span {...parts?.badge} data-part="badge">
            {link.badge}
          </span>
        )}
      </Link>
      {link.action != null && (
        <div {...parts?.action} data-part="action">
          {link.action}
        </div>
      )}
    </>
  );
}

function Section({
  section,
  current,
  as,
  parts,
}: {
  section: SidebarSection;
  current?: string | undefined;
  as: ElementType;
  parts?: RowParts | undefined;
}) {
  const holds = section.items.some((link) => link.href === current);
  const [open, setOpen] = useState(Boolean(section.defaultOpen) || holds);
  // Only the page moving in opens it. After that it stays as the person left it.
  const [held, setHeld] = useState(holds);
  if (held !== holds) {
    setHeld(holds);
    if (holds) setOpen(true);
  }
  return (
    <details
      {...join(parts?.section, {
        onToggle: (event: ToggleEvent<HTMLDetailsElement>) => setOpen(event.currentTarget.open),
      })}
      open={open}
    >
      <summary>
        {section.icon}
        <span {...parts?.label} data-part="label">
          {section.label}
        </span>
      </summary>
      <ul>
        {keyed(section.items, nameOf).map(({ item: link, key }) => (
          <li key={key}>
            <LinkRow link={link} current={current} as={as} parts={parts} />
          </li>
        ))}
      </ul>
    </details>
  );
}

function Groups({
  groups,
  pin,
  prefix,
  current,
  as,
  parts,
}: {
  groups: readonly SidebarGroup[];
  pin?: 'end' | undefined;
  /** Of the ids that name the lists. */
  prefix: string;
  current?: string | undefined;
  as: ElementType;
  parts?: SidebarProps['parts'] | undefined;
}) {
  return (
    <div {...parts?.groups} data-part="groups" data-pin={pin}>
      {keyed(groups, ({ label }) => label).map(({ item: group, key }, index) => {
        const chips =
          group.layout === 'chips' &&
          group.items.every((item) => !item.items && item.action == null);
        const list = (
          <ul aria-labelledby={group.label != null ? `${prefix}-${index}` : undefined}>
            {keyed(group.items, nameOf).map(({ item, key }) => (
              <li key={key}>
                {item.items ? (
                  <Section section={item} current={current} as={as} parts={parts} />
                ) : (
                  <LinkRow chip={chips} link={item} current={current} as={as} parts={parts} />
                )}
              </li>
            ))}
          </ul>
        );
        return (
          <div {...parts?.group} data-part="group" key={key}>
            {group.label != null && (
              <p {...parts?.['group-label']} data-part="group-label" id={`${prefix}-${index}`}>
                {group.label}
              </p>
            )}
            {group.action != null && (
              <div {...parts?.action} data-part="action">
                {group.action}
              </div>
            )}
            {chips ? (
              <div {...parts?.chips} data-part="chips">
                {list}
              </div>
            ) : (
              list
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Sidebar({
  label,
  groups,
  endGroups,
  current,
  header,
  search,
  footer,
  bar,
  placement,
  variant,
  size,
  appearance,
  breakpoint,
  scroll,
  barVisibility,
  remember,
  collapseMode,
  collapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  onSheetChange,
  toggleLabel,
  closeLabel,
  linkAs = 'a',
  parts,
  ref,
  children,
  ...props
}: SidebarProps) {
  const word = useWords('sidebar');
  const generated = useId();
  const prefix = props.id ?? generated;
  const panelId = prefix + '-panel';
  const isCollapsed = collapsed ?? defaultCollapsed;
  const root = useBehavior<HTMLDivElement>(sidebarBehaviors, {
    event: 'fui:sidebar-change',
    onEvent(event) {
      if (collapsed !== undefined) event.preventDefault();
      onCollapsedChange?.(event.detail.collapsed);
    },
    refresh: true,
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  useEffect(() => {
    const element = root.current;
    if (!element || !onSheetChange) return;
    const changed = (event: Event) => {
      if (event.target === element)
        onSheetChange((event as CustomEvent<{ open: boolean }>).detail.open);
    };
    element.addEventListener('fui:sidebar-sheet', changed);
    return () => element.removeEventListener('fui:sidebar-sheet', changed);
  }, [onSheetChange, root]);

  const atEnd = placement === 'end';
  const panel = (
    <div {...parts?.panel} data-part="panel" key="panel" id={panelId}>
      <nav {...parts?.nav} aria-label={label}>
        {header != null && (
          <div {...parts?.header} data-part="header">
            {header}
          </div>
        )}
        <Button
          {...parts?.close}
          variant="ghost"
          size="sm"
          iconOnly
          data-part="close"
          data-sidebar-toggle=""
          aria-label={closeLabel ?? word('closeLabel')}
        >
          {parts?.close?.children ?? <Icon name="x" />}
        </Button>
        {search != null && (
          <div {...parts?.search} data-part="search">
            {search}
          </div>
        )}
        <Groups
          groups={groups}
          prefix={prefix + '-group'}
          current={current}
          as={linkAs}
          parts={parts}
        />
        {!!endGroups?.length && (
          <Groups
            groups={endGroups}
            pin="end"
            prefix={prefix + '-end-group'}
            current={current}
            as={linkAs}
            parts={parts}
          />
        )}
        {footer != null && (
          <div {...parts?.footer} data-part="footer">
            {footer}
          </div>
        )}
      </nav>
    </div>
  );
  const toggle = (
    <SidebarTrigger
      {...parts?.toggle}
      aria-label={toggleLabel ?? word('toggleLabel')}
      aria-expanded={!isCollapsed}
      aria-controls={panelId}
    >
      {parts?.toggle?.children ?? <Icon name={atEnd ? 'panel-right' : 'panel-left'} />}
    </SidebarTrigger>
  );
  const content = (
    <div {...parts?.content} data-part="content" key="content">
      {bar != null && (
        <div
          {...parts?.bar}
          data-part="bar"
          data-show={barVisibility === 'narrow' ? 'narrow' : undefined}
        >
          {!atEnd && toggle}
          {bar}
          {atEnd && toggle}
        </div>
      )}
      <div {...parts?.body} data-part="body">
        {children}
      </div>
    </div>
  );
  return (
    <div
      {...props}
      {...styleOptions({
        variant,
        placement,
        size,
        appearance,
        breakpoint,
        scroll,
        remember,
        'collapse-mode': collapseMode,
        collapsed: isCollapsed,
      })}
      data-fui="sidebar"
      ref={root}
    >
      {atEnd ? [content, panel] : [panel, content]}
    </div>
  );
}

export type SidebarTriggerProps = Omit<ButtonProps, 'type'>;

/** Toggles the sidebar around it. `Sidebar` already places one in its `bar`. */
export function SidebarTrigger({
  variant = 'ghost',
  size = 'sm',
  iconOnly = true,
  // Words on the button are its name already.
  'aria-label': label,
  children = <Icon name="panel-left" />,
  ...props
}: SidebarTriggerProps) {
  const word = useWords('sidebar');
  return (
    <Button
      {...props}
      variant={variant}
      size={size}
      iconOnly={iconOnly}
      aria-label={label ?? (iconOnly ? word('toggleLabel') : undefined)}
      data-sidebar-toggle=""
    >
      {children}
    </Button>
  );
}
