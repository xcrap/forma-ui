import { fold } from '../fold.js';
import { clearProblem, standFor } from '../validation.js';
import { bindFlyout, partId } from './flyout.js';
import { emitChange, followPointer, formScope, glyph, scrollToRow, wordOf } from './shared.js';

// Keep the real select as the form control. The searchable view can be detached
// without losing its value, required constraint, option list or form owner.
export function enhanceSelectMenu(root) {
  const select = root.querySelector('select');
  // A field around the component can bring the label.
  const label = root.querySelector('label') ?? select?.labels[0];
  if (!select || !label || select.multiple) return () => {};
  const doc = root.ownerDocument;
  const prefix = partId('select-menu');
  const oldFor = label.getAttribute('for');
  const wrapped = label.contains(root);
  const wasHidden = select.hidden;
  const initialLabelId = label.id;
  if (!label.id) label.id = prefix + '-label';
  const make = (tag, part) => {
    const el = doc.createElement(tag);
    el.dataset.part = part;
    return el;
  };
  const actions = make('div', 'actions');
  const trigger = make('button', 'trigger');
  trigger.type = 'button';
  trigger.id = prefix + '-trigger';
  trigger.dataset.ui = 'select';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');
  const value = make('span', 'value');
  value.id = prefix + '-value';
  trigger.append(value);
  const namedBy = wrapped ? trigger.id : label.id;
  trigger.setAttribute('aria-labelledby', namedBy + ' ' + value.id);
  label.htmlFor = trigger.id;
  const clear = make('button', 'clear');
  clear.type = 'button';
  const cross = glyph(doc, 'x');
  cross.dataset.part = 'clear-icon';
  clear.append(cross);
  actions.append(trigger, clear);
  const panel = make('div', 'picker');
  panel.id = prefix + '-picker';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', namedBy);
  trigger.setAttribute('aria-controls', panel.id);
  const search = make('input', 'search');
  search.type = 'text';
  search.autocomplete = 'off';
  search.spellcheck = false;
  search.dataset.ui = 'input';
  search.placeholder = wordOf(root, 'searchLabel', 'Search options…');
  search.setAttribute('role', 'combobox');
  search.setAttribute('aria-autocomplete', 'list');
  const list = make('div', 'list');
  list.id = prefix + '-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-labelledby', namedBy);
  search.setAttribute('aria-controls', list.id);
  const empty = make('p', 'empty');
  empty.textContent = wordOf(root, 'emptyLabel', 'No matching options');
  empty.setAttribute('role', 'status');
  panel.append(search, list, empty);
  root.append(actions, panel);
  select.hidden = true;
  root.dataset.enhanced = '';
  // Problems with the value show on the button that people see.
  const stand = standFor(select, trigger);
  let visible = [];
  let rows = [];
  let active = -1;
  let described = [];
  const flyout = bindFlyout(
    root,
    trigger,
    panel,
    (reason) => {
      search.setAttribute('aria-expanded', 'false');
      search.removeAttribute('aria-activedescendant');
      if (reason === 'escape' || reason === 'selection') trigger.focus({ preventScroll: true });
    },
    { reference: actions, shrinks: true },
  );
  function point(index, reveal) {
    active = index;
    rows.forEach((row, i) => row.toggleAttribute('data-active', i === index));
    const row = rows[index];
    if (!row) {
      search.removeAttribute('aria-activedescendant');
      return;
    }
    search.setAttribute('aria-activedescendant', row.id);
    if (reveal) scrollToRow(list, row);
  }
  function renderOptions() {
    const query = fold(search.value.trim());
    visible = Array.from(select.options).filter(
      (option) =>
        option.value !== '' &&
        !option.matches(':disabled') &&
        fold(
          [option.label, option.dataset.description, option.dataset.keywords].join(' '),
        ).includes(query),
    );
    rows = visible.map((option, i) => {
      const row = make('div', 'option');
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(option.selected));
      row.id = prefix + '-option-' + i;
      row.dataset.index = String(i);
      if (option.dataset.icon) {
        const icon = glyph(doc, option.dataset.icon);
        icon.dataset.part = 'symbol';
        row.append(icon);
      }
      const text = make('span', 'option-text');
      text.textContent = option.label;
      if (option.dataset.description) {
        const description = doc.createElement('small');
        description.textContent = option.dataset.description;
        text.append(description);
      }
      row.append(text);
      return row;
    });
    list.replaceChildren();
    let set;
    for (const [i, row] of rows.entries()) {
      const { parentElement: group } = visible[i];
      if (!group.matches('optgroup')) set = undefined;
      else if (set?.source !== group) {
        set = { source: group, element: make('div', 'group') };
        set.element.setAttribute('role', 'group');
        set.element.setAttribute('aria-label', group.label);
        const name = make('span', 'group-label');
        name.setAttribute('aria-hidden', 'true');
        name.textContent = group.label;
        set.element.append(name);
        list.append(set.element);
      }
      (set?.element ?? list).append(row);
    }
    const loading = root.hasAttribute('data-loading');
    empty.toggleAttribute('data-busy', loading);
    empty.textContent = loading
      ? wordOf(root, 'loadingLabel', 'Loading options…')
      : wordOf(root, 'emptyLabel', 'No matching options');
    empty.hidden = !!rows.length;
    const current = visible.findIndex((option) => option.selected);
    point(current >= 0 ? current : visible.length ? 0 : -1, true);
  }
  /** The text of a label can change. One around the component also holds its options. */
  function rename() {
    const text = label.cloneNode(true);
    for (const part of text.querySelectorAll('[data-ui="select-menu"], select')) part.remove();
    const name = text.textContent.trim();
    if (wrapped) trigger.setAttribute('aria-label', name);
    clear.setAttribute('aria-label', wordOf(root, 'clearLabel', 'Clear') + ' ' + name);
    search.setAttribute('aria-label', wordOf(root, 'searchLabel', 'Search ' + name));
  }
  /** Only a change is written, because validation.js follows these attributes as well. */
  function copy(name, text) {
    if ((trigger.getAttribute(name) ?? '') === text) return;
    if (text) trigger.setAttribute(name, text);
    else trigger.removeAttribute(name);
  }
  function sync() {
    rename();
    value.textContent =
      select.selectedOptions[0]?.label || root.dataset.placeholder || 'Choose an option…';
    value.toggleAttribute('data-placeholder', !select.value);
    trigger.disabled = select.matches(':disabled');
    clear.disabled = trigger.disabled;
    clear.hidden = !root.hasAttribute('data-clearable') || !select.value;
    // A control that is switched off has nothing to fix.
    if (trigger.disabled) clearProblem(select);
    copy('aria-invalid', String(select.getAttribute('aria-invalid') === 'true'));
    // Leaves alone the message of a problem, which adds itself.
    const others = (trigger.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter((id) => id && !described.includes(id));
    described = (select.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
    copy('aria-describedby', [...new Set([...described, ...others])].join(' '));
    if (trigger.disabled) flyout.close();
    else if (flyout.isOpen) renderOptions();
  }
  function open() {
    if (trigger.disabled) return;
    search.value = '';
    panel.style.removeProperty('block-size');
    renderOptions();
    panel.style.setProperty('--ui-picker-width', actions.getBoundingClientRect().width + 'px');
    flyout.open();
    // The list can only scroll to the chosen option once it is on the page.
    point(active, true);
    // The panel keeps its size while a search shortens the list.
    if (panel.dataset.placement === 'floating') panel.style.blockSize = panel.offsetHeight + 'px';
    search.setAttribute('aria-expanded', 'true');
    search.focus({ preventScroll: true });
  }
  function choose(option) {
    if (option && !option.matches(':disabled')) {
      select.value = option.value;
      emitChange(select);
    }
    flyout.close('selection');
    sync();
  }
  const scope = formScope(root, select, sync);
  const listen = (node, type, handler) => node.addEventListener(type, handler, scope.options);
  listen(trigger, 'click', () => (flyout.isOpen ? flyout.close() : open()));
  listen(trigger, 'keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open();
    }
  });
  listen(search, 'input', renderOptions);
  listen(search, 'keydown', (event) => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (visible.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      point(
        (active + (event.key === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length,
        true,
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (active >= 0) choose(visible[active]);
    }
  });
  followPointer(list, point, scope.options);
  listen(list, 'pointerdown', (event) => event.preventDefault());
  listen(list, 'click', (event) => {
    const row = event.target.closest('[role="option"]');
    if (row) choose(visible[Number(row.dataset.index)]);
  });
  // The label would press the trigger after every click inside it, also one on an option.
  if (wrapped)
    listen(label, 'click', (event) => {
      if (event.target.closest('a, button, input')) return;
      event.preventDefault();
      if (!root.contains(event.target)) trigger.focus();
    });
  listen(clear, 'click', () => {
    select.value = '';
    emitChange(select);
    sync();
    trigger.focus();
  });
  listen(select, 'change', sync);
  // Attribute changes cover options populated or disabled after mount as well as
  // native property/attribute updates. React requests ui:refresh for controlled values.
  const observer = new MutationObserver(sync);
  observer.observe(select, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
  });
  observer.observe(root, { attributeFilter: ['data-loading', 'data-placeholder'] });
  sync();
  return () => {
    flyout.close();
    stand();
    observer.disconnect();
    scope.dispose();
    actions.remove();
    panel.remove();
    select.hidden = wasHidden;
    if (oldFor === null) label.removeAttribute('for');
    else label.htmlFor = oldFor;
    if (!initialLabelId) label.removeAttribute('id');
    delete root.dataset.enhanced;
  };
}
