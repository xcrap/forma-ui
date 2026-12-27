import { followInput } from '../by-key.js';
import type { Listen } from '../events.js';
import { composing } from '../composing.js';
import { made } from '../enhance.js';
import { fold, folder } from '../fold.js';
import { longList } from '../long-list.js';
import { clearProblem, standFor } from '../validation.js';
import { bindFlyout, partId } from './flyout.js';
import { word } from '../words.js';
import {
  emitChange,
  fillList,
  followPointer,
  formScope,
  glyph,
  part,
  rowOf,
  scrollToRow,
  symbolOf,
} from './shared.js';

/**
 * A page that was saved and is shown again has the select as it was left: out of sight, with a label
 * for a button that is gone. Both go back to how the page wrote them.
 */
function mend(root: HTMLElement, select: HTMLSelectElement) {
  const { id } = select;
  const named =
    id &&
    (root.getRootNode() as Document | ShadowRoot).querySelector<HTMLLabelElement>(
      `label[data-select-id="${CSS.escape(id)}"]`,
    );
  for (const label of [named, root.closest<HTMLLabelElement>('label[data-select-id]')]) {
    if (!label) continue;
    if (label.dataset.selectId) label.htmlFor = label.dataset.selectId;
    else label.removeAttribute('for');
    delete label.dataset.selectId;
  }
  select.hidden = false;
  delete root.dataset.enhanced;
}

// Keep the real select as the form control. The searchable view can be detached
// without losing its value, required constraint, option list or form owner.
export function enhanceSelectMenu(root: HTMLElement) {
  const select = root.querySelector('select')!;
  if (select && root.dataset.enhanced !== undefined) mend(root, select);
  // A field around the component can bring the label.
  const label = root.querySelector('label') ?? select?.labels[0];
  // The name can be one that only assistive technology hears. It wins over the label, as on any
  // control, and it can come later.
  const findTold = () =>
    ['aria-labelledby', 'aria-label'].find((name) => select?.getAttribute(name)?.trim());
  let told = findTold();
  if (!select || !(label || told)) return () => {};
  // A list of several stays open while its rows are ticked, and the button counts them.
  const several = select.multiple;
  const doc = root.ownerDocument;
  const prefix = partId('select-menu');
  const oldFor = label?.getAttribute('for');
  const wrapped = Boolean(label?.contains(root));
  const wasHidden = select.hidden;
  const initialLabelId = label?.id;
  if (label && !label.id) label.id = prefix + '-label';
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string) =>
    part(doc, tag, name);
  const actions = make('div', 'actions');
  const trigger = make('button', 'trigger');
  trigger.type = 'button';
  trigger.id = prefix + '-trigger';
  trigger.dataset.fui = 'select';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');
  const value = make('span', 'value');
  value.id = prefix + '-value';
  // In a toolbar the button carries its own label, before the value.
  const inline = root.dataset.layout === 'inline';
  const name = make('span', 'name');
  // The space keeps the visible words the same as the name that is read out.
  if (inline && (!told || root.contains(label))) trigger.append(name, ' ');
  trigger.append(value);
  // The whole name of the choice, where the button shows a shorter one.
  const whole = make('span', 'sr-label');
  whole.id = prefix + '-whole';
  whole.hidden = true;
  let namedBy: string | undefined;
  if (label) {
    label.htmlFor = trigger.id;
    // What it was for, see mend().
    label.dataset.selectId = oldFor ?? '';
  }
  const clear = make('button', 'clear');
  clear.type = 'button';
  const cross = glyph(doc, 'x');
  cross.dataset.part = 'clear-icon';
  clear.append(cross);
  actions.append(trigger, clear, whole);
  const panel = make('div', 'picker');
  panel.id = prefix + '-picker';
  panel.setAttribute('role', 'dialog');
  trigger.setAttribute('aria-controls', panel.id);
  const search = make('input', 'search');
  search.type = 'text';
  search.autocomplete = 'off';
  search.spellcheck = false;
  search.dataset.fui = 'input';
  search.setAttribute('role', 'combobox');
  search.setAttribute('aria-autocomplete', 'list');
  const list = make('div', 'list');
  list.id = prefix + '-list';
  list.setAttribute('role', 'listbox');
  if (several) list.setAttribute('aria-multiselectable', 'true');
  search.setAttribute('aria-controls', list.id);
  const empty = make('p', 'empty');
  empty.setAttribute('role', 'status');
  panel.append(search, list, empty);
  root.append(made(actions), made(panel));
  // Inside another field, such as the one for a telephone number, the list is as wide as that.
  const frame = root.closest<HTMLElement>('[data-part="phone-fields"]') ?? actions;
  select.hidden = true;
  root.dataset.enhanced = '';
  // Problems with the value show on the button that people see.
  const stand = standFor(select, trigger);
  // What has the focus while the list is open. A short list needs no search and takes it itself.
  let keys: HTMLElement = search;
  let typed = '';
  let typing: number;
  let visible: HTMLOptionElement[] = [];
  let rows: HTMLElement[] = [];
  let active = -1;
  const wordsIn = folder();
  const long = longList(list, '[role="option"]', { fits: frame === actions });
  // What the list shows and what was chosen then, and whether someone is on their way through it.
  const drawn = new WeakMap<
    HTMLOptionElement,
    {
      row: HTMLElement;
      view: (string | boolean | undefined)[];
      group?: HTMLOptGroupElement | null;
      name?: string;
    }
  >();
  let busy: boolean | undefined;
  let chosen: number | undefined;
  let moved = false;
  let described: string[] = [];
  const flyout = bindFlyout(
    root,
    trigger,
    panel,
    (reason) => {
      search.setAttribute('aria-expanded', 'false');
      keys.removeAttribute('aria-activedescendant');
      if (reason === 'escape' || reason === 'selection') trigger.focus({ preventScroll: true });
    },
    { reference: frame, shrinks: true },
  );
  const searches = () => {
    const wish = root.dataset.search ?? (inline ? 'auto' : 'always');
    return wish === 'auto' ? select.options.length > 8 : wish !== 'never';
  };
  /** An empty option is a choice too, unless it only stands for "nothing chosen yet". */
  const chooses = (option: HTMLOptionElement) =>
    option.value !== '' ||
    !(
      several ||
      select.required ||
      option.disabled ||
      option.hidden ||
      root.hasAttribute('data-clearable') ||
      (!inline && option.label === (root.dataset.placeholder ?? ''))
    );
  const groupOf = (option: HTMLOptionElement) =>
    option.parentNode === select ? null : option.closest('optgroup');
  // An option can be out of reach by itself or with its whole group.
  const isOff = (option: HTMLOptionElement) =>
    option.disabled || Boolean(groupOf(option)?.disabled);
  const searchedIn = (option: HTMLOptionElement) => {
    const { description, keywords } = option.dataset;
    return wordsIn(option, [option.label, description, keywords].join(' '));
  };
  /** The closest option in one direction that can be chosen. After the last one comes the first. */
  function reach(index: number, step: number) {
    const { length } = visible;
    for (let turn = 0; turn < length; turn++, index += step) {
      const at = ((index % length) + length) % length;
      if (!isOff(visible[at])) return at;
    }
    return -1;
  }
  function point(index: number, reveal?: boolean) {
    const row = rows[index];
    if (row !== rows[active]) rows[active]?.removeAttribute('data-active');
    active = index;
    row?.setAttribute('data-active', '');
    if (!row) {
      keys.removeAttribute('aria-activedescendant');
      return;
    }
    keys.setAttribute('aria-activedescendant', row.id);
    if (reveal && !panel.hidden) scrollToRow(list, row);
  }
  function move(index: number, reveal?: boolean) {
    moved = true;
    point(index, reveal);
  }
  /** With `restart` the place is lost: a list that opens, or that is searched. */
  function renderOptions(restart?: boolean) {
    if (restart) moved = false;
    const held = moved ? visible[active] : undefined;
    // The page can look for the options itself, on a server for example.
    const query = root.dataset.filter === 'none' ? '' : fold(search.value.trim());
    visible = Array.from(select.options).filter(
      (option) =>
        chooses(option) && !option.hidden && (!query || searchedIn(option).includes(query)),
    );
    const loading = root.hasAttribute('data-loading');
    const { selectedIndex } = select;
    const scrollTop = held && list.scrollTop;
    // Keep an option's row across searches. Only its visible contents require a new
    // element. Its position and tick can change without redrawing the rest.
    let changed = rows.length !== visible.length;
    const next = visible.map((option, i) => {
      const { dataset, label, selected } = option;
      const group = groupOf(option);
      const disabled = isOff(option);
      const view = [
        option.value,
        label,
        dataset.icon,
        dataset.flag,
        dataset.image,
        dataset.description,
        disabled,
      ];
      let previous = drawn.get(option);
      if (!previous || view.some((value, at) => value !== previous!.view[at])) {
        const row = rowOf(doc, prefix + '-option', i, selected, dataset, label);
        (row.lastChild as Element).prepend(label);
        if (disabled) row.setAttribute('aria-disabled', 'true');
        previous = { row, view };
        drawn.set(option, previous);
      }
      const { row } = previous;
      if (row !== rows[i] || previous.group !== group || previous.name !== group?.label) {
        changed = true;
        previous.group = group;
        previous.name = group?.label;
        if (row.dataset.index !== String(i)) {
          row.dataset.index = String(i);
          row.id = prefix + '-option-' + i;
        }
      }
      describe(row, 'aria-selected', String(selected));
      return row;
    });
    if (changed) {
      rows[active]?.removeAttribute('data-active');
      rows = next;
      fillList(list, rows, (i) => {
        const group = groupOf(visible[i]);
        return group && { key: group, name: group.label };
      });
      long.arrange();
    } else if (busy === loading && !restart && (several || selectedIndex === chosen)) return;
    busy = loading;
    chosen = selectedIndex;
    empty.toggleAttribute('data-busy', loading);
    empty.hidden = !!rows.length;
    const kept = held ? visible.findIndex((option) => option.value === held.value) : -1;
    if (kept >= 0 && !isOff(visible[kept])) {
      list.scrollTop = scrollTop!;
      point(kept, true);
      return;
    }
    const current = visible.findIndex((option) => option.selected);
    point(reach(Math.max(current, 0), 1), true);
  }
  /** What the select is called. A label around the component also holds its options. */
  function wordsOf(visibleLabel: string) {
    if (told === 'aria-label') return (select.getAttribute(told) ?? '').trim();
    if (told) {
      const nodes = namedBy!
        .split(/\s+/)
        .map((id) => (root.getRootNode() as Document | ShadowRoot).getElementById?.(id));
      return nodes.map((node) => node?.textContent.trim() ?? '').join(' ');
    }
    return visibleLabel;
  }
  // A wrapping label can contain thousands of options. Visit only its own text.
  function textOf(label: HTMLElement) {
    let text = '';
    for (const child of label.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) text += (child as Text).data;
      else if (
        (child as Partial<Element>).matches &&
        !(child as Element).matches('[data-fui="select-menu"], select')
      )
        text += textOf(child as HTMLElement);
    }
    return text;
  }
  // Only a change is written. A page can ask for this after every render, and the browser would
  // work out the look of each button again. validation.js follows some of the attributes as well.
  function say(node: HTMLElement, text: string) {
    if (node.textContent !== text) node.textContent = text;
  }
  function describe(node: HTMLElement, name: string, text: string | null | undefined) {
    if ((node.getAttribute(name) ?? '') === text) return;
    if (text) node.setAttribute(name, text);
    else node.removeAttribute(name);
  }
  /** The text of a label can change, and so can the words that the page has for this one. */
  function rename() {
    told = findTold() ?? (label ? undefined : told);
    if (told === 'aria-labelledby') namedBy = select.getAttribute(told) ?? namedBy;
    else namedBy = told || wrapped ? trigger.id : label.id;
    describe(panel, 'aria-labelledby', namedBy);
    describe(list, 'aria-labelledby', namedBy);
    const visibleLabel = label && textOf(label).trim();
    const words = wordsOf(visibleLabel);
    // What people see on the button stays the label.
    say(name, visibleLabel ?? words);
    describe(trigger, 'aria-label', namedBy === trigger.id ? words : '');
    describe(clear, 'aria-label', word(root, 'clearLabel', { name: words }));
    describe(
      search,
      'aria-label',
      word(root, ['searchFieldLabel', 'searchLabel'], { field: words }),
    );
    describe(search, 'placeholder', word(root, 'searchLabel'));
    const loading = root.hasAttribute('data-loading');
    say(empty, word(root, loading ? 'loadingLabel' : 'emptyLabel'));
  }
  let symbol: HTMLElement | undefined;
  let shown: string | undefined;
  function showSymbol(option: HTMLOptionElement) {
    const { icon, flag, image } = option?.dataset ?? {};
    const now = JSON.stringify([icon, flag, image, option?.label]);
    if (now === shown) return;
    shown = now;
    symbol?.remove();
    symbol = option && symbolOf(doc, option.dataset, option.label);
    if (symbol) value.before(symbol);
  }
  function sync() {
    rename();
    const all = Array.from(select.selectedOptions).filter((option) => !several || chooses(option));
    const count = all.length;
    // More than one have no name together, only a number.
    const [chosen] = count > 1 ? [] : all;
    const { shortLabel } = chosen?.dataset ?? {};
    say(
      value,
      shortLabel || chosen?.label || word(root, count ? 'countLabel' : 'placeholder', { count }),
    );
    // The words on the button are a part of its name, or nobody could press it by saying them.
    const isSaid = !shortLabel || chosen.label.includes(shortLabel);
    say(whole, shortLabel ? chosen.label + (isSaid ? '' : ' ' + shortLabel) : '');
    describe(trigger, 'aria-labelledby', namedBy + ' ' + (shortLabel ? whole : value).id);
    // In a toolbar, "All" is an answer like the others.
    const isEmpty = several ? !count && !inline : !select.value && !(chosen && chooses(chosen));
    value.toggleAttribute('data-placeholder', isEmpty);
    showSymbol(chosen);
    const isUsed = several ? count > 0 : Boolean(select.value);
    trigger.toggleAttribute(
      'data-active',
      inline && isUsed && (several || select.selectedIndex > 0),
    );
    trigger.disabled = select.matches(':disabled');
    clear.disabled = trigger.disabled;
    clear.toggleAttribute('hidden', !root.hasAttribute('data-clearable') || !isUsed);
    // A control that is switched off has nothing to fix.
    if (trigger.disabled) clearProblem(select);
    describe(trigger, 'aria-invalid', String(select.getAttribute('aria-invalid') === 'true'));
    // Leaves alone the message of a problem, which adds itself.
    const others = (trigger.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter((id) => id && !described.includes(id));
    described = (select.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
    describe(trigger, 'aria-describedby', [...new Set([...described, ...others])].join(' '));
    if (trigger.disabled) flyout.close();
    else if (flyout.isOpen) renderOptions();
  }
  function open() {
    if (trigger.disabled) return;
    search.value = '';
    typed = '';
    search.hidden = !searches();
    keys = search.hidden ? list : search;
    trigger.setAttribute('aria-haspopup', search.hidden ? 'listbox' : 'dialog');
    if (search.hidden) list.tabIndex = -1;
    else list.removeAttribute('tabindex');
    panel.style.removeProperty('block-size');
    panel.style.removeProperty('inline-size');
    if (!inline)
      panel.style.setProperty('--_picker-width', frame.getBoundingClientRect().width + 'px');
    flyout.open(() => renderOptions(true));
    long.measure();
    // As wide as its longest option, also while a search leaves only short ones.
    // Rounded down, that option would not fit in its line.
    if (frame === actions)
      panel.style.inlineSize = Math.ceil(parseFloat(getComputedStyle(panel).width)) + 'px';
    // The list can only scroll to the chosen option once it is on the page.
    point(active, true);
    // The panel keeps its size while a search shortens the list.
    if (panel.dataset.placement === 'floating') panel.style.blockSize = panel.offsetHeight + 'px';
    search.setAttribute('aria-expanded', 'true');
    keys.focus({ preventScroll: true });
  }
  // All three actions sync once the page has handled input and change. Its
  // handlers can restore the old choice or replace the options entirely.
  let notifying = false;
  function notify() {
    notifying = true;
    try {
      emitChange(select);
    } finally {
      notifying = false;
    }
  }
  function choose(index: number) {
    const option = visible[index];
    if (!option || isOff(option)) return;
    if (several) {
      // A tick that a key sets is there at once.
      followInput(panel);
      // A finger has pointed at nothing before.
      move(index);
      option.selected = !option.selected;
      notify();
      sync();
      // Such a button grows with its words, and can go to another line with its list.
      if (flyout.isOpen && (inline || root.closest<HTMLElement>('[data-full-width="false"]')))
        flyout.open();
      return;
    }
    // As in a native select, the choice that is there already is no change.
    if (!option.selected) {
      select.value = option.value;
      notify();
    }
    flyout.close('selection');
    sync();
  }
  const scope = formScope(root, select, sync);
  const listen: Listen = (node, type, handler) =>
    node.addEventListener(type, handler as EventListener, scope.options);
  listen(trigger, 'click', () => (flyout.isOpen ? flyout.close() : open()));
  listen(trigger, 'keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open();
    }
  });
  listen(search, 'input', () => {
    // Chrome keeps the fade of a list that was scrolled, even once all its rows fit.
    list.style.animation = 'none';
    // Another search starts at its first match.
    renderOptions(true);
    list.style.removeProperty('animation');
    const detail = { query: search.value };
    root.dispatchEvent(new CustomEvent('fui:search', { bubbles: true, detail }));
  });
  /** Letters lead to the option that starts with them, as in a native select. */
  function jump(event: KeyboardEvent) {
    const { key } = event;
    if (key === 'Home' || key === 'End') {
      event.preventDefault();
      move(key === 'Home' ? reach(0, 1) : reach(visible.length - 1, -1), true);
    } else if (key === ' ' && !typed) {
      event.preventDefault();
      choose(active);
    } else if (key.length === 1) {
      event.preventDefault();
      typed += fold(key);
      clearTimeout(typing);
      typing = setTimeout(() => (typed = ''), 700);
      // One letter again and again goes through the options that start with it.
      const same = [...typed].every((letter) => letter === typed[0]);
      const start = active + (same ? 1 : 0);
      const { length } = visible;
      const order = [...visible.keys()].map((i) => (i + start + length) % length);
      const wanted = same ? typed[0] : typed;
      const found = order.find(
        (i) => !isOff(visible[i]) && fold(visible[i].label).startsWith(wanted),
      );
      if (found !== undefined) move(found, true);
    } else if (key === 'Tab') flyout.close('selection');
  }
  listen(panel, 'keydown', (event) => {
    if (event.target !== keys) return;
    if (composing(event) || event.altKey || event.ctrlKey || event.metaKey) return;
    if (visible.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      move(reach(active + step, step), true);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(active);
      // The next letters look for another one.
      if (several && keys === search) search.select();
    } else if (several && event.key === ' ' && keys === search && !search.value) {
      // No name starts with a space, so in an empty search it ticks.
      event.preventDefault();
      choose(active);
    } else if (keys === list) jump(event);
  });
  followPointer(list, move, scope.options);
  listen(list, 'pointerdown', (event) => event.preventDefault());
  listen(list, 'click', (event) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    if (row) choose(Number(row.dataset.index));
  });
  // The label would press the trigger after every click inside it, also one on an option.
  if (wrapped)
    listen(label, 'click', (event) => {
      if ((event.target as HTMLElement).closest<HTMLElement>('a, button, input')) return;
      event.preventDefault();
      if (!root.contains(event.target as Node)) trigger.focus();
    });
  listen(clear, 'click', () => {
    if (several) select.selectedIndex = -1;
    else select.value = '';
    notify();
    sync();
    trigger.focus();
  });
  listen(select, 'change', () => {
    if (!notifying) sync();
  });
  // Attribute changes cover options populated or disabled after mount as well as
  // native property/attribute updates. React requests fui:refresh for controlled values.
  const observer = new MutationObserver(sync);
  observer.observe(select, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
  });
  observer.observe(root, {
    attributeFilter: ['data-loading', 'data-placeholder', 'data-empty-label', 'data-search-label'],
  });
  sync();
  return () => {
    clearTimeout(typing);
    flyout.close();
    stand();
    observer.disconnect();
    scope.dispose();
    actions.remove();
    panel.remove();
    select.hidden = wasHidden;
    delete label?.dataset.selectId;
    // Unless the page has meanwhile given the select another id, and the label with it.
    if (label?.htmlFor === trigger.id) {
      if (oldFor === null) label.removeAttribute('for');
      else label.htmlFor = oldFor;
    }
    if (label && !initialLabelId) label.removeAttribute('id');
    delete root.dataset.enhanced;
  };
}
