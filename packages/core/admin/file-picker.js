import { fileSize } from '../src/file-size.js';
import { localeOf } from '../src/locale.js';

const activePickers = new WeakMap();

/** Display the native selection alongside the form control; callers retain ownership of upload. */
export function enhanceFilePicker(root) {
  const input = root.querySelector('input[type="file"]');
  const list = root.querySelector('[data-file-list]');
  if (!input || !list) return () => {};

  let picker = activePickers.get(root);
  if (!picker) {
    const document = root.ownerDocument;
    const form = input.form;
    const render = () => {
      const rows = document.createDocumentFragment();
      for (const file of input.files) {
        const row = document.createElement('li');
        const name = document.createElement('span');
        const size = document.createElement('small');
        name.textContent = file.name;
        size.textContent = fileSize(file.size, localeOf(root));
        row.append(name, size);
        rows.append(row);
      }
      list.replaceChildren(rows);
    };
    // The reset event fires before the browser clears the input's files.
    let resetTimer;
    const onReset = () => {
      clearTimeout(resetTimer);
      resetTimer = setTimeout(render, 0);
    };
    input.addEventListener('change', render);
    form?.addEventListener('reset', onReset);
    render();
    picker = {
      owners: 0,
      remove() {
        clearTimeout(resetTimer);
        input.removeEventListener('change', render);
        form?.removeEventListener('reset', onReset);
        activePickers.delete(root);
      },
    };
    activePickers.set(root, picker);
  }

  picker.owners++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--picker.owners === 0) picker.remove();
  };
}
