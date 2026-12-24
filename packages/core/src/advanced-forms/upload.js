import { made, starting } from '../enhance.js';
import { localeOf } from '../locale.js';
import { moveNode } from '../move.js';
import { word } from '../words.js';
import { bindFiles } from './files.js';
import { glyph } from './shared.js';

/** Send one file as a form would. The answer of the server is what it calls the file from now on. */
function post(url, name, { file, signal, progress, done, fail }) {
  const request = new XMLHttpRequest();
  const body = new FormData();
  body.append(name, file);
  request.upload.addEventListener('progress', ({ loaded, total }) => progress(loaded / total));
  request.addEventListener('load', () =>
    request.status >= 200 && request.status < 300 ? done(request.responseText.trim()) : fail(),
  );
  request.addEventListener('error', () => fail());
  signal.addEventListener('abort', () => request.abort());
  request.open('POST', url);
  request.send(body);
}

/**
 * Files to send with a form, or one by one as they are added. A page takes them with the event
 * `fui:upload`, and `data-upload-url` sends them by itself. The list can also hold what the server
 * has already, as `<li data-part="file" data-value="id">`. The form sends those values under a name
 * of their own, `data-order-name` or `uploaded-` and the name of the input, so a page that also
 * sends them itself does not get them twice.
 */
export function enhanceUpload(root) {
  const input = root.querySelector('input[type="file"]');
  const zone = root.querySelector('[data-part="dropzone"]');
  const list = root.querySelector('[data-part="files"]');
  const status = root.querySelector('[data-part="status"]');
  if (!input || !zone || !list) return () => {};
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const running = new Map();
  // What was uploaded here, which a reset takes back.
  const sent = new Set();
  let needed = false;
  const percent = new Intl.NumberFormat(localeOf(root), { style: 'percent' });
  root.setAttribute('data-enhanced', '');

  function send(file, row) {
    const own = new AbortController();
    const detail = { file, signal: own.signal, progress, done, fail };
    const taken = !root.dispatchEvent(
      new CustomEvent('fui:upload', { bubbles: true, cancelable: true, detail }),
    );
    const { uploadUrl } = root.dataset;
    if (!taken && !uploadUrl) return;
    const meta = row.querySelector('small');
    const size = (row.dataset.size ??= meta.textContent);
    const bar = doc.createElement('progress');
    bar.max = 1;
    bar.setAttribute('aria-label', file.name);
    row.querySelector('[data-part="retry"]')?.remove();
    meta.removeAttribute('role');
    if (!row.dataset.state || row.dataset.state === 'error') {
      row.append(bar);
      running.set(file, own);
      row.dataset.state = 'uploading';
      progress(0);
    }
    if (!taken) post(uploadUrl, input.name || 'file', detail);

    function progress(value) {
      bar.value = value;
      meta.textContent = percent.format(value);
    }
    function finish(state, text) {
      running.delete(file);
      bar.remove();
      row.dataset.state = state;
      meta.textContent = text;
    }
    function done(value) {
      if (own.signal.aborted) return;
      finish('done', size);
      if (value) {
        // The server has it now, so the form sends its name there and not the file once more.
        row.dataset.value = value;
        sent.add(row);
        settle();
        files.release(file);
      }
      // What went wrong with another file stays in sight.
      if (!status?.hasAttribute('data-invalid'))
        files.tell(word(root, 'uploadedLabel', { name: file.name }));
    }
    function fail(message) {
      if (own.signal.aborted) return;
      meta.setAttribute('role', 'alert');
      finish('error', message || word(root, 'failedLabel'));
      const retry = doc.createElement('button');
      retry.type = 'button';
      retry.dataset.part = 'retry';
      retry.textContent = word(root, 'retryLabel');
      retry.setAttribute('aria-label', word(root, 'retryFileLabel', { name: file.name }));
      retry.addEventListener('click', () => {
        row.querySelector('[data-part="remove"]').focus();
        send(file, row);
      });
      row.querySelector('[data-part="remove"]').before(retry);
    }
  }

  const nameOf = (tile) =>
    tile.querySelector('[data-part="name"]')?.textContent.trim() ||
    tile.querySelector('img')?.alt ||
    tile.dataset.value;
  const order = doc.createElement('span');
  order.hidden = true;
  order.dataset.part = 'value';
  root.append(made(order));
  let wasSortable = false;
  let sorted = [];
  /** What depends on the place of each tile. */
  function settle() {
    if (!files) return;
    const tiles = Array.from(list.children);
    const { orderName, firstLabel } = root.dataset;
    const sortable = root.hasAttribute('data-sortable');
    // Once the page draws an uploaded file itself, that row takes the place of the first one.
    for (const tile of tiles) {
      const { state, value } = tile.dataset;
      const own =
        state && value && tiles.find((other) => other !== tile && other.dataset.value === value);
      if (!own) continue;
      URL.revokeObjectURL(tile.querySelector('img')?.src);
      tile.replaceWith(own);
    }
    // React puts back what it knows of and leaves new files behind it. The order that somebody
    // gave them counts, as long as the files of the page are still in it.
    const names = (rows) =>
      rows
        .map((row) => row.dataset.value ?? '')
        .filter(Boolean)
        .join('\n');
    const now = Array.from(list.children);
    if (
      sorted.length === now.length &&
      sorted.every((row) => list.contains(row)) &&
      names(sorted) === names(now)
    )
      sorted.forEach(
        (row, index) => list.children[index] === row || moveNode(list, row, list.children[index]),
      );
    else sorted = [];
    for (const [index, tile] of Array.from(list.children).entries()) {
      if (firstLabel && !index) tile.dataset.badge = firstLabel;
      else delete tile.dataset.badge;
      if (!sortable || tile.querySelector('[data-part="handle"]')) continue;
      const handle = doc.createElement('button');
      handle.type = 'button';
      handle.dataset.part = 'handle';
      handle.append(glyph(doc, 'grip-vertical'));
      handle.setAttribute('aria-haspopup', 'menu');
      handle.setAttribute('aria-expanded', 'false');
      handle.setAttribute('aria-label', word(root, 'moveLabel', { name: nameOf(tile) }));
      tile.prepend(made(handle));
    }
    const stored = Array.from(list.querySelectorAll(':scope > [data-value]'));
    // They count for a field that has to be filled in, although the browser only sees new files.
    if (input.required && stored.length) {
      needed = true;
      input.required = false;
    } else if (needed && !stored.length) {
      needed = false;
      input.required = true;
    }
    order.replaceChildren(
      ...(orderName ? Array.from(list.children) : input.name ? stored : []).map((tile) => {
        const field = doc.createElement('input');
        field.type = 'hidden';
        field.name = orderName || 'uploaded-' + input.name;
        if (input.hasAttribute('form')) field.setAttribute('form', input.getAttribute('form'));
        // A file that goes with the form has no name on the server yet.
        field.value = tile.dataset.value ?? 'file';
        if (input.matches(':disabled')) field.disabled = true;
        return field;
      }),
    );
    if (sortable && !wasSortable) {
      wasSortable = true;
      const sorting = import('./sort-tiles.js').then(({ sortTiles }) => {
        if (!signal.aborted) sortTiles(list, { root, signal, onSort });
      });
      starting(sorting);
    }
  }
  const orderNow = () =>
    Array.from(
      list.children,
      (tile) =>
        tile.dataset.value ?? Array.from(files.rows).find(([, row]) => row === tile)?.[0] ?? null,
    );
  function onSort(tile, byKeys) {
    sorted = Array.from(list.children);
    files.reorder();
    settle();
    if (byKeys) {
      const place = Array.from(list.children).indexOf(tile) + 1;
      files.tell(
        word(root, 'movedLabel', { name: nameOf(tile), place, count: list.children.length }),
      );
    }
    root.dispatchEvent(
      new CustomEvent('fui:sort', { bubbles: true, detail: { order: orderNow() } }),
    );
  }

  let files;
  const added = [];
  files = bindFiles(root, {
    input,
    zone,
    list,
    status,
    adds: true,
    onAdd: (file, row) => (files ? send(file, row) : added.push([file, row])),
    onRender() {
      for (const [file, own] of running)
        if (!Array.from(input.files).includes(file)) {
          own.abort();
          running.delete(file);
        }
      settle();
    },
    onReset() {
      for (const row of sent) {
        URL.revokeObjectURL(row.querySelector('img')?.src);
        row.remove();
      }
      sent.clear();
    },
  });
  for (const pair of added) send(...pair);
  settle();
  // A file that the server has already. The page decides, or it leaves the list.
  files.listen(list, 'click', (event) => {
    const tile = event.target.closest('[data-part="remove"]')?.closest('li[data-value]');
    if (!tile || input.matches(':disabled')) return;
    const { value } = tile.dataset;
    const asked = new CustomEvent('fui:file-remove', {
      bubbles: true,
      cancelable: true,
      detail: { value },
    });
    if (!root.dispatchEvent(asked)) return;
    const next = tile.nextElementSibling ?? tile.previousElementSibling;
    tile.remove();
    (next?.querySelector('[data-part="remove"]') ?? input).focus();
    settle();
  });
  return () => {
    life.abort();
    for (const own of running.values()) own.abort();
    files();
    if (needed) input.required = true;
    order.remove();
    for (const part of list.querySelectorAll('[data-part="handle"]')) part.remove();
    root.removeAttribute('data-enhanced');
  };
}
