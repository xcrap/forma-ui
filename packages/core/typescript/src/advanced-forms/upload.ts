import { closeUp } from '../rich/flip.js';
import { land } from './landed.js';
import { showBusy } from '../busy.js';
import { made, starting, startWith } from '../enhance.js';
import type { Detail, Submission, Submitter } from '../events.js';
import { localeOf } from '../locale.js';
import { moveNode } from '../move.js';
import { retry } from '../retry.js';
import { word } from '../words.js';
import { bindFiles, type FileInput } from './files.js';
import { glyph } from './shared.js';
import type { RequestSettings } from './send-parts.js';
import type { uploadQueue } from './upload-queue.js';

type Work = Parameters<Detail<'fui:transform'>['respondWith']>[0];
interface Transform {
  own: AbortController;
  work: Work;
  runs?: boolean;
  slow?: boolean;
}
type Queue = Pick<ReturnType<typeof uploadQueue>, 'add' | 'keep'>;
interface Waiting {
  form: HTMLFormElement;
  submitter: Submitter | null;
  button?: Element;
}
type FileListElement = HTMLElement & { children: HTMLCollectionOf<HTMLLIElement> };

/** How many files the page changes at the same time. A photograph takes much memory while it is open. */
const CHANGES = 2;
/** The page works on a file for so long: the others go on, and the row says so. */
const SLOW = 30_000;
/** Nothing has come or gone for so long: the connection is dead and nobody told us. */
const SILENT = 120_000;
/** A server that has the whole file may work on it for so long before it answers. */
const ANSWER = 600_000;
/** Files that a page has changed, or has seen and left as they are. They are not asked about again. */
const settled = new WeakMap<File, boolean>();

const loadQueue = /* @__PURE__ */ retry(() => import('./upload-queue.js'));
const loadSorting = /* @__PURE__ */ retry(() => import('./sort-tiles.js'));

/** Send one file as a form would. The answer of the server is what it calls the file from now on. */
function post(
  url: string,
  name: string,
  { headers, credentials }: RequestSettings,
  {
    file,
    signal,
    progress,
    waits,
    done,
    fail,
    lost,
  }: Detail<'fui:upload'> & { waits(): void; lost(): void },
) {
  const request = new XMLHttpRequest();
  const body = new FormData();
  body.append(name, file);
  let timer: number;
  let patience = SILENT;
  const watch = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      request.abort();
      lost();
    }, patience);
  };
  request.upload.addEventListener('progress', ({ loaded, total }) => {
    watch();
    progress(loaded / total);
  });
  request.upload.addEventListener('load', () => {
    patience = ANSWER;
    watch();
    waits();
  });
  // An answer that comes slowly is one.
  request.addEventListener('progress', watch);
  request.addEventListener('loadend', () => clearTimeout(timer));
  request.addEventListener('load', () =>
    request.status >= 200 && request.status < 300 ? done(request.responseText.trim()) : fail(),
  );
  request.addEventListener('error', () => fail());
  signal.addEventListener('abort', () => request.abort());
  request.open('POST', url);
  request.withCredentials = credentials;
  for (const [key, value] of headers) request.setRequestHeader(key, value);
  watch();
  request.send(body);
}

/**
 * Files to send with a form, or one by one as they are added. A page takes them with the event
 * `fui:upload`, and `data-upload-url` sends them by itself, in one request each or, with
 * `data-resumable`, in parts that go on after a lost connection. The list can also hold what the
 * server has already, as `<li data-part="file" data-value="id">`. The form sends those values under a
 * name of their own, `data-order-name` or `uploaded-` and the name of the input, so a page that also
 * sends them itself does not get them twice.
 */
export function enhanceUpload(root: HTMLElement) {
  const input = root.querySelector<FileInput>('input[type="file"]');
  const zone = root.querySelector<HTMLElement>('[data-part="dropzone"]');
  const list = root.querySelector<FileListElement>('[data-part="files"]');
  const status = root.querySelector<HTMLElement>('[data-part="status"]');
  if (!input || !zone || !list) return () => {};
  return mount(root, input, zone, list, status);
}

function mount(
  root: HTMLElement,
  input: FileInput,
  zone: HTMLElement,
  list: FileListElement,
  status: HTMLElement | null,
) {
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const running = new Map<File, AbortController>();
  // What was uploaded here, which a reset takes back.
  const sent = new Set<HTMLLIElement>();
  // Those of them that were saved with the form since, so they stay.
  let saved = new Set<HTMLLIElement>();
  let needed = false;
  const percent = new Intl.NumberFormat(localeOf(root), { style: 'percent' });
  root.setAttribute('data-enhanced', '');

  // What the form waits for: files that the page changes first, and those that go in parts.
  const held = new Set<File>();
  const inParts = () => root.hasAttribute('data-resumable') && Boolean(root.dataset.uploadUrl);
  let bound: HTMLFormElement | undefined;
  function hold(file: File) {
    held.add(file);
    const { form } = input;
    if (!form || form === bound) return;
    bound = form;
    // On the form itself, so its fields have been checked before.
    form.addEventListener('submit', holdForm, { signal, capture: true });
  }

  // The page can change a file before anything else happens to it.
  const asked = new Map<File, Transform>();
  const line: (() => void)[] = [];
  let changing = 0;
  /** Ask the page. Says whether it wants to. */
  function ask(file: File) {
    if (settled.has(file)) return false;
    const own = new AbortController();
    let open = true;
    let work: Work | undefined;
    const respondWith = (answer: Work) => {
      if (!open) throw new Error('Call respondWith() before the listener of fui:transform ends.');
      work = answer;
      // One that is not waited for in the end does not fail for nobody.
      (answer as Partial<Promise<unknown>>)?.catch?.(() => {});
    };
    const detail: Detail<'fui:transform'> = { file, signal: own.signal, respondWith };
    root.dispatchEvent(new CustomEvent('fui:transform', { bubbles: true, detail }));
    open = false;
    if (work) asked.set(file, { own, work });
    return Boolean(work);
  }
  async function change(file: File, row: HTMLLIElement) {
    const job = asked.get(file)!;
    const { own, work } = job;
    const meta = row.querySelector('small')!;
    row.dataset.size = meta.textContent;
    row.dataset.state = 'preparing';
    meta.textContent = word(root, job.slow ? 'slowLabel' : 'preparingLabel');
    // The list was drawn again, and the work goes on.
    if (job.runs) return;
    job.runs = true;
    hold(file);
    if (changing === CHANGES) await new Promise<void>((resolve) => line.push(resolve));
    else changing++;
    // It gives its place to the next file, once.
    let leave = () => {
      leave = () => {};
      if (line.length) line.shift()!();
      else changing--;
    };
    const slow = setTimeout(() => {
      job.slow = true;
      leave();
      files.rows.get(file)!.querySelector('small')!.textContent = word(root, 'slowLabel');
      if (waiting) goOn();
      else if (!status?.hasAttribute('data-invalid')) files.tell(sayHeld('slowHoldLabel', [file]));
    }, SLOW);
    let next = file;
    let problem: string | false | undefined;
    // Work that never ends must not keep the others waiting once its file is taken away.
    const gone = new Promise<void>((resolve) =>
      own.signal.addEventListener('abort', () => resolve()),
    );
    try {
      if (!own.signal.aborted)
        next = (await Promise.race([typeof work === 'function' ? work() : work, gone])) ?? file;
      if (typeof next.name !== 'string') throw new TypeError('A file is changed into a File.');
    } catch (error) {
      // A sentence for the reader, or a fault in the page.
      const reason = error as Error | undefined;
      problem = reason?.name === 'Error' && reason.message;
      if (!problem && !own.signal.aborted) reportError(error);
      problem ||= word(root, 'unpreparedLabel', { name: file.name });
    }
    clearTimeout(slow);
    leave();
    if (own.signal.aborted) return;
    asked.delete(file);
    held.delete(file);
    if (problem || !files.fits(next)) {
      files.refuse(file, problem || undefined);
      return goOn();
    }
    settled.set(next, next !== file);
    row = files.rows.get(file)!;
    row.querySelector('small')!.textContent = row.dataset.size!;
    delete row.dataset.state;
    delete row.dataset.size;
    if (next !== file) files.swap(file, next);
    send(next, row);
    goOn();
  }
  function add(file: File, row: HTMLLIElement) {
    // Without `multiple` it takes the place of the last one.
    if (!input.multiple && sent.size) {
      clearSent();
      settle();
    }
    if (asked.has(file) || ask(file)) change(file, row);
    else send(file, row);
  }

  /** What the page wants to send with each request, asked anew because a token can change. */
  function settings(file: File): RequestSettings {
    const { uploadHeaders } = root.dataset;
    const headers = new Headers(uploadHeaders ? JSON.parse(uploadHeaders) : undefined);
    root.dispatchEvent(
      new CustomEvent('fui:upload-request', {
        bubbles: true,
        detail: { file, headers } satisfies Detail<'fui:upload-request'>,
      }),
    );
    return { headers, credentials: root.hasAttribute('data-with-credentials') };
  }
  let queue: Promise<Queue> | undefined;
  /** Its code comes with the first component that needs it. */
  const queued = () =>
    (queue ??= loadQueue()
      .then(({ uploadQueue }) => {
        if (signal.aborted) return { add() {}, keep() {} };
        const own = uploadQueue(root, {
          list,
          settings,
          isNew: (file) => settled.get(file),
          finished(file, row, value) {
            held.delete(file);
            keep(file, row, value);
          },
          changed: goOn,
          land,
        });
        signal.addEventListener('abort', own.dispose);
        return own;
      })
      .catch((error) => {
        // The connection was gone. The next one who asks tries again.
        queue = undefined;
        throw error;
      }));

  function send(file: File, row: HTMLLIElement) {
    const own = new AbortController();
    const detail: Detail<'fui:upload'> = { file, signal: own.signal, progress, done, fail };
    const taken = !root.dispatchEvent(
      new CustomEvent('fui:upload', { bubbles: true, cancelable: true, detail }),
    );
    const { uploadUrl } = root.dataset;
    if (!taken && !uploadUrl) return;
    const meta = row.querySelector('small')!;
    const size = (row.dataset.size ??= meta.textContent);
    const bar = doc.createElement('progress');
    bar.max = 1;
    bar.setAttribute('aria-label', file.name);
    row.querySelector('[data-part="retry"]')?.remove();
    meta.removeAttribute('role');
    if (!taken && inParts()) {
      hold(file);
      queued().then(
        (all) => files.rows.has(file) && all.add(file, files.rows.get(file)!),
        () => {
          if (files.rows.get(file) !== row) return;
          fail();
          goOn();
        },
      );
      return;
    }
    if (!row.dataset.state || row.dataset.state === 'error') {
      row.append(bar);
      running.set(file, own);
      row.dataset.state = 'uploading';
      progress(0);
    }
    if (!taken) {
      const lost = () => fail(word(root, 'lostLabel'));
      const waits = () => (meta.textContent = word(root, 'answerLabel'));
      post(uploadUrl!, input.name || 'file', settings(file), { ...detail, waits, lost });
    }

    function progress(value: number) {
      bar.value = value;
      meta.textContent = percent.format(value);
    }
    function finish(state: 'done' | 'error', text: string) {
      running.delete(file);
      row.dataset.state = state;
      meta.textContent = text;
      if (state === 'done') land(root, row, meta, bar);
      else bar.remove();
    }
    function done(value?: string | void) {
      if (own.signal.aborted) return;
      finish('done', size);
      if (value) keep(file, row, value);
      // What went wrong with another file stays in sight.
      if (!status?.hasAttribute('data-invalid'))
        files.tell(word(root, 'uploadedLabel', { name: file.name }));
    }
    function fail(message?: string) {
      if (own.signal.aborted) return;
      meta.setAttribute('role', 'alert');
      finish('error', message || word(root, 'failedLabel'));
      const retry = doc.createElement('button');
      retry.type = 'button';
      retry.dataset.part = 'retry';
      retry.textContent = word(root, 'retryLabel');
      retry.setAttribute('aria-label', word(root, 'retryFileLabel', { name: file.name }));
      retry.addEventListener('click', () => {
        row.querySelector<HTMLButtonElement>('[data-part="remove"]')!.focus();
        send(file, row);
      });
      row.querySelector<HTMLButtonElement>('[data-part="remove"]')!.before(retry);
    }
  }

  /** The server has it now, so the form sends its name there and not the file once more. */
  function keep(file: File, row: HTMLLIElement, value: string) {
    row.dataset.value = value;
    sent.add(row);
    settle();
    files.release(file);
    root.dispatchEvent(
      new CustomEvent('fui:uploaded', {
        bubbles: true,
        detail: { file, value } satisfies Detail<'fui:uploaded'>,
      }),
    );
  }
  function clearSent(kept?: Set<HTMLLIElement>) {
    for (const row of sent) {
      if (kept?.has(row)) continue;
      files.clearPreview(row);
      row.remove();
      sent.delete(row);
    }
  }

  // Whoever sends the form does not have to watch the files. It waits for them and goes by itself.
  let waiting: Waiting | undefined;
  const stateOf = (file: File) => files.rows.get(file)?.dataset.state;
  const sayHeld = (label: string, all: File[]) =>
    word(root, label, { count: all.length, name: all[0].name });
  function stopWaiting() {
    if (waiting?.button) showBusy(waiting.button, false);
    waiting = undefined;
    files.say('');
  }
  /** Says what stands in the way of the form, and takes whoever wanted to send it there. */
  function tellStuck(stuck: File[]) {
    files.say(sayHeld('stuckLabel', stuck));
    files.rows
      .get(stuck[0])!
      .querySelector<HTMLButtonElement>(':scope > :is([data-part="retry"], [data-part="pause"])')
      ?.focus();
  }
  const stuckFiles = () =>
    Array.from(held).filter((file) => ['error', 'paused'].includes(stateOf(file) ?? ''));
  /** Something has moved. The form goes if it was waiting for that. */
  function goOn() {
    if (!waiting) return;
    const stuck = stuckFiles();
    const { form, submitter } = waiting;
    if (stuck.length) {
      stopWaiting();
      return tellStuck(stuck);
    }
    if (held.size) {
      const all = Array.from(held);
      const slow = all.every((file) => asked.get(file)?.slow);
      return files.note(sayHeld(slow ? 'slowHoldLabel' : 'holdLabel', all));
    }
    // A page that keeps the values itself has them after its next render.
    const mine = waiting;
    setTimeout(() => {
      if (signal.aborted || waiting !== mine || held.size) return;
      stopWaiting();
      form.requestSubmit(submitter?.form === form ? submitter : undefined);
    });
  }
  function holdForm(event: SubmitEvent) {
    const { submitter, target: form } = event as Submission;
    if (!held.size || form !== input.form) return;
    const method = submitter?.getAttribute('formmethod') ?? form.getAttribute('method');
    if (method?.toLowerCase() === 'dialog') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (waiting) return;
    const button =
      submitter ??
      Array.from(form.elements as HTMLCollectionOf<Submitter>).find(
        ({ type }) => type === 'submit',
      );
    if (button) showBusy(button, true);
    waiting = { form, submitter, button };
    goOn();
  }
  (root.getRootNode() as Document).addEventListener(
    'formdata',
    ({ target, formData }) => {
      if (target !== input.form || !inParts() || !input.name) return;
      // Only names go with the form, also when a script reads it while files are on their way.
      formData.delete(input.name);
      for (const file of input.files) if (!held.has(file)) formData.append(input.name, file);
    },
    { signal },
  );

  const nameOf = (tile: HTMLElement) =>
    tile.querySelector('[data-part="name"]')?.textContent.trim() ||
    tile.querySelector('img')?.alt ||
    tile.dataset.value;
  const order = doc.createElement('span');
  order.hidden = true;
  order.dataset.part = 'value';
  root.append(made(order));
  let sorting: AbortController | undefined;
  let dragging = false;
  let moveTo: ((button: HTMLElement, place: number) => void) | undefined;
  let sorted: HTMLLIElement[] = [];
  // The row that the page has drawn for the last file from here.
  let drawn: HTMLLIElement | undefined;
  /**
   * The files that count. Without `multiple` a new one takes the place of the one from the server,
   * which stays in the list, out of sight, and comes back when the new one goes.
   */
  const shown = () =>
    Array.from(list.children).filter((tile) => !tile.hasAttribute('data-replaced'));
  function replace() {
    const tiles = Array.from(list.children);
    const own = new Set(files.rows.values());
    const isNew = (tile: HTMLLIElement) => own.has(tile) || Boolean(tile.dataset.state);
    const next = tiles.some(isNew) ? isNew : (tile: HTMLLIElement) => tile === drawn;
    const replaces = !input.multiple && tiles.some(next);
    for (const tile of tiles)
      if (tile.dataset.value) tile.toggleAttribute('data-replaced', replaces && !next(tile));
  }
  /** What depends on the place of each tile. */
  function settle() {
    if (!files) return;
    const tiles = Array.from(list.children);
    const { orderName, firstLabel, makeFirstLabel } = root.dataset;
    const chooseFirst = firstLabel && makeFirstLabel && input.multiple;
    const sortable = root.hasAttribute('data-sortable');
    // Once the page draws an uploaded file itself, that row takes the place of the first one.
    for (const tile of tiles) {
      const { state, value } = tile.dataset;
      const own =
        state && value && tiles.find((other) => other !== tile && other.dataset.value === value);
      if (!own) continue;
      files.clearPreview(tile);
      sent.delete(tile);
      tile.replaceWith(own);
      drawn = own;
    }
    replace();
    // React puts back what it knows of and leaves new files behind it. The order that somebody
    // gave them counts, as long as the files of the page are still in it.
    const names = (rows: HTMLLIElement[]) =>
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
    for (const [index, tile] of shown().entries()) {
      if (firstLabel && !index && !chooseFirst) tile.dataset.badge = firstLabel;
      else delete tile.dataset.badge;
      let first = tile.querySelector<HTMLButtonElement>(':scope > [data-part="first"]');
      if (chooseFirst) {
        if (!first) {
          first = made(doc.createElement('button'));
          first.type = 'button';
          first.dataset.part = 'first';
          const text = doc.createElement('span');
          text.dataset.part = 'first-label';
          first.append(text);
          tile.append(first);
        }
        const label = index ? makeFirstLabel! : firstLabel!;
        first.firstElementChild!.textContent = label;
        first.setAttribute(
          'aria-label',
          word(root, 'firstFileLabel', { label, name: nameOf(tile) }),
        );
        first.disabled = input.matches(':disabled');
        first.tabIndex = index ? 0 : -1;
        if (index) first.removeAttribute('aria-disabled');
        else first.setAttribute('aria-disabled', 'true');
      } else first?.remove();
      const grip = tile.querySelector<HTMLButtonElement>('[data-part="handle"]');
      if (!sortable) grip?.remove();
      if (!sortable || grip) continue;
      const handle = doc.createElement('button');
      handle.type = 'button';
      handle.dataset.part = 'handle';
      handle.append(glyph(doc, 'grip-vertical'));
      handle.setAttribute('aria-haspopup', 'menu');
      handle.setAttribute('aria-expanded', 'false');
      handle.setAttribute('aria-label', word(root, 'moveLabel', { name: nameOf(tile) }));
      tile.prepend(made(handle));
    }
    const stored = shown().filter((tile) => tile.dataset.value);
    // They count for a field that has to be filled in, although the browser only sees new files.
    if (input.required && stored.length) {
      needed = true;
      input.required = false;
    } else if (needed && !stored.length) {
      needed = false;
      input.required = true;
    }
    order.replaceChildren(
      ...(orderName ? shown() : input.name ? stored : []).map((tile) => {
        const field = doc.createElement('input');
        field.type = 'hidden';
        field.name = orderName || 'uploaded-' + input.name;
        if (input.hasAttribute('form')) field.setAttribute('form', input.getAttribute('form')!);
        // A file that goes with the form has no name on the server yet.
        field.value = tile.dataset.value ?? 'file';
        if (input.matches(':disabled')) field.disabled = true;
        return field;
      }),
    );
    if (dragging !== sortable || (!sortable && !chooseFirst)) {
      sorting?.abort();
      sorting = undefined;
      moveTo = undefined;
      dragging = sortable;
    }
    if ((sortable || chooseFirst) && !sorting) {
      sorting = new AbortController();
      const life = sorting.signal;
      startWith(root, loadSorting, life, ({ sortTiles }) => {
        moveTo = sortTiles(list, { root, signal: life, onSort, drag: sortable });
      });
    }
  }
  // A file row has a server value or an entry in files.rows. Keep the existing null
  // placeholder for an unrecognized child that a page inserts in the list.
  const orderNow = () =>
    Array.from(
      shown(),
      (tile) =>
        tile.dataset.value ?? Array.from(files.rows).find(([, row]) => row === tile)?.[0] ?? null,
    );
  function onSort(tile: HTMLElement, byKeys: boolean) {
    if (input.matches(':disabled')) return false;
    sorted = Array.from(list.children);
    files.reorder();
    settle();
    if (byKeys) {
      const place = Array.from<HTMLElement>(list.children).indexOf(tile) + 1;
      files.tell(
        word(root, 'movedLabel', { name: nameOf(tile), place, count: list.children.length }),
      );
    }
    root.dispatchEvent(
      new CustomEvent('fui:sort', {
        bubbles: true,
        detail: { order: orderNow() } satisfies {
          order: (Detail<'fui:sort'>['order'][number] | null)[];
        },
      }),
    );
  }

  let files: ReturnType<typeof bindFiles>;
  const added: [File, HTMLLIElement][] = [];
  files = bindFiles(root, {
    input,
    zone,
    list,
    status,
    adds: true,
    onTake: ask,
    onAdd: (file, row) => (files !== undefined ? add(file, row) : added.push([file, row])),
    onRender(current) {
      for (const [file, { own }] of asked)
        if (!current.includes(file)) {
          own.abort();
          asked.delete(file);
        }
      for (const file of held) if (!current.includes(file)) held.delete(file);
      queue?.then((all) => all.keep(Array.from(input.files)));
      goOn();
      for (const [file, own] of running)
        if (!Array.from(input.files).includes(file)) {
          own.abort();
          running.delete(file);
        }
      settle();
    },
    onReset() {
      if (waiting) stopWaiting();
      clearSent(saved);
    },
  });
  // A page adds its listeners right after this, so it hears of files that are here already.
  queueMicrotask(() => {
    if (!signal.aborted) for (const pair of added.splice(0)) add(...pair);
  });
  if (inParts()) starting(queued());
  settle();
  const keepSaved = ({ target }: Event) => target === input.form && (saved = new Set(sent));
  root.getRootNode().addEventListener('fui:saved', keepSaved, { signal, capture: true });
  files.listen(list, 'click', (event) => {
    const first = (event.target as Element).closest<HTMLButtonElement>('button[data-part="first"]');
    if (first && !input.matches(':disabled') && !first.closest('[data-state="error"]'))
      moveTo?.(first, 0);
  });
  // A file that the server has already. The page decides, or it leaves the list.
  files.listen(list, 'click', (event) => {
    const tile = (event.target as Element)
      .closest('[data-part="remove"]')
      ?.closest<HTMLLIElement>('li[data-value]');
    if (!tile || input.matches(':disabled')) return;
    const { value } = tile.dataset;
    const asked = new CustomEvent('fui:file-remove', {
      bubbles: true,
      cancelable: true,
      detail: { value: value! } satisfies Detail<'fui:file-remove'>,
    });
    if (!root.dispatchEvent(asked)) return;
    const next = tile.nextElementSibling ?? tile.previousElementSibling;
    files.clearPreview(tile);
    sent.delete(tile);
    closeUp(list, () => (tile.remove(), settle()), [zone]);
    (next?.querySelector<HTMLButtonElement>('[data-part="remove"]') ?? input).focus();
  });
  return () => {
    if (waiting) stopWaiting();
    life.abort();
    sorting?.abort();
    for (const { own } of asked.values()) own.abort();
    for (const own of running.values()) own.abort();
    files();
    if (needed) input.required = true;
    order.remove();
    for (const part of list.querySelectorAll('[data-part="handle"], [data-part="first"]'))
      part.remove();
    if (!list.querySelector(':scope > [data-state]'))
      for (const tile of list.children) tile.removeAttribute('data-replaced');
    root.removeAttribute('data-enhanced');
  };
}
