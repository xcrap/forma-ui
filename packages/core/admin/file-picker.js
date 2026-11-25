const activePickers = new WeakMap();

function readableSize(bytes, locale) {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'];
  let unit = 0;
  let value = bytes;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit++;
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: units[unit],
    unitDisplay: 'short',
    maximumFractionDigits: 1,
  }).format(value);
}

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
        size.textContent = readableSize(file.size, document.documentElement.lang || undefined);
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
