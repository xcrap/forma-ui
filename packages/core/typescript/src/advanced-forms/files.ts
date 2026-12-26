import { made } from '../enhance.js';
import { fileSize } from '../file-size.js';
import { localeOf } from '../locale.js';
import { word } from '../words.js';
import { emitChange, formScope, glyph } from './shared.js';

/** A native input selected by type=file always exposes a FileList, even when empty. */
export type FileInput = HTMLInputElement & { files: FileList };

interface FileOptions {
  input: FileInput;
  zone: HTMLElement;
  list: HTMLElement;
  status?: HTMLElement | null;
  adds?: boolean;
  onTake?(file: File): boolean;
  onAdd?(file: File, row: HTMLLIElement): void;
  onRender?(files: File[]): void;
  onReset?(): void;
}

export function accepts(file: File, accept: string) {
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
export function fileName(doc: Document, name: string) {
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
 * The input keeps the files, so they are sent with the form. `data-max-size` in bytes and
 * `data-max-files` limit them. With `adds`, a second choice adds to the first. `onAdd` gets each
 * new file with its row, and `onReset` hears that the form starts again. `onTake` says whether a file
 * is changed first, so its size counts only after that. The list can hold rows of the page as well,
 * about files it already has.
 */
export function bindFiles(
  root: HTMLElement,
  { input, zone, list, status, adds, onTake, onAdd, onRender, onReset }: FileOptions,
) {
  const doc = root.ownerDocument;
  const rows = new Map<File, HTMLLIElement>();
  const urls = new Map<File, string>();
  const locale = localeOf(root);
  const previews = () => root.hasAttribute('data-preview-images') || root.dataset.layout === 'grid';
  function preview(file: File): HTMLElement & { decode?: () => Promise<void> } {
    if (!previews() || !/^image\/(jpeg|png|webp|gif|avif)$/i.test(file.type))
      return glyph(doc, file.type.startsWith('image/') ? 'image' : 'file-text');
    const thumbnail = doc.createElement('img');
    thumbnail.alt = '';
    urls.set(file, URL.createObjectURL(file));
    thumbnail.src = urls.get(file)!;
    return thumbnail;
  }
  function forget(file: File, keeps?: boolean) {
    if (!keeps) rows.get(file)!.remove();
    rows.delete(file);
    // The picture of a row that stays is still on screen.
    if (keeps) return;
    const url = urls.get(file);
    if (url) URL.revokeObjectURL(url);
    urls.delete(file);
  }
  function add(file: File) {
    const row = made(doc.createElement('li'));
    const size = doc.createElement('small');
    size.textContent = fileSize(file.size, locale);
    const remove = doc.createElement('button');
    remove.type = 'button';
    remove.dataset.part = 'remove';
    remove.append(glyph(doc, 'x'));
    remove.setAttribute('aria-label', word(root, 'removeLabel', { name: file.name }));
    row.append(preview(file), fileName(doc, file.name), size, remove);
    rows.set(file, row);
    return row;
  }
  let withPreviews = previews();
  /** The rows that are ours, in the order they have on the page. */
  const ownRows = () => {
    const own = new Set<Element>(rows.values());
    return Array.from(list.children).filter((row) => own.has(row));
  };
  function render() {
    const files = Array.from(input.files);
    const redraw = withPreviews !== previews();
    withPreviews = previews();
    for (const file of rows.keys()) if (redraw || !files.includes(file)) forget(file);
    const fresh = files.filter((file) => !rows.has(file));
    for (const file of fresh) add(file);
    files.forEach((file, index) => {
      const row = rows.get(file)!;
      const remove = row.querySelector<HTMLButtonElement>('[data-part="remove"]')!;
      remove.dataset.remove = String(index);
      remove.disabled = input.matches(':disabled');
      // A row that stays is not inserted again, so only new ones fade in.
      const here = ownRows()[index];
      if (here === row) return;
      if (here) here.before(row);
      else list.append(row);
    });
    onRender?.(files);
    for (const file of fresh) onAdd?.(file, rows.get(file)!);
  }
  function say(message: string) {
    if (!status) return;
    status.textContent = message;
    status.toggleAttribute('data-invalid', Boolean(message));
    status.removeAttribute('data-quiet');
  }
  /** Something that is not a problem. */
  function note(message: string) {
    if (!status) return;
    // The same sentence can have been only read out before.
    if (status.textContent === message && !status.hasAttribute('data-quiet')) return;
    say(message);
    status.removeAttribute('data-invalid');
  }
  /** Something to read out that everybody else can see. */
  function tell(message: string) {
    say(message);
    status?.removeAttribute('data-invalid');
    status?.setAttribute('data-quiet', '');
  }
  let assigning = false;
  /** With `told`, the page is about to hear a `change` of the browser and needs no other. */
  function assign(files: File[], told?: boolean) {
    const same = files.length === input.files.length && files.every((f, i) => f === input.files[i]);
    if (told && same) return render();
    const transfer = new DataTransfer();
    for (const file of files) transfer.items.add(file);
    input.files = transfer.files;
    assigning = true;
    if (told) {
      render();
      input.dispatchEvent(new Event('input', { bubbles: true }));
    } else emitChange(input);
    assigning = false;
  }
  /** Add what fits to the files that stay, and say in words what does not. */
  function take(files: File[], kept: File[], told?: boolean) {
    const { maxSize, maxFiles } = root.dataset;
    const problems: string[] = [];
    const sift = (label: string, fits: (file: File, index: number) => boolean, limit?: string) => {
      const out = files.filter((file, index) => !fits(file, index));
      if (!out.length) return;
      files = files.filter((file) => !out.includes(file));
      const name = out.map((file) => file.name).join(', ');
      problems.push(word(root, label, { count: out.length, name, limit }));
    };
    sift('refusedLabel', (file) => accepts(file, input.accept));
    const first = files.filter((file) => onTake?.(file));
    if (maxSize)
      sift(
        'tooBigLabel',
        (file) => first.includes(file) || file.size <= Number(maxSize),
        fileSize(Number(maxSize), locale),
      );
    if (maxFiles && input.multiple) {
      const taken = kept.length + list.querySelectorAll(':scope > [data-value]').length;
      sift('tooManyLabel', (_, index) => taken + index < Number(maxFiles), maxFiles);
    }
    if (!input.multiple) files = files.slice(0, 1);
    if (files.length) assign([...kept, ...files], told);
    say(problems.join(' '));
    return files;
  }
  const tooBig = ({ name }: File) =>
    word(root, 'tooBigLabel', {
      count: 1,
      name,
      limit: fileSize(Number(root.dataset.maxSize), locale),
    });
  const scope = formScope(root, input, (reset) => {
    if (reset) {
      say('');
      onReset?.();
    }
    render();
  });
  const listen = <K extends keyof HTMLElementEventMap>(
    node: HTMLElement,
    type: K,
    handler: (event: HTMLElementEventMap[K]) => void,
  ) => node.addEventListener(type, handler, scope.options);
  // On its way down, so that everybody who listens finds the files that count.
  const heard = (event: Event) => {
    if (event.target !== input) return;
    const picked = Array.from(input.files);
    const known = Array.from(rows.keys());
    if (assigning) return render();
    if (!picked.length || picked.every((file) => known.includes(file))) {
      say('');
      return render();
    }
    // The chooser of the browser has already put its files in the place of the others.
    if (take(picked, adds && input.multiple ? known : [], true).length) return;
    // Nothing of it fits, so for the page nothing has changed.
    event.stopImmediatePropagation();
    assign(known, true);
  };
  root.addEventListener('change', heard, { ...scope.options, capture: true });
  const drag = (on: boolean) => {
    if (zone.hasAttribute('data-dragging') === on) return;
    zone.toggleAttribute('data-dragging', on);
    onRender?.(Array.from(input.files));
  };
  for (const type of ['dragenter', 'dragover'] as const)
    listen(zone, type, (event) => {
      if (input.matches(':disabled') || !event.dataTransfer!.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer!.dropEffect = 'copy';
      drag(true);
    });
  listen(zone, 'dragleave', (event) => {
    if (!zone.contains(event.relatedTarget as Node | null)) drag(false);
  });
  listen(zone, 'drop', (event) => {
    event.preventDefault();
    drag(false);
    if (input.matches(':disabled')) return;
    take(Array.from(event.dataTransfer!.files), input.multiple ? Array.from(input.files) : []);
  });
  listen(list, 'click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-remove]');
    if (!button || input.matches(':disabled')) return;
    const index = Number(button.dataset.remove);
    say('');
    assign(Array.from(input.files).filter((_, i) => i !== index));
    const left = list.querySelectorAll<HTMLButtonElement>('[data-part="remove"]');
    (left[index] ?? left[index - 1] ?? input).focus();
  });
  render();
  function dispose() {
    scope.dispose();
    for (const file of rows.keys()) forget(file);
    zone.removeAttribute('data-dragging');
  }
  return Object.assign(dispose, {
    rows,
    listen,
    tell,
    /** Give the files the order that their rows have. */
    reorder() {
      const files = Array.from(rows.keys());
      assign(ownRows().map((row) => files.find((file) => rows.get(file) === row)!));
    },
    /** Put another file in the place of one, in the same row. */
    swap(file: File, next: File) {
      const row = rows.get(file)!;
      const all = Array.from(rows);
      rows.clear();
      for (const [other, its] of all) rows.set(other === file ? next : other, its);
      const old = row.querySelector(':scope > :is(img, [data-fui="icon"])');
      const url = urls.get(file);
      urls.delete(file);
      const picture = preview(next);
      // The old picture stays until the new one can be drawn.
      const drawn = picture.decode?.() ?? Promise.resolve();
      drawn
        .catch(() => {})
        .then(() => {
          old!.replaceWith(picture);
          if (url) URL.revokeObjectURL(url);
        });
      row.querySelector('[data-part="name"]')!.replaceWith(fileName(doc, next.name));
      row.querySelector('small')!.textContent = fileSize(next.size, locale);
      for (const [name, label] of [
        ['remove', 'removeLabel'],
        ['handle', 'moveLabel'],
      ])
        row
          .querySelector(`:scope > [data-part="${name}"]`)
          ?.setAttribute('aria-label', word(root, label, { name: next.name }));
      assign(Array.from(input.files, (other) => (other === file ? next : other)));
    },
    /** Take a file out that cannot stay, and say why beside what was said before. */
    refuse(file: File, message = tooBig(file)) {
      const said = status?.hasAttribute('data-invalid') ? status.textContent : '';
      assign(Array.from(input.files).filter((other) => other !== file));
      say(said.includes(message) ? said : [said, message].filter(Boolean).join(' '));
    },
    fits: ({ size }: File) => !root.dataset.maxSize || size <= Number(root.dataset.maxSize),
    say,
    note,
    /** Take a file out of the form and leave its row, because the server has the file now. */
    release(file: File) {
      forget(file, true);
      assign(Array.from(input.files).filter((other) => other !== file));
    },
  });
}
