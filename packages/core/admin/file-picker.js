import { bindFiles } from '../src/advanced-forms/files.js';
import { made } from '../src/enhance.js';
import { fileSize } from '../src/file-size.js';
import { localeOf } from '../src/locale.js';
import { enhanceField } from '../src/validation.js';
import { word } from '../src/words.js';

const activePickers = new WeakMap();

/** Draw the field over the native input, which still opens, takes drops and holds the files. */
function mount(root, input, list) {
  const doc = root.ownerDocument;
  const make = (tag, part) => {
    const element = doc.createElement(tag);
    element.dataset.part = part;
    return element;
  };
  const face = make('div', 'face');
  // The input says all of this by itself.
  face.setAttribute('aria-hidden', 'true');
  const browse = make('span', 'browse');
  const summary = make('span', 'summary');
  face.append(browse, summary);
  const status = make('small', 'status');
  status.setAttribute('role', 'status');
  input.after(made(face));
  root.append(made(status));
  root.dataset.enhanced = '';
  const { dataset } = root;
  const stop = bindFiles(root, {
    input,
    zone: root,
    list,
    status,
    // As when they are dropped. Each has a button that takes it away again.
    adds: true,
    onRender(files) {
      const { multiple } = input;
      browse.textContent = word(
        root,
        multiple ? ['browseManyLabel', 'browseLabel'] : 'browseLabel',
      );
      const total = files.reduce((sum, { size }) => sum + size, 0);
      const locale = localeOf(root);
      const chosen =
        new Intl.NumberFormat(locale).format(files.length) +
        ' ' +
        word(root, files.length === 1 ? 'fileLabel' : 'filesLabel') +
        ', ' +
        fileSize(total, locale);
      const empty = word(root, multiple ? ['emptyManyLabel', 'emptyLabel'] : 'emptyLabel');
      summary.textContent =
        dataset.dragging === undefined ? (files.length ? chosen : empty) : word(root, 'dropLabel');
      summary.toggleAttribute('data-chosen', files.length > 0);
    },
  });
  return () => {
    stop();
    face.remove();
    status.remove();
    delete dataset.enhanced;
  };
}

/** Show and edit the native selection; callers retain ownership of upload. */
export function enhanceFilePicker(root) {
  const input = root.querySelector('input[type="file"]');
  const list = root.querySelector('[data-file-list]');
  if (!input || !list) return () => {};

  let picker = activePickers.get(root);
  if (!picker) {
    // Outside a field, the picker says itself that a file is missing.
    picker = { owners: 0, remove: mount(root, input, list), quiet: enhanceField(root) };
    activePickers.set(root, picker);
  }
  picker.owners++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--picker.owners) return;
    activePickers.delete(root);
    picker.quiet();
    picker.remove();
  };
}
