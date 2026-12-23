import { formScope, emitChange, glyph } from './shared.js';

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

export function enhanceUpload(root) {
  const input = root.querySelector('input[type="file"]');
  const zone = root.querySelector('[data-part="dropzone"]');
  const list = root.querySelector('[data-part="files"]');
  if (!input || !zone || !list) return () => {};
  root.setAttribute('data-enhanced', '');
  const doc = root.ownerDocument;
  const status = root.querySelector('[data-part="status"]');
  const formatter = new Intl.NumberFormat(root.closest('[lang]')?.lang || undefined, {
    maximumFractionDigits: 1,
  });
  const previews = new Map();
  function render() {
    const files = Array.from(input.files);
    for (const [file, url] of previews) {
      if (!files.includes(file) || !root.hasAttribute('data-preview-images')) {
        URL.revokeObjectURL(url);
        previews.delete(file);
      }
    }
    const rows = doc.createDocumentFragment();
    files.forEach((file, index) => {
      const row = doc.createElement('li');
      if (
        root.hasAttribute('data-preview-images') &&
        /^image\/(jpeg|png|webp|gif|avif)$/i.test(file.type)
      ) {
        const thumbnail = doc.createElement('img');
        thumbnail.alt = '';
        if (!previews.has(file)) previews.set(file, URL.createObjectURL(file));
        thumbnail.src = previews.get(file);
        row.append(thumbnail);
      } else row.append(glyph(doc, 'file-text'));
      const label = doc.createElement('span');
      label.dataset.part = 'name';
      label.textContent = file.name;
      const size = doc.createElement('small');
      size.textContent =
        file.size < 1000 ? file.size + ' B' : formatter.format(file.size / 1000) + ' kB';
      const remove = doc.createElement('button');
      remove.type = 'button';
      remove.dataset.remove = String(index);
      remove.disabled = input.matches(':disabled');
      remove.append(glyph(doc, 'x'));
      remove.setAttribute('aria-label', 'Remove ' + file.name);
      row.append(label, size, remove);
      rows.append(row);
    });
    list.replaceChildren(rows);
    if (status) status.textContent = '';
  }
  const scope = formScope(root, input, render);
  function assign(files) {
    const transfer = new DataTransfer();
    for (const file of files) transfer.items.add(file);
    input.files = transfer.files;
    emitChange(input);
  }
  input.addEventListener('change', render, scope.options);
  for (const type of ['dragenter', 'dragover']) {
    zone.addEventListener(
      type,
      (event) => {
        if (input.matches(':disabled') || !event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        zone.setAttribute('data-dragging', '');
      },
      scope.options,
    );
  }
  zone.addEventListener(
    'dragleave',
    (event) => {
      if (!zone.contains(event.relatedTarget)) zone.removeAttribute('data-dragging');
    },
    scope.options,
  );
  zone.addEventListener(
    'drop',
    (event) => {
      event.preventDefault();
      zone.removeAttribute('data-dragging');
      if (input.matches(':disabled')) return;
      const files = Array.from(event.dataTransfer.files);
      const valid = files.filter((file) => accepts(file, input.accept));
      if (valid.length) assign(input.multiple ? [...input.files, ...valid] : valid.slice(0, 1));
      if (status && valid.length !== files.length)
        status.textContent = 'Some files do not match the accepted formats.';
    },
    scope.options,
  );
  list.addEventListener(
    'click',
    (event) => {
      const button = event.target.closest('button[data-remove]');
      if (!button || input.matches(':disabled')) return;
      const index = Number(button.dataset.remove);
      assign(Array.from(input.files).filter((_, i) => i !== index));
      (
        list.querySelectorAll('button')[index] ||
        list.querySelector('button:last-of-type') ||
        input
      ).focus();
    },
    scope.options,
  );
  render();
  return () => {
    scope.dispose();
    for (const url of previews.values()) URL.revokeObjectURL(url);
    previews.clear();
    root.removeAttribute('data-enhanced');
    list.replaceChildren();
  };
}
