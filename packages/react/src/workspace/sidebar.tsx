'use client';
import {
  useEffect,
  useId,
  useImperativeHandle,
  useState,
  type ComponentPropsWithRef,
  type ElementType,
  type ReactNode,
} from 'react';
import { sidebarBehaviors } from '@forma-ui/core/behaviors';
import { styleOptions } from '../essentials/options.js';
import { Icon } from '../essentials.js';
import { Button, type ButtonProps } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';

export interface SidebarLink {
  label: ReactNode;
  href: string;
  icon?: ReactNode;
  /** A quiet number at the end of the row. */
  count?: ReactNode;
  /** Something that asks for attention. The icon rail keeps it as a dot. */
  badge?: ReactNode;
  items?: undefined;
}
export interface SidebarSection {
  label: ReactNode;
  icon?: ReactNode;
  /** Links one level down, behind a native disclosure. */
  items: readonly SidebarLink[];
  /** Starts open. A section also opens when the current page moves into it. */
  defaultOpen?: boolean;
}
export type SidebarItem = SidebarLink | SidebarSection;
export interface SidebarGroup {
  label?: ReactNode;
  items: readonly SidebarItem[];
}

export type SidebarProps = ComponentPropsWithRef<'div'> & {
  /** Names the navigation for assistive technology. */
  label: string;
  groups: readonly SidebarGroup[];
  /** The `href` of the current page. */
  current?: string;
  /** Above the groups: a brand, or a menu that switches workspace. */
  header?: ReactNode;
  /** Below the groups: usually the signed-in person. */
  footer?: ReactNode;
  /** The bar over the content. It starts with the button that toggles the sidebar. */
  bar?: ReactNode;
  /** `inset` lifts the content off the shell as a panel of its own. */
  variant?: 'flush' | 'inset';
  /** What stays when it collapses: a rail of icons, or nothing. Use `hide` without icons. */
  collapseMode?: 'rail' | 'hide';
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Reports the modal sheet that replaces the panel in a narrow shell. */
  onSheetChange?: (open: boolean) => void;
  toggleLabel?: string;
  closeLabel?: string;
  /** Your router's link component. It receives `href` and `aria-current`. */
  linkAs?: ElementType;
};

function LinkRow({
  link,
  current,
  as: Link,
}: {
  link: SidebarLink;
  current?: string;
  as: ElementType;
}) {
  return (
    <Link href={link.href} aria-current={link.href === current ? 'page' : undefined}>
      {link.icon}
      <span data-part="label">{link.label}</span>
      {link.count != null && <span data-part="count">{link.count}</span>}
      {link.badge != null && <span data-part="badge">{link.badge}</span>}
    </Link>
  );
}

function Section({
  section,
  current,
  as,
}: {
  section: SidebarSection;
  current?: string;
  as: ElementType;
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
    <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        {section.icon}
        <span data-part="label">{section.label}</span>
      </summary>
      <ul>
        {section.items.map((link) => (
          <li key={link.href}>
            <LinkRow link={link} current={current} as={as} />
          </li>
        ))}
      </ul>
    </details>
  );
}

export function Sidebar({
  label,
  groups,
  current,
  header,
  footer,
  bar,
  variant,
  collapseMode,
  collapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  onSheetChange,
  toggleLabel = 'Toggle sidebar',
  closeLabel = 'Close sidebar',
  linkAs = 'a',
  ref,
  children,
  ...props
}: SidebarProps) {
  const generated = useId();
  const prefix = props.id ?? generated;
  const panelId = prefix + '-panel';
  const isCollapsed = collapsed ?? defaultCollapsed;
  const root = useBehavior<HTMLDivElement>(sidebarBehaviors, {
    event: 'ui:sidebar-change',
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
    element.addEventListener('ui:sidebar-sheet', changed);
    return () => element.removeEventListener('ui:sidebar-sheet', changed);
  }, [onSheetChange, root]);

  return (
    <div
      {...props}
      {...styleOptions({ variant, 'collapse-mode': collapseMode, collapsed: isCollapsed })}
      data-ui="sidebar"
      ref={root}
    >
      <div data-part="panel" id={panelId}>
        <nav aria-label={label}>
          {header != null && <div data-part="header">{header}</div>}
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            data-part="close"
            data-sidebar-toggle=""
            aria-label={closeLabel}
          >
            <Icon name="x" />
          </Button>
          <div data-part="groups">
            {groups.map((group, index) => (
              <div data-part="group" key={index}>
                {group.label != null && (
                  <p data-part="group-label" id={`${prefix}-group-${index}`}>
                    {group.label}
                  </p>
                )}
                <ul aria-labelledby={group.label != null ? `${prefix}-group-${index}` : undefined}>
                  {group.items.map((item, at) => (
                    <li key={at}>
                      {item.items ? (
                        <Section section={item} current={current} as={linkAs} />
                      ) : (
                        <LinkRow link={item} current={current} as={linkAs} />
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {footer != null && <div data-part="footer">{footer}</div>}
        </nav>
      </div>
      <div data-part="content">
        {bar != null && (
          <div data-part="bar">
            <SidebarTrigger
              aria-label={toggleLabel}
              aria-expanded={!isCollapsed}
              aria-controls={panelId}
            />
            {bar}
          </div>
        )}
        <div data-part="body">{children}</div>
      </div>
    </div>
  );
}

export type SidebarTriggerProps = Omit<ButtonProps, 'type'>;

/** Toggles the sidebar around it. `Sidebar` already places one at the start of its `bar`. */
export function SidebarTrigger({
  variant = 'ghost',
  size = 'sm',
  iconOnly = true,
  // Words on the button are its name already.
  'aria-label': label = iconOnly ? 'Toggle sidebar' : undefined,
  children = <Icon name="panel-left" />,
  ...props
}: SidebarTriggerProps) {
  return (
    <Button
      {...props}
      variant={variant}
      size={size}
      iconOnly={iconOnly}
      aria-label={label}
      data-sidebar-toggle=""
    >
      {children}
    </Button>
  );
}
