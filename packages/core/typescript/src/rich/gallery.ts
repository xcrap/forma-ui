import { glyph } from '../advanced-forms/shared.js';
import { byKey } from '../by-key.js';
import { made, startWith } from '../enhance.js';
import { focusedIn } from '../focus.js';
import { isLate } from '../late.js';
import { standIn } from '../overlay-state.js';
import { retry } from '../retry.js';
import { showAll } from '../select-all.js';
import { word } from '../words.js';

export const galleryParts = ['[data-part="items"]'];
const loadSorting = /* @__PURE__ */ retry(() => import('../advanced-forms/sort-tiles.js'));

/** What a drag leaves alone. A picture and the link of an item can be held to move the item. */
const keeps =
  'button, input, label, select, textarea, [data-part="actions"], a:not([data-part="picture"], [data-part="link"])';

const textOf = (node: Element | null) => node?.textContent.trim().replace(/\s+/g, ' ') ?? '';
/** What an item is called: its title, or what its picture shows. */
export const nameOf = (item: HTMLElement) =>
  textOf(item.querySelector<HTMLElement>('[data-part="title"]')) ||
  item.querySelector<HTMLImageElement>('[data-part="picture"] img')?.alt ||
  item.dataset.value ||
  '';

/**
 * The grid itself needs no script. This counts the items that are checked, and lets people put the
 * items in order with `data-sortable`. The boxes and the hidden fields are the state, so a form
 * sends both.
 */
export function enhanceGallery(root: HTMLElement) {
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const list = root.querySelector<HTMLElement>('[data-part="items"]');
  if (!list) return () => {};
  const items = () =>
    Array.from(list.children as HTMLCollectionOf<HTMLElement>).filter(
      (item) => !isLate(item) && !('placeholder' in item.dataset),
    );
  const send = (name: string, detail: unknown, cancelable: boolean = false) =>
    root.dispatchEvent(new CustomEvent(name, { bubbles: true, cancelable, detail }));

  let status: HTMLSpanElement | undefined;
  /** Said once, for those who do not see what changed. */
  function say(words: string) {
    if (!status?.isConnected) {
      status = made(doc.createElement('span'));
      status.dataset.part = 'announcement';
      status.setAttribute('role', 'status');
      root.append(status);
    }
    status.textContent = words;
  }

  const boxOf = (item: HTMLElement) =>
    item.querySelector<HTMLInputElement>(':scope > [data-part="select"] > input');
  const boxes = () =>
    items()
      .map(boxOf)
      .filter((box) => box !== null);
  let last: HTMLInputElement | undefined;
  /** Where choosing began, for the focus of a bar that goes. */
  const firstBox = () => (last?.isConnected ? last : boxes()[0]);
  let known = '[]';
  function count(tell?: boolean) {
    const all = boxes();
    const values = all.filter((box) => box.checked).map((box) => box.value);
    const bar = root.querySelector<HTMLElement>(':scope > [data-part="selection"]');
    bar?.toggleAttribute('data-instant', byKey());
    // Safari does not tell the bar when an item is checked, or the last one of them leaves the page.
    bar?.toggleAttribute('data-empty', !values.length);
    bar?.toggleAttribute('data-chosen', values.length > 0);
    root.toggleAttribute('data-choosing', values.length > 0);
    if (bar) standIn(bar, firstBox);
    // The buttons go with the bar.
    if (!values.length && bar?.contains(focusedIn(bar))) firstBox()?.focus({ preventScroll: true });
    const every = root.querySelector<HTMLInputElement>('input[data-select="all"]');
    if (every && !isLate(every)) showAll(every, all, values.length > 0);
    const number = bar?.querySelector<HTMLElement>('[data-part="count"]');
    // While the bar fades out it keeps the last number.
    if (number && values.length && !isLate(number) && number.textContent !== String(values.length))
      number.textContent = String(values.length);
    const now = JSON.stringify(values);
    if (now === known) return;
    known = now;
    if (!tell) return;
    send('fui:gallery-select', { values });
    say(word(root, values.length ? 'selectedLabel' : 'noneLabel', { count: values.length }));
  }
  function check(inputs: HTMLInputElement[], checked: boolean) {
    for (const input of inputs) if (!input.matches(':disabled')) input.checked = checked;
  }
  root.addEventListener(
    'click',
    (event) => {
      const { target, shiftKey } = event as typeof event & { target: HTMLElement };
      const all = boxes();
      const around =
        shiftKey && (target as HTMLElement).closest<HTMLLabelElement>('label[data-part="select"]');
      // Firefox does not press the box for a click with Shift beside it.
      if (around && !all.includes(target as HTMLInputElement)) {
        event.preventDefault();
        all
          .find((input) => around.contains(input) && !input.matches(':disabled'))
          ?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey }));
      } else if ((target as HTMLElement).closest<HTMLElement>('[data-select="none"]')) {
        check(all, false);
        count(true);
        // Safari does not focus the button that was pressed.
        firstBox()?.focus({ preventScroll: true });
      } else if ((target as HTMLElement).matches('input[data-select="all"]'))
        check(all, (target as HTMLInputElement).checked);
      else if (all.includes(target as HTMLInputElement)) {
        const [from, to] = [all.indexOf(last!), all.indexOf(target as HTMLInputElement)];
        if (shiftKey && from >= 0)
          check(
            all.slice(Math.min(from, to), Math.max(from, to) + 1),
            (target as HTMLInputElement).checked,
          );
        last = target as HTMLInputElement;
      }
    },
    { signal },
  );
  // A press with Shift would select the text between the two items.
  list.addEventListener(
    'mousedown',
    (event) => {
      if (
        event.shiftKey &&
        (event.target as HTMLElement).closest<HTMLElement>('[data-part="select"]')
      )
        event.preventDefault();
    },
    { signal },
  );
  root.addEventListener('change', () => count(true), { signal });
  // A form that is reset changes the boxes after it has said so.
  doc.addEventListener('reset', () => setTimeout(() => signal.aborted || count(true)), { signal });

  const order = made(doc.createElement('span'));
  order.hidden = true;
  order.dataset.part = 'value';
  const valuesNow = () => items().map((item) => item.dataset.value ?? '');
  /** The handles, and the order as the form sends it. */
  function settle() {
    if (!root.hasAttribute('data-sortable')) return;
    for (const item of items()) {
      if (item.querySelector<HTMLElement>(':scope > [data-part="handle"]')) continue;
      const handle = doc.createElement('button');
      handle.type = 'button';
      handle.dataset.part = 'handle';
      handle.append(glyph(doc, 'grip-vertical'));
      handle.setAttribute('aria-haspopup', 'menu');
      handle.setAttribute('aria-expanded', 'false');
      handle.setAttribute('aria-label', word(root, 'moveLabel', { name: nameOf(item) }));
      // After the picture, so the Tab key comes to it where it is seen.
      const picture = item.querySelector<HTMLElement>(':scope > [data-part="picture"]');
      if (picture) picture.after(made(handle));
      else item.prepend(made(handle));
    }
    const { orderName } = root.dataset;
    if (!orderName) return;
    if (!order.isConnected) root.append(order);
    order.replaceChildren(
      ...valuesNow().map((value) => {
        const field = doc.createElement('input');
        Object.assign(field, { type: 'hidden', name: orderName, value });
        field.dataset.part = 'value';
        return field;
      }),
    );
  }
  function onSort(item: HTMLElement, byKeys: boolean, from: number) {
    const to = items().indexOf(item);
    const about = { order: valuesNow(), value: item.dataset.value ?? '', from, to };
    if (!send('fui:sort', about, true)) return false;
    // React puts it in its new place after this, or leaves it where it was.
    queueMicrotask(() => {
      settle();
      const place = items().indexOf(item) + 1;
      if (byKeys && place && place !== from + 1)
        say(word(root, 'movedLabel', { name: nameOf(item), place, count: items().length }));
    });
  }
  if (root.hasAttribute('data-sortable'))
    startWith(root, loadSorting, signal, ({ sortTiles }) =>
      sortTiles(list, { root, signal, onSort, keeps }),
    );

  settle();
  count(false);
  // Items that come later, and those that leave with a box that is checked.
  const observer = new MutationObserver(() => {
    if (list.querySelector<HTMLElement>('[data-dragging]')) return;
    settle();
    count(true);
  });
  observer.observe(list, { childList: true });
  root.addEventListener(
    'fui:refresh',
    ({ target }) => {
      if (target !== root) return;
      settle();
      count(false);
    },
    { signal },
  );
  return () => {
    life.abort();
    observer.disconnect();
    root.removeAttribute('data-choosing');
    status?.remove();
    order.remove();
    for (const handle of list.querySelectorAll<HTMLElement>('[data-part="handle"][data-made]'))
      handle.remove();
  };
}
