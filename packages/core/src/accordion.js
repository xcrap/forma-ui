/**
 * The browser opens and closes the sections. This asks before a change with a cancelable
 * `ui:before-accordion-change` and reports it with `ui:accordion-change`. Both carry the `value` of
 * the section, from `data-value` or else its place, whether it is `open`, and the open `values`.
 */
export function enhanceAccordion(root) {
  const life = new AbortController();
  const { signal } = life;
  const items = () => Array.from(root.children).filter((node) => node.matches('details'));
  const valueOf = (item) => item.dataset.value ?? String(items().indexOf(item));
  const send = (type, item, open, values, cancelable) =>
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
      const item = event.target.closest('summary')?.parentElement;
      if (event.defaultPrevented || item?.parentElement !== root) return;
      if (event.target.closest('a[href], button, input, select')) return;
      if (item.hasAttribute('data-disabled')) return event.preventDefault();
      const next = !item.open;
      const group = item.getAttribute('name');
      const stays = (other) =>
        other.open && !(next && group && other.getAttribute('name') === group);
      const open = items().filter((other) => (other === item ? next : stays(other)));
      if (!send('ui:before-accordion-change', item, next, open.map(valueOf), true))
        event.preventDefault();
    },
    { signal },
  );
  // Native named groups handle both exclusivity and find-in-page reveals.
  const native = 'name' in root.ownerDocument.createElement('details');
  root.addEventListener(
    'toggle',
    ({ target: item }) => {
      if (item.parentElement !== root || !item.matches('details')) return;
      const group = item.getAttribute('name');
      if (!native && item.open && group)
        for (const other of items())
          if (other !== item && other.getAttribute('name') === group) other.open = false;
      const open = items().filter((other) => other.open);
      send('ui:accordion-change', item, item.open, open.map(valueOf), false);
    },
    { signal, capture: true },
  );
  return () => life.abort();
}
