import { fileSize } from '../file-size.js';
import { localeOf } from '../locale.js';
import { emitChange, formScope, glyph, wordOf } from './shared.js';

function accepts(file, accept) {
  const types = accept
    .toLowerCase()
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return (
    !types.length ||
    types.some((type) => {
      if (type.startsWith('.')) return file.name.toLowerCase().endsWith(type);
      if (type.endsWith('/*')) return file.type.toLowerCase().startsWith(type.slice(0, -1));
      return file.type.toLowerCase() === type;
    })
  );
}

/** A name that gives way in its middle, because the end of it says what the file is. */
function fileName(doc, name) {
  const label = doc.createElement('span');
  label.dataset.part = 'name';
  // Most names read left to right, in any page.
  label.dir = 'auto';
  const end = name.length > 16 ? name.length - 9 : name.length;
  for (const text of [name.slice(0, end), name.slice(end)]) {
    if (!text) continue;
    const half = doc.createElement('span');
    half.textContent = text;
    label.append(half);
  }
  return label;
}

/**
 * The files of a native input as rows that can be removed, and a zone that takes dropped files.
 * The input keeps the files, so they are sent with the form.
 */
export function bindFiles(root, { input, zone, list, status, onRender }) {
  const doc = root.ownerDocument;
  const rows = new Map();
  const urls = new Map();
  const locale = localeOf(root);
  const previews = () => root.hasAttribute('data-preview-images');
  function preview(file) {
    if (!previews() || !/^image\/(jpeg|png|webp|gif|avif)$/i.test(file.type))
      return glyph(doc, file.type.startsWith('image/') ? 'image' : 'file-text');
    const thumbnail = doc.createElement('img');
    thumbnail.alt = '';
    urls.set(file, URL.createObjectURL(file));
    thumbnail.src = urls.get(file);
    return thumbnail;
  }
  function forget(file) {
    rows.get(file).remove();
    rows.delete(file);
    URL.revokeObjectURL(urls.get(file));
    urls.delete(file);
  }
  function add(file) {
    const row = doc.createElement('li');
    const size = doc.createElement('small');
    size.textContent = fileSize(file.size, locale);
    const remove = doc.createElement('button');
    remove.type = 'button';
    remove.append(glyph(doc, 'x'));
    remove.setAttribute('aria-label', wordOf(root, 'removeLabel', 'Remove') + ' ' + file.name);
    row.append(preview(file), fileName(doc, file.name), size, remove);
    rows.set(file, row);
  }
  let withPreviews = previews();
  function render() {
    const files = Array.from(input.files);
    const redraw = withPreviews !== previews();
    withPreviews = previews();
    for (const file of rows.keys()) if (redraw || !files.includes(file)) forget(file);
    files.forEach((file, index) => {
      if (!rows.has(file)) add(file);
      const row = rows.get(file);
      const remove = row.lastChild;
      remove.dataset.remove = String(index);
      remove.disabled = input.matches(':disabled');
      // A row that stays is not inserted again, so only new ones fade in.
      if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
    });
    onRender?.(files);
  }
  function say(message) {
    if (!status) return;
    status.textContent = message;
    status.toggleAttribute('data-invalid', Boolean(message));
  }
  function assign(files) {
    const transfer = new DataTransfer();
    for (const file of files) transfer.items.add(file);
    input.files = transfer.files;
    emitChange(input);
  }
  const scope = formScope(root, input, (reset) => {
    if (reset) say('');
    render();
  });
  const listen = (node, type, handler) => node.addEventListener(type, handler, scope.options);
  listen(input, 'change', () => {
    say('');
    render();
  });
  const drag = (on) => {
    if (zone.hasAttribute('data-dragging') === on) return;
    zone.toggleAttribute('data-dragging', on);
    onRender?.(Array.from(input.files));
  };
  for (const type of ['dragenter', 'dragover'])
    listen(zone, type, (event) => {
      if (input.matches(':disabled') || !event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      drag(true);
    });
  listen(zone, 'dragleave', (event) => {
    if (!zone.contains(event.relatedTarget)) drag(false);
  });
  listen(zone, 'drop', (event) => {
    event.preventDefault();
    drag(false);
    if (input.matches(':disabled')) return;
    const files = Array.from(event.dataTransfer.files);
    const valid = files.filter((file) => accepts(file, input.accept));
    const refused = files.filter((file) => !valid.includes(file));
    if (valid.length) assign(input.multiple ? [...input.files, ...valid] : valid.slice(0, 1));
    const words = wordOf(root, 'refusedLabel');
    if (words && refused.length) say(words + ' ' + refused.map(({ name }) => name).join(', '));
    else if (refused.length === 1) say(refused[0].name + ' is not in an accepted format.');
    else if (refused.length) say(refused.length + ' files are not in an accepted format.');
  });
  listen(list, 'click', (event) => {
    const button = event.target.closest('button[data-remove]');
    if (!button || input.matches(':disabled')) return;
    const index = Number(button.dataset.remove);
    assign(Array.from(input.files).filter((_, i) => i !== index));
    const left = list.querySelectorAll('button');
    (left[index] ?? left[index - 1] ?? input).focus();
  });
  render();
  return () => {
    scope.dispose();
    for (const file of rows.keys()) forget(file);
    zone.removeAttribute('data-dragging');
  };
}
