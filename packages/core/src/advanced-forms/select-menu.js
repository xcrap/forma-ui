import { fold } from '../fold.js';
import { bindFlyout, partId } from './flyout.js';
import { emitChange, followPointer, formScope, glyph } from './shared.js';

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
  search.placeholder = 'Search options…';
  search.setAttribute('role', 'combobox');
  search.setAttribute('aria-autocomplete', 'list');
  const list = make('div', 'list');
  list.id = prefix + '-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-labelledby', namedBy);
  search.setAttribute('aria-controls', list.id);
  const empty = make('p', 'empty');
  empty.textContent = 'No matching options';
  empty.setAttribute('role', 'status');
  panel.append(search, list, empty);
  const error = make('small', 'error');
  error.hidden = true;
  error.id = prefix + '-error';
  error.setAttribute('role', 'alert');
  root.append(actions, panel, error);
  select.hidden = true;
  root.dataset.enhanced = '';
  let visible = [];
  let active = -1;
  const flyout = bindFlyout(root, trigger, panel, (reason) => {
    search.setAttribute('aria-expanded', 'false');
    search.removeAttribute('aria-activedescendant');
    if (reason === 'escape' || reason === 'selection') trigger.focus({ preventScroll: true });
  });
  function point(index) {
    active = index;
    Array.from(list.children).forEach((row, i) => row.toggleAttribute('data-active', i === index));
    const row = list.children[index];
    if (!row) {
      search.removeAttribute('aria-activedescendant');
      return;
    }
    search.setAttribute('aria-activedescendant', row.id);
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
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
    const rows = visible.map((option, i) => {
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
    list.replaceChildren(...rows);
    empty.hidden = !!rows.length;
    const current = visible.findIndex((option) => option.selected);
    point(current >= 0 ? current : visible.length ? 0 : -1);
  }
  /** The text of a label can change. One around the component also holds its options. */
  function rename() {
    const text = label.cloneNode(true);
    for (const part of text.querySelectorAll('[data-ui="select-menu"], select')) part.remove();
    const name = text.textContent.trim();
    if (wrapped) trigger.setAttribute('aria-label', name);
    clear.setAttribute('aria-label', 'Clear ' + name);
    search.setAttribute('aria-label', 'Search ' + name);
  }
  function sync(reset) {
    rename();
    if (reset === true) error.hidden = true;
    value.textContent =
      select.selectedOptions[0]?.label || root.dataset.placeholder || 'Choose an option…';
    value.toggleAttribute('data-placeholder', !select.value);
    trigger.disabled = select.matches(':disabled');
    clear.disabled = trigger.disabled;
    clear.hidden = !root.hasAttribute('data-clearable') || !select.value;
    const invalid =
      select.getAttribute('aria-invalid') === 'true' || (!error.hidden && !select.validity.valid);
    trigger.setAttribute('aria-invalid', String(invalid));
    if (select.validity.valid) error.hidden = true;
    const description = [select.getAttribute('aria-describedby'), error.hidden ? '' : error.id]
      .filter(Boolean)
      .join(' ');
    if (description) trigger.setAttribute('aria-describedby', description);
    else trigger.removeAttribute('aria-describedby');
    if (trigger.disabled) flyout.close();
    else if (flyout.isOpen) renderOptions();
  }
  function open() {
    if (trigger.disabled) return;
    search.value = '';
    renderOptions();
    panel.style.setProperty('--ui-picker-width', actions.getBoundingClientRect().width + 'px');
    flyout.open();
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
      point((active + (event.key === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length);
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
  listen(select, 'invalid', (event) => {
    event.preventDefault();
    error.textContent = select.validationMessage;
    error.hidden = false;
    sync();
    trigger.focus();
  });
  // Attribute changes cover options populated or disabled after mount as well as
  // native property/attribute updates. React requests ui:refresh for controlled values.
  const observer = new MutationObserver(sync);
  observer.observe(select, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
  });
  sync();
  return () => {
    flyout.close();
    observer.disconnect();
    scope.dispose();
    actions.remove();
    panel.remove();
    error.remove();
    select.hidden = wasHidden;
    if (oldFor === null) label.removeAttribute('for');
    else label.htmlFor = oldFor;
    if (!initialLabelId) label.removeAttribute('id');
    delete root.dataset.enhanced;
  };
}
