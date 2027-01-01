import { coast, mod } from '../coast.js';
import { made } from '../enhance.js';
import { standFor } from '../validation.js';
import { formScope, part } from './shared.js';

/*
  Drums of values that are turned by hand, one for each select of a fieldset. The select keeps the
  value, so a form gets it and a reset works, and without this script it is a select. A screen reader
  meets a spin button that says where the drum came to rest. Up is more on every spin button. Here it
  turns the drum up too, and the next value comes from below.
*/

interface Row {
  node: HTMLElement;
  at?: number;
}
interface Drum {
  node: HTMLElement;
  select: HTMLSelectElement;
  dispose: () => void;
}

/** How far one row is turned away from the next, and how many are on each side of the middle. */
const TURN = (19 * Math.PI) / 180;
const REACH = 3;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const plain = (text: string) => text.trim().toLocaleLowerCase();

export function enhanceWheel(root: HTMLElement) {
  const drums = new Map<HTMLLabelElement, Drum>();
  /** To the next drum, or to the one that is seen on its right. */
  function move(node: HTMLElement, by: number, isSeen = false) {
    const nodes = Array.from(drums.values(), (drum) => drum.node);
    const [first, last] = [nodes[0], nodes.at(-1)].map((one) => one!.getBoundingClientRect().x);
    nodes[nodes.indexOf(node) + (isSeen && first! > last! ? -by : by)]?.focus();
  }
  function sync() {
    const labels = new Map(
      Array.from(root.querySelectorAll<HTMLLabelElement>(':scope > label'), (label) => [
        label,
        label.querySelector('select'),
      ]),
    );
    for (const [label, { select, dispose }] of drums)
      if (labels.get(label) !== select) drums.delete(label) && dispose();
    const known = new Map(drums);
    drums.clear();
    for (const [label, select] of labels) {
      // The page can put another select in its place.
      observer.observe(label, { childList: true });
      if (!select) continue;
      const one = known.get(label) ?? drum(root, label, select, move);
      drums.set(label, one);
      // Also when the page puts them in another order.
      if (one.node.previousSibling !== label) label.after(one.node);
    }
  }
  const observer = new MutationObserver(sync);
  sync();
  observer.observe(root, { childList: true });
  root.dataset.ready = '';
  return () => {
    observer.disconnect();
    for (const { dispose } of drums.values()) dispose();
    delete root.dataset.ready;
  };
}

function drum(
  root: HTMLElement,
  label: HTMLLabelElement,
  select: HTMLSelectElement,
  move: (node: HTMLElement, by: number, isSeen?: boolean) => void,
): Drum {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const add = (to: Element, name: string) => {
    const one = to.appendChild(part(doc, 'span', name));
    one.ariaHidden = 'true';
    return one;
  };
  const node = made(part(doc, 'span', 'drum'));
  node.setAttribute('role', 'spinbutton');
  // As wide as its widest word, and never another width.
  const room = add(node, 'room');
  const spans = (to: Element, length: number): Row[] =>
    Array.from({ length }, () => ({ node: to.appendChild(part(doc, 'span', 'value')) }));
  // The same drum twice: quiet all around, and in full ink where the window is.
  const rows = spans(add(node, 'rows'), 2 * REACH + 1);
  const crisp = spans(add(node, 'window'), 3);
  const style = win.getComputedStyle(room);

  let texts: string[] = [];
  let shut: boolean[] = [];
  let isLoop = false;
  let pitch = 40;
  /** The row under the mouse. */
  let near: number | undefined;
  const isOff = () => select.matches(':disabled');
  const scope = formScope(root, select, refresh);
  const { options } = scope;

  // ---- What it shows. A row is written again when it comes round.
  const textAt = (i: number) => texts[isLoop ? mod(i, texts.length) : i] ?? '';
  const shutAt = (i: number) => Boolean(shut[isLoop ? mod(i, texts.length) : i]);
  function place(row: Row, i: number, at: number) {
    if (row.at !== i) {
      row.at = i;
      row.node.textContent = textAt(i);
      row.node.toggleAttribute('data-shut', shutAt(i));
      row.node.toggleAttribute('data-near', i === near);
    }
    const turn = (i - at) * TURN;
    const away = Math.cos(turn);
    const size = 1 / (1 + 0.2 * (1 - away));
    const y = (Math.sin(turn) * pitch * size) / TURN;
    row.node.style.transform = `translateY(${y.toFixed(2)}px) scale(${size.toFixed(4)}, ${(size * Math.max(0, away)).toFixed(4)})`;
  }
  function draw(at: number) {
    const middle = Math.round(at);
    for (let i = middle - REACH; i <= middle + REACH; i++) place(rows[mod(i, rows.length)]!, i, at);
    for (let i = middle - 1; i <= middle + 1; i++) place(crisp[mod(i, 3)]!, i, at);
  }
  /** The neighbor under the mouse comes forward. */
  function point(i?: number) {
    if (i === near) return;
    near = i;
    for (const row of rows) row.node.toggleAttribute('data-near', row.at === near);
  }

  const aside = ({ clientY }: PointerEvent) => {
    const { top, height } = node.getBoundingClientRect();
    const rows = (((clientY - top) / height - 0.5) * node.offsetHeight) / pitch;
    return Math.round(Math.asin(clamp(rows * TURN, -1, 1)) / TURN);
  };
  const row = coast(node, {
    field: select,
    signal: options.signal,
    count: () => texts.length,
    loops: () => isLoop,
    isShut: shutAt,
    read: () => Math.max(0, select.selectedIndex),
    write: (step) => (select.selectedIndex = step),
    size: () => pitch,
    give: 1.1,
    // In pixels of its own, also where the page shows it larger or smaller.
    along: ({ clientY }) => (clientY * node.offsetHeight) / node.getBoundingClientRect().height,
    aside,
    turned: (_, y) => clamp(y / pitch, -1, 1),
    slow: 0.12,
    focus() {
      point();
      // So the frame is only drawn once a key is used.
      node.dataset.pressed = '';
      node.focus({ preventScroll: true });
    },
    draw,
    rest() {
      const step = Math.max(0, select.selectedIndex);
      node.ariaValueNow = String(step);
      node.ariaValueText = textAt(step);
    },
  });
  node.addEventListener(
    'pointermove',
    (event) => {
      const isFree = event.pointerType === 'mouse' && !event.buttons && !row.moves && !isOff();
      point(isFree ? row.goal + aside(event) : undefined);
    },
    options,
  );
  node.addEventListener('pointerleave', () => point(), options);

  // ---- Keys, and what is typed is looked for.
  let typed = '';
  let typedAt = 0;
  /** A value of a loop is reached the short way round. */
  const nearest = (i: number) =>
    isLoop ? i + Math.round((row.goal - i) / texts.length) * texts.length : i;
  function look(text: string) {
    const isSame = (one: string) =>
      plain(one) === text || (/^\d+$/.test(text) && Number(one) === Number(text));
    // One letter looks behind the chosen value first, so the same again goes on, as in a select.
    const after = /^\D$/.test(text) ? mod(row.goal, texts.length) : -1;
    const all = [...texts.keys()].sort((a, b) => Number(a <= after) - Number(b <= after));
    const find = (fits: (one: string) => boolean) =>
      all.find((i) => texts[i]!.trim() && !shut[i] && fits(texts[i]!)) ?? -1;
    const same = find(isSame);
    return same < 0 ? find((one) => plain(one).startsWith(text)) : same;
  }
  function type(letter: string, time: number) {
    typed = time - typedAt < 1200 ? typed + letter : letter;
    typedAt = time;
    if (look(typed) < 0) typed = letter;
    const found = look(typed);
    if (found < 0) return;
    row.go(nearest(found), true);
    // A number that cannot go on is complete, so the next one is typed into the next drum.
    if (!/\d/.test(letter) || Array.from('0123456789').some((more) => look(typed + more) >= 0))
      return;
    typed = '';
    move(node, 1);
  }
  node.addEventListener('blur', () => delete node.dataset.pressed, options);
  node.addEventListener(
    'keydown',
    (event) => {
      delete node.dataset.pressed;
      if (event.ctrlKey || event.metaKey || event.altKey || isOff()) return;
      const { key } = event;
      const at = row.goal;
      const far = Math.max(2, Math.round(texts.length / 4));
      const to: Record<string, number> = {
        ArrowUp: at + 1,
        ArrowDown: at - 1,
        PageUp: at + far,
        PageDown: at - far,
        Home: nearest(0),
        End: nearest(texts.length - 1),
      };
      if (key in to) row.go(to[key]!, true);
      else if (key === 'ArrowLeft' || key === 'ArrowRight')
        move(node, key === 'ArrowLeft' ? -1 : 1, true);
      else if (key.length === 1) type(key.toLocaleLowerCase(), event.timeStamp);
      else return;
      event.preventDefault();
    },
    options,
  );
  // The browser fills it in, or the page does.
  for (const type of ['input', 'change'])
    select.addEventListener(type, () => row.follow(), options);

  // ---- What is read once, and again when the select changes.
  function refresh() {
    const name = Array.from(label.childNodes).filter((one) => !one.contains(select));
    node.ariaLabel = name
      .map(({ textContent }) => textContent)
      .join('')
      .trim();
    node.tabIndex = isOff() ? -1 : 0;
    node.ariaDisabled = isOff() ? 'true' : null;
    node.ariaRequired = select.required ? 'true' : null;
    if (isOff()) row.stop();
    row.follow();
  }
  function build() {
    const all = Array.from(select.options);
    texts = all.map((option) => option.label);
    shut = all.map((option) => option.matches(':disabled'));
    isLoop = select.hasAttribute('data-loop') && texts.length > 1;
    // All figures are as wide as a zero.
    const words = new Set(texts.map((text) => text.replace(/\d/g, '0')));
    room.replaceChildren(...Array.from(words, (text) => part(doc, 'span', 'value', text)));
    for (const row of [...rows, ...crisp]) row.at = undefined;
    node.ariaValueMin = '0';
    node.ariaValueMax = String(Math.max(0, texts.length - 1));
    row.set();
    refresh();
  }
  const sizes = new ResizeObserver(() => {
    const tall = parseFloat(style.height);
    // Nothing yet while it is hidden.
    if (!tall || tall === pitch) return;
    pitch = tall;
    row.set();
  });
  build();
  sizes.observe(room);
  const observer = new MutationObserver(build);
  observer.observe(select, {
    childList: true,
    subtree: true,
    characterData: true,
    attributeFilter: ['label', 'disabled', 'data-loop'],
  });
  const stand = standFor(select, node);
  return {
    node,
    select,
    dispose() {
      observer.disconnect();
      sizes.disconnect();
      scope.dispose();
      stand();
      node.remove();
    },
  };
}
