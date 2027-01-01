import { enhanceSelectMenu } from '../advanced-forms/select-menu.js';
import { closeOnEscape, glyph } from '../advanced-forms/shared.js';
import { followInput } from '../by-key.js';
import { composing } from '../composing.js';
import { enhanceDropdown } from '../dropdown.js';
import { made, share } from '../enhance.js';
import type { Detail, PlannerEvent } from '../events.js';
import { focusedIn } from '../focus.js';
import { onSeen, placeAround } from '../overlay-origin.js';
import { part } from '../part.js';
import { word } from '../words.js';
import type { Planner } from './week-planner.js';

export type Editor = ReturnType<typeof createEditor>;
interface Naming {
  li: HTMLLIElement;
  field: HTMLTextAreaElement;
  isNew: boolean;
  before: string;
  /** What stands under the field. Another name there is from the page. */
  given: string;
  bar: HTMLElement;
  life: AbortController;
}

/** What only somebody who changes an event needs: its name, its kind, and another time by hand. */
export function createEditor(planner: Planner) {
  const { root, signal, hours, text, boxOf, find } = planner;
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const say = (name: string) => word(root, name);
  const idOf = (li: HTMLElement) => li.dataset.event!;
  let naming: Naming | undefined;

  function button(icon: string, name: string, run: () => void) {
    const one = doc.createElement('button');
    one.type = 'button';
    Object.assign(one.dataset, { fui: 'button', variant: 'ghost', size: 'sm', iconOnly: '' });
    one.setAttribute('aria-label', say(name));
    one.append(glyph(doc, icon));
    one.addEventListener('click', run);
    return one;
  }
  /** Beside the place where the event comes to rest. */
  function place(surface: HTMLElement, id: string) {
    const rest = planner.restOf(id);
    // The one that is written in is as wide as its day.
    if (naming) {
      const day = planner.listOf(planner.columnOf(naming.li)).getBoundingClientRect();
      [rest.x, rest.width] = [day.x, day.width];
    }
    placeAround(surface, rest, { align: 'center', gap: 8, rtl: planner.isRtl() });
  }
  function show(surface: HTMLElement, id: string) {
    followInput(surface);
    if (!surface.matches(':popover-open')) surface.showPopover();
    place(surface, id);
  }
  function follow() {
    if (naming && !naming.li.isConnected) naming = (naming.life.abort(), undefined);
    if (naming) {
      mirror();
      place(naming.bar, idOf(naming.li));
    }
    if (!isMoving()) return;
    if (find(moving!)) sync();
    else panel.hidePopover();
  }

  /* ---- Its name, written where it stands, and a small bar for the rest */
  /** The unseen words under the field give it its lines. */
  function mirror() {
    heed();
    const { field } = naming!;
    put(field.value || field.placeholder);
  }
  function put(name: string) {
    const { li } = naming!;
    planner.setName(li, name);
    naming!.given = planner.nameOf(li);
  }
  /** The page can give it another name meanwhile. Whoever has typed nothing yet sees that one. */
  function heed() {
    const { li, field, before, given, isNew } = naming!;
    const now = planner.nameOf(li);
    if (isNew || now === given) return;
    if (field.value === before) field.value = now;
    Object.assign(naming!, { before: now, given: now });
  }
  function name(li: HTMLLIElement) {
    if (naming?.li === li) return;
    close();
    if (!li.isConnected) return;
    const isNew = li.hasAttribute('data-draft');
    const before = planner.nameOf(li);
    const field = made(doc.createElement('textarea'));
    field.rows = 1;
    field.value = isNew ? '' : before;
    field.placeholder = say('newLabel');
    field.enterKeyHint = 'done';
    field.setAttribute('aria-label', say('nameLabel'));
    const life = new AbortController();
    const options = { signal: life.signal };
    const bar = barFor(li);
    naming = { li, field, isNew, before, given: before, bar, life };
    li.dataset.naming = '';
    li.append(field, bar);
    show(bar, idOf(li));
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
    field.addEventListener(
      'input',
      () => {
        // A browser can still tell of the last letters when the field has gone.
        if (naming?.field !== field) return;
        if (field.value.includes('\n')) field.value = field.value.replace(/\s*\n\s*/g, ' ');
        mirror();
      },
      options,
    );
    field.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Enter' || composing(event)) return;
        event.preventDefault();
        // It can still be the press that opened the field.
        if (!event.repeat) close({ isBack: true });
      },
      options,
    );
    li.addEventListener(
      'focusout',
      ({ relatedTarget }) => {
        // The window itself can lose the focus and get it back.
        if (!li.contains(relatedTarget as Node) && doc.hasFocus()) close();
      },
      options,
    );
    closeOnEscape(li, () => close({ isCancelled: true, isBack: true }), life.signal);
    doc.addEventListener('scroll', () => place(bar, idOf(li)), {
      ...options,
      capture: true,
      passive: true,
    });
    onSeen(win, () => place(bar, idOf(li)), life.signal);
  }
  /** What it is now, without the letters that nobody has confirmed yet. */
  const stateOf = ({ li, before }: Naming): PlannerEvent => ({
    ...planner.eventOf(li),
    name: before,
  });
  function close({ isCancelled, isBack }: { isCancelled?: boolean; isBack?: boolean } = {}) {
    if (!naming) return;
    heed();
    const { li, field, isNew, before, bar, life } = naming;
    const now = stateOf(naming);
    const typed = field.value.trim();
    naming = undefined;
    life.abort();
    delete li.dataset.naming;
    planner.setName(li, isNew ? typed || before : before);
    if (isBack) boxOf(li)?.focus({ preventScroll: true });
    field.remove();
    followInput(bar);
    bar.hidePopover();
    // It fades first.
    Promise.allSettled(bar.getAnimations().map((fade) => fade.finished)).then(() => bar.remove());
    if (isNew && isCancelled) {
      li.remove();
      planner.refresh();
      if (isBack) root.querySelector<HTMLElement>('[data-part="add"]')?.focus();
    } else if (isNew) planner.ask('add', { ...now, name: typed || before });
    else if (!isCancelled && typed && typed !== before)
      planner.ask('rename', { ...now, name: typed }, { before: now });
  }
  function barFor(li: HTMLLIElement) {
    const bar = made(part(doc, 'div', 'bar'));
    bar.popover = 'manual';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', say('kindLabel'));
    // The field keeps the focus, and a phone its keyboard.
    bar.addEventListener('mousedown', (event) => event.preventDefault());
    for (const { kind, name } of planner.kinds()) {
      const label = doc.createElement('label');
      const radio = doc.createElement('input');
      Object.assign(radio, { type: 'radio', name: 'kind-' + idOf(li), value: kind });
      // It is no field of a form around the days.
      radio.setAttribute('form', '');
      radio.checked = (li.dataset.kind ?? '1') === String(kind);
      radio.setAttribute('aria-label', name);
      label.dataset.kind = String(kind);
      label.append(radio, doc.createElement('i'));
      radio.addEventListener('change', (event) => {
        event.stopPropagation();
        if (!naming) return;
        if (naming.isNew) return void (li.dataset.kind = String(kind));
        heed();
        const before = stateOf(naming);
        put(before.name);
        planner.ask('kind', { ...before, kind }, { before });
        // The page can have said no.
        if (!naming) return;
        const now = naming.li.dataset.kind ?? '1';
        for (const one of bar.querySelectorAll('input')) one.checked = one.value === now;
      });
      bar.append(label);
    }
    bar.append(
      button('clock', 'whenLabel', () => {
        const id = idOf(li);
        close({ isBack: true });
        move(id);
      }),
      button('trash-2', 'deleteLabel', () => {
        if (!naming) return;
        if (naming.isNew) return close({ isCancelled: true, isBack: true });
        heed();
        naming.field.value = naming.before;
        const now = stateOf(naming);
        close({ isBack: true });
        planner.ask('remove', now);
      }),
    );
    return bar;
  }

  /* ---- Another day and time, for whoever does not drag */
  let moving: string | undefined;
  const panel = made(part(doc, 'div', 'panel'));
  panel.popover = 'auto';
  panel.setAttribute('role', 'dialog');
  const selects = ['dayLabel', 'startLabel', 'endLabel'].map((name) => {
    const menu = doc.createElement('div');
    menu.dataset.fui = 'select-menu';
    menu.dataset.search = 'never';
    const label = doc.createElement('label');
    label.textContent = say(name);
    const select = doc.createElement('select');
    menu.append(label, select);
    panel.append(menu);
    return select;
  });
  const [day, start, end] = selects;
  const isMoving = () => panel.matches(':popover-open');
  const keyOf = ({ dataset }: HTMLElement) => dataset.date + ' ' + dataset.column;
  function fill(
    select: HTMLSelectElement,
    options: [value: string, name: string][],
    value: string,
  ) {
    const isSame =
      options.length === select.length &&
      options.every(([value], at) => select.options[at].value === value);
    if (!isSame)
      select.replaceChildren(...options.map(([value, name]) => new win.Option(name, value)));
    select.value = value;
    select.parentElement!.dispatchEvent(new CustomEvent('fui:refresh'));
  }
  /** What the page has is what the fields show, also after a no. */
  function sync() {
    const li = find(moving!);
    if (!li) return panel.hidePopover();
    const { from, to, step } = hours;
    const now = planner.spanOf(li);
    const times = (first: number, last: number, own: number) => {
      const list = new Set([own]);
      for (let at = first; at <= last; at += step) list.add(at);
      return Array.from(list)
        .sort((a, b) => a - b)
        .map((at): [string, string] => [String(at), text.time(at)]);
    };
    const columns = planner.columns();
    fill(
      day,
      columns.map((column) => [keyOf(column), planner.titleOf(column)]),
      keyOf(planner.columnOf(li)),
    );
    day.parentElement!.hidden = columns.length < 2;
    fill(start, times(from, to - step, now.start), String(now.start));
    fill(end, times(now.start + step, to, now.end), String(now.end));
    place(panel, moving!);
  }
  function move(id: string) {
    const li = find(id);
    if (!li) return;
    moving = id;
    if (!panel.isConnected) {
      root.append(panel);
      for (const select of selects)
        stops.push(share(select.parentElement!, ['[data-fui="select-menu"]', enhanceSelectMenu]));
    }
    panel.setAttribute('aria-label', planner.nameOf(li) + ', ' + say('whenLabel'));
    show(panel, id);
    sync();
    panel.querySelector<HTMLElement>('button:not([hidden] *)')?.focus({ preventScroll: true });
  }
  // Only a means to an end, which the page hears of as a change of its events.
  for (const type of ['input', 'change', 'fui:open-change', 'fui:before-open-change'])
    panel.addEventListener(type, (event) => event.stopPropagation(), { signal });
  panel.addEventListener(
    'change',
    ({ target }) => {
      const li = find(moving!);
      const column = planner.columns().find((one) => keyOf(one) === day.value);
      if (!li || !column) return;
      const old = planner.spanOf(li);
      const first = Number(start.value);
      // Another start keeps the length.
      const last = target === start ? first + old.end - old.start : Number(end.value);
      planner.moveTo(li, column, {
        start: first,
        end: Math.min(last, Math.max(hours.to, old.end)),
      });
      sync();
    },
    { signal },
  );
  panel.addEventListener(
    'toggle',
    (event) => {
      if (event.target !== panel || (event as ToggleEvent).newState === 'open') return;
      const li = find(moving!);
      const active = focusedIn(root);
      // The event can be another element than the one that had the focus before.
      if (li && (!active || active === doc.body || panel.contains(active)))
        boxOf(li)?.focus({ preventScroll: true });
    },
    { signal },
  );
  doc.addEventListener('scroll', () => isMoving() && find(moving!) && place(panel, moving!), {
    signal,
    capture: true,
    passive: true,
  });

  /* ---- The menu of an event */
  const menu = made(part(doc, 'div', 'menu'));
  const rows = part(doc, 'div', 'panel');
  const stops: (() => void)[] = [];
  let about: string;
  menu.dataset.fui = 'dropdown';
  rows.popover = 'auto';
  rows.setAttribute('role', 'menu');
  for (const [value, name, icon] of [
    ['rename', 'renameLabel', 'pencil'],
    ['move', 'whenLabel', 'clock'],
    ['remove', 'deleteLabel', 'trash-2'],
  ]) {
    const row = doc.createElement('button');
    row.type = 'button';
    row.dataset.value = value;
    row.setAttribute('role', 'menuitem');
    if (value === 'remove') row.dataset.tone = 'danger';
    row.append(glyph(doc, icon), say(name));
    rows.append(row);
  }
  menu.append(rows);
  for (const type of ['fui:open-change', 'fui:before-open-change', 'fui:dropdown-select'])
    menu.addEventListener(
      type,
      (event) => {
        event.stopPropagation();
        if (type !== 'fui:dropdown-select') return;
        const { value } = (event as CustomEvent<Detail<'fui:dropdown-select'>>).detail;
        const li = find(about);
        if (!li) return;
        if (value === 'rename') name(li);
        if (value === 'move') move(about);
        if (value === 'remove') planner.ask('remove', planner.eventOf(li));
      },
      { signal },
    );
  function showMenu(li: HTMLLIElement, at?: { x: number; y: number }) {
    close();
    about = idOf(li);
    if (!menu.isConnected) {
      root.append(menu);
      stops.push(share(menu, ['[data-fui="dropdown"]', enhanceDropdown]));
    }
    rows.setAttribute('aria-label', planner.nameOf(li));
    const frame = root.getBoundingClientRect();
    const box = li.getBoundingClientRect();
    const { x, y } = at ?? { x: planner.isRtl() ? box.right : box.left, y: box.bottom };
    Object.assign(menu.style, { left: x - frame.left + 'px', top: y - frame.top + 'px' });
    // The focus comes back to where it was.
    boxOf(li)?.focus({ preventScroll: true });
    menu.dispatchEvent(new CustomEvent('fui:set-open', { detail: { open: true } }));
  }

  return {
    name,
    close,
    follow,
    menu: showMenu,
    isOpen: (li?: HTMLElement) => Boolean(naming && (!li || naming.li === li)),
    stop() {
      const { li, field, bar, life, before } = naming ?? {};
      naming = undefined;
      life?.abort();
      if (li) {
        planner.setName(li, before!);
        delete li.dataset.naming;
      }
      for (const stop of stops) stop();
      for (const node of [field, bar, panel, menu]) node?.remove();
    },
  };
}
