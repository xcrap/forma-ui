import { enhance, notify, whenReady, reportProblems } from '../../../packages/core/src/index.js';
import {
  readAppearance,
  saveAppearance,
  watchAppearance,
} from '../../../packages/core/src/theme.js';
import { desk } from './data.js';

export const find = (selector, root = document) => root.querySelector(selector);
export const copy = (selector) => find(selector).content.firstElementChild.cloneNode(true);
export const say = (message) => notify(find('#messages'), message);
export const count = (value) => value.toLocaleString('en-GB');
export function picture(img, photo) {
  img.alt = photo.alt;
  img.src =
    photo.image ?? new URL('../art/' + photo.id + '.webp', find('[data-fui="brand"]').href).href;
}

export function submit(form, write) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!reportProblems(form) || form.hasAttribute('aria-busy')) return;
    form.setAttribute('aria-busy', 'true');
    try {
      const error = await write(new FormData(form));
      find('[role="alert"]', form).textContent = error ?? '';
    } finally {
      form.removeAttribute('aria-busy');
    }
  });
}

// Read the record before the built-in dialog trigger opens it.
export function edit(dialog, fill) {
  document.addEventListener(
    'click',
    (event) => {
      const trigger = event.target.closest('[data-dialog-open="' + dialog.id + '"]');
      if (!trigger) return;
      find('form', dialog).reset();
      find('[role="alert"]', dialog).textContent = '';
      fill(trigger.dataset.id);
    },
    true,
  );
}

export function start() {
  find('#publication').textContent = desk.name;
  const panel = find('#mode');
  const paint = (theme) => {
    document.documentElement.dataset.theme = theme;
    for (const item of panel.children)
      item.setAttribute('aria-checked', String(item.dataset.value === theme));
    find('[data-part="actions"] [data-fui="icon"]').dataset.icon =
      theme === 'dark' ? 'moon' : 'sun';
  };
  panel.parentElement.addEventListener('fui:dropdown-select', (event) =>
    saveAppearance(event.detail.value),
  );
  paint(readAppearance());
  watchAppearance(paint);
  enhance();
  void whenReady(find('#main')).then(() => {
    document.documentElement.dataset.filled = '';
  });
}
