import { Fragment, type ComponentPropsWithRef, type ElementType, type ReactNode } from 'react';
import { join, type PartProps, type Parts } from './parts.js';
import type { Tone } from './primitives.js';

/** One row of a Dropdown, a ContextMenu or a CommandPalette. */
export interface ActionItem {
  value: string;
  label: ReactNode;
  /** What to type to reach the row, when `label` is more than text. */
  textValue?: string | undefined;
  /** Make the row a link. */
  href?: string | undefined;
  /** Extra words that find the row in a command palette. */
  keywords?: string | undefined;
  /** Neighbors with the same group share a heading. */
  group?: string | undefined;
  /** A second line under the label. */
  description?: ReactNode;
  /** Make a menu row a setting. Radio rows are exclusive within their group. */
  kind?: 'checkbox' | 'radio' | undefined;
  checked?: boolean | undefined;
  /** Leave the menu open after a choice, to change several settings in one go. */
  keepOpen?: boolean | undefined;
  disabled?: boolean | undefined;
  /** Shown before the label, for example `<Icon name="copy" />`. */
  icon?: ReactNode;
  /** A value at the end of the row, such as a balance or a count. It is part of the row's name. */
  trailing?: ReactNode;
  /** Shown at the end of the row, as text or a `<Kbd>`. It is a hint: bind the keys yourself. */
  shortcut?: ReactNode;
  tone?: Tone | undefined;
  /** Draw a line above this row in a menu. */
  separator?: boolean | undefined;
  /** The rows of a menu inside this one, or of the next page in a command palette. */
  items?: readonly ActionItem[] | undefined;
  /** Attributes for this row alone, such as `data-testid`. */
  props?: PartProps<'button'> | undefined;
}

/** The elements of a menu that can take props: `row` is every row, and `label` heads a group. */
export type MenuParts = {
  row: 'button';
  label: 'span';
  trailing: 'span';
  shortcut: 'kbd';
  submenu: 'div';
};

/** What a menu hands down to its rows. */
type RowOptions = { parts?: Parts<MenuParts> | undefined; linkAs?: ElementType | undefined };

/** Marks a row that has rows of its own. */
export const hasRows = (item: ActionItem) => Boolean(item.items?.length);

function MenuRow({
  item,
  menuId,
  parts,
  linkAs: Link = 'a',
}: { item: ActionItem; menuId: string } & RowOptions) {
  const content = (
    <>
      {item.icon}
      {item.description ? (
        <span>
          {item.label}
          <small>{item.description}</small>
        </span>
      ) : (
        item.label
      )}
      {item.trailing != null && (
        <>
          {' '}
          <span {...parts?.trailing} data-part="trailing">
            {item.trailing}
          </span>
        </>
      )}
      {item.shortcut || item.shortcut === 0 ? (
        <kbd {...parts?.shortcut} data-part="shortcut">
          {item.shortcut}
        </kbd>
      ) : null}
    </>
  );
  const shared = {
    ...join(parts?.row, item.props),
    'data-value': item.value,
    'data-tone': item.tone,
    'data-text': item.textValue,
    'data-keep-open': item.keepOpen ? '' : undefined,
  };
  if (item.href && !item.disabled)
    return (
      <Link {...(shared as ComponentPropsWithRef<'a'>)} href={item.href} role="menuitem">
        {content}
      </Link>
    );
  if (!hasRows(item))
    return (
      <button
        {...shared}
        type="button"
        role={item.kind ? `menuitem${item.kind}` : 'menuitem'}
        aria-checked={item.kind ? Boolean(item.checked) : undefined}
        disabled={item.disabled}
      >
        {content}
      </button>
    );
  return (
    <>
      <button
        {...shared}
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        id={menuId + '-row'}
        popoverTarget={menuId}
        disabled={item.disabled}
      >
        {content}
      </button>
      <div
        {...parts?.submenu}
        id={menuId}
        role="menu"
        popover="auto"
        data-part="submenu"
        aria-labelledby={menuId + '-row'}
      >
        <MenuItems id={menuId} items={item.items!} parts={parts} linkAs={Link} />
      </div>
    </>
  );
}

/** The rows of a `role="menu"`. `id` is the menu's own, and names the group headings. */
export function MenuItems({
  id,
  items,
  ...options
}: { id: string; items: readonly ActionItem[] } & RowOptions) {
  const groups: ActionItem[][] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last[0].group === item.group) last.push(item);
    else groups.push([item]);
  }
  return groups.map((rows, index) => {
    const [first] = rows;
    const labelId = `${id}-group-${index}`;
    const content = rows.map((item, row) => (
      <Fragment key={item.value}>
        {/* The line above a heading goes outside its group. */}
        {item.separator && !(item === first && item.group) && <div role="separator" />}
        <MenuRow {...options} item={item} menuId={`${id}-${index}-${row}`} />
      </Fragment>
    ));
    return first.group ? (
      <Fragment key={first.value}>
        {first.separator && <div role="separator" />}
        <div role="group" aria-labelledby={labelId}>
          <span {...options.parts?.label} data-part="label" id={labelId}>
            {first.group}
          </span>
          {content}
        </div>
      </Fragment>
    ) : (
      <Fragment key={first.value}>{content}</Fragment>
    );
  });
}
