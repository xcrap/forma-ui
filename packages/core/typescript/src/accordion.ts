import { byKey, followInput } from './by-key.js';
import { doneClosing, pressSection } from './closing.js';

/**
 * The browser opens and closes the sections. This asks before a change with a cancelable
 * `fui:before-accordion-change` and reports it with `fui:accordion-change`. Both carry the `value` of
 * the section, from `data-value` or else its place, whether it is `open`, and the open `values`.
 */
export function enhanceAccordion(root: HTMLElement) {
  const life = new AbortController();
  const { signal } = life;
  const items = () =>
    Array.from(root.children).filter((node): node is HTMLDetailsElement => node.matches('details'));
  const valueOf = (item: HTMLDetailsElement) => item.dataset.value ?? String(items().indexOf(item));
  const send = (
    type: string,
    item: HTMLDetailsElement,
    open: boolean,
    values: string[],
    cancelable: boolean,
  ) =>
    root.dispatchEvent(
      new CustomEvent(type, {
        bubbles: true,
        cancelable,
        detail: { value: valueOf(item), open, values },
      }),
    );

  root.addEventListener(
    'click',
    (event) => {
      const item = (event.target as HTMLElement).closest('summary')?.parentElement as
        HTMLDetailsElement | undefined;
      if (event.defaultPrevented || item?.parentElement !== root) return;
      if ((event.target as HTMLElement).closest<HTMLElement>('a[href], button, input, select'))
        return;
      if (item.hasAttribute('data-disabled')) return event.preventDefault();
      const next = !item.open;
      const group = item.getAttribute('name');
      const stays = (other: HTMLDetailsElement) =>
        other.open && !(next && group && other.getAttribute('name') === group);
      const open = items().filter((other) => (other === item ? next : stays(other)));
      // Before it is announced, because an app that keeps the state changes it by itself.
      followInput(root);
      // Only what a link opens has to be there at once. This one a person opens.
      item.toggleAttribute('data-pressed', next);
      if (!byKey()) pressSection(item);
      if (!send('fui:before-accordion-change', item, next, open.map(valueOf), true))
        event.preventDefault();
    },
    { signal },
  );
  root.addEventListener(
    'toggle',
    (event) => {
      const { target: item } = event as ToggleEvent & { target: HTMLDetailsElement };
      if (item.parentElement !== root || !item.matches('details')) return;
      if (item.open) doneClosing(item);
      else item.removeAttribute('data-pressed');
      const open = items().filter((other) => other.open);
      send('fui:accordion-change', item, item.open, open.map(valueOf), false);
    },
    { signal, capture: true },
  );
  return () => life.abort();
}
