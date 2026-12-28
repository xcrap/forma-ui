import { clearProblem, showProblem } from '../../../packages/core/src/index.js';
import { notifyUndo } from '../../../packages/core/src/undo.js';
import { find, say } from './folio.js';

export function choice(value, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('role', 'menuitemradio');
  button.setAttribute('aria-checked', 'false');
  button.dataset.value = value;
  button.textContent = label;
  return button;
}

export function articleViews(list) {
  const menu = find('#views');
  const dialog = find('#view-editor');
  const name = find('#view-name');
  const trigger = find('[popovertarget="views"]');
  const error = 'Could not save your views. Reload to check for changes and try again.';
  const matchingView = () =>
    (list.viewParams && list.views.find((v) => v.params === list.viewParams)?.name) || '';
  let active = matchingView();
  let renaming = false;
  const note = document.createElement('small');
  note.dataset.fui = 'text';
  note.dataset.size = 'sm';
  note.dataset.tone = 'muted';
  note.textContent = 'Edited';
  function refresh() {
    const current = list.views.find((view) => view.name === active);
    const changed = current && list.viewParams !== current.params;
    trigger.setAttribute(
      'aria-label',
      current ? 'Views, ' + active + (changed ? ', Edited' : '') : 'Views',
    );
    find('#edited').hidden = !changed;
    if (!changed) note.remove();
    find('#view-title').textContent = current?.name ?? 'Views';
    find('[data-value="update"]', menu).hidden = !changed;
    find('[data-value="rename"]', menu).hidden = !current;
    find('[data-value="delete"]', menu).hidden = !current;
    for (const row of menu.querySelectorAll('[role=menuitemradio]')) {
      const chosen = row.dataset.value === 'view:' + active && (!!active || !list.viewParams);
      row.setAttribute('aria-checked', String(chosen));
      if (chosen && changed && !row.contains(note)) row.firstElementChild.append(note);
    }
  }
  function rebuild() {
    for (const row of menu.querySelectorAll('[role=menuitemradio]')) row.remove();
    menu.prepend(
      choice('view:', 'All articles'),
      ...list.views.map(({ name }) => {
        const row = choice('view:' + name, '');
        const label = document.createElement('span');
        label.textContent = name;
        row.append(label);
        return row;
      }),
    );
    refresh();
  }
  rebuild();
  list.subscribe(refresh);
  window.addEventListener('popstate', () => {
    active = matchingView();
    refresh();
  });
  dialog.addEventListener('close', () => trigger.focus({ preventScroll: true }));
  name.oninput = () => clearProblem(name);
  find('form', dialog).onsubmit = (event) => {
    event.preventDefault();
    const next = name.value.trim();
    if (!next) return showProblem(name, { message: 'Enter a name' });
    if (renaming && next === active) return dialog.close();
    if (
      list.views.some((v) => v.name.toLowerCase() === next.toLowerCase()) ||
      next.toLowerCase() === 'all articles'
    )
      return showProblem(name, { message: 'Name already used' });
    if (!(renaming ? list.renameView(active, next) : list.saveView(next)))
      return showProblem(name, { message: error });
    active = next;
    rebuild();
    dialog.close();
  };
  find('#view-menu').addEventListener('fui:dropdown-select', async ({ detail: { value } }) => {
    if (value.startsWith('view:')) {
      active = value.slice(5);
      list.applyView(active);
      refresh();
    } else if (value === 'save' || value === 'rename') {
      renaming = value === 'rename';
      find('#view-heading').textContent = renaming ? 'Rename view' : 'Save view';
      clearProblem(name);
      name.value = renaming ? active : '';
      dialog.showModal();
      name.select();
    } else if (value === 'update') {
      if (!list.saveView(active)) say(error);
    } else if (value === 'delete') {
      const removed = list.views.find((view) => view.name === active);
      if (!removed || !list.deleteView(active)) return say(error);
      active = '';
      rebuild();
      notifyUndo('View deleted', {
        success: 'View restored',
        undo() {
          if (
            list.views.some((v) => v.name.toLowerCase() === removed.name.toLowerCase()) ||
            !list.saveView(removed.name, removed.params)
          )
            throw new Error(error);
          if (!active && list.viewParams === removed.params) active = removed.name;
          rebuild();
        },
      });
    } else if (value === 'copy') {
      const address = new URL(list.href(), location.href).href;
      try {
        await navigator.clipboard.writeText(address);
        say('Link copied');
      } catch {
        const share = find('#share');
        const url = find('input', share);
        url.value = address;
        share.showModal();
        url.select();
      }
    }
  });
}
