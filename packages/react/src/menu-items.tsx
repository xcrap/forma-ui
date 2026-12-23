import { Fragment, type ReactNode } from 'react';

/** One row of a Dropdown, a ContextMenu or a CommandPalette. */
export interface ActionItem {
  value: string;
  label: string;
  /** Make the row a link. */
  href?: string;
  /** Extra words that find the row in a command palette. */
  keywords?: string;
  /** Neighbors with the same group share a heading. */
  group?: string;
  /** A second line in a command palette. */
  description?: string;
  /** Make a menu row a setting. Radio rows are exclusive within their group. */
  kind?: 'checkbox' | 'radio';
  checked?: boolean;
  disabled?: boolean;
  /** Shown before the label, for example `<Icon name="copy" />`. */
  icon?: ReactNode;
  /** Shown at the end of the row, as text or a `<Kbd>`. It is a hint: bind the keys yourself. */
  shortcut?: ReactNode;
  tone?: 'danger';
  /** Draw a line above this row in a menu. */
  separator?: boolean;
}

function MenuRow({ item }: { item: ActionItem }) {
  const content = (
    <>
      {item.icon}
      {item.label}
      {item.shortcut || item.shortcut === 0 ? (
        <kbd data-part="shortcut">{item.shortcut}</kbd>
      ) : null}
    </>
  );
  if (item.href && !item.disabled)
    return (
      <a href={item.href} role="menuitem" data-value={item.value} data-tone={item.tone}>
        {content}
      </a>
    );
  return (
    <button
      type="button"
      role={item.kind ? `menuitem${item.kind}` : 'menuitem'}
      aria-checked={item.kind ? Boolean(item.checked) : undefined}
      disabled={item.disabled}
      data-value={item.value}
      data-tone={item.tone}
    >
      {content}
    </button>
  );
}

/** The rows of a `role="menu"`. `id` is the menu's own, and names the group headings. */
export function MenuItems({ id, items }: { id: string; items: readonly ActionItem[] }) {
  const groups: ActionItem[][] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last[0].group === item.group) last.push(item);
    else groups.push([item]);
  }
  return groups.map((rows, index) => {
    const [first] = rows;
    const labelId = `${id}-group-${index}`;
    const content = rows.map((item) => (
      <Fragment key={item.value}>
        {/* The line above a heading goes outside its group. */}
        {item.separator && !(item === first && item.group) && <div role="separator" />}
        <MenuRow item={item} />
      </Fragment>
    ));
    return first.group ? (
      <Fragment key={first.value}>
        {first.separator && <div role="separator" />}
        <div role="group" aria-labelledby={labelId}>
          <span data-part="label" id={labelId}>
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
