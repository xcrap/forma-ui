import {
  mediaTypes,
  type Category,
  type Draft,
  type Library,
  type Media,
  type Prompt,
} from './library';
import { preview } from './previews';
import { samples } from './samples';

export type Change =
  | { type: 'category'; id?: string; revision?: string; name: string; color: string }
  | { type: 'deleteCategory'; id: string; revision?: string }
  | { type: 'prompt'; id?: string; revision?: string; draft: Draft; media: (File | string)[] }
  | { type: 'favorite'; id: string; revision?: string; favorite: boolean }
  | { type: 'trash'; id: string; revision?: string; trash: boolean }
  | { type: 'delete'; id: string; revision?: string }
  | { type: 'reset'; revision?: string };
export type Modify = typeof save;

// Only the ordered IDs belong to a prompt. Sample URLs can change with each
// build and a blob URL only works in the document that created it.
type Entry = Omit<Prompt, 'media'> & { media: string[] };
type Collection = { revision?: string; prompts: Entry[]; categories: Category[] };
type Upload = { name: string; mime: string; bytes: ArrayBuffer };
const starter = samples();
const examples = new Map(starter.prompts.flatMap((p) => p.media.map((m) => [m.id, m] as const)));
const initial: Collection = {
  categories: starter.categories,
  prompts: starter.prompts.map((p) => ({ ...p, media: p.media.map((m) => m.id) })),
};
const attached = (library: Collection) => new Set(library.prompts.flatMap((p) => p.media));

function checkRevision(expected?: string, current?: string) {
  if (expected !== current)
    throw Error('This changed in another tab. Copy any unsaved changes before reloading.');
}

function change(
  { categories, prompts, revision }: Collection,
  action: Change,
  added: Map<File, string>,
): Collection {
  const stamp = crypto.randomUUID();
  if (action.type === 'reset') {
    checkRevision(action.revision, revision);
    return {
      categories: initial.categories.map((c) => ({ ...c, revision: stamp })),
      prompts: initial.prompts.map((p) => ({ ...p, revision: stamp })),
    };
  }
  if ((action.type === 'category' && action.id) || action.type === 'deleteCategory') {
    const category = categories.find((c) => c.id === action.id);
    if (!category) throw Error('That category no longer exists.');
    checkRevision(action.revision, category.revision);
  }
  if (action.type === 'category') {
    const name = action.name.trim();
    if (!name) throw Error('Enter a category name.');
    if (categories.some((c) => c.id !== action.id && c.name.toLowerCase() === name.toLowerCase()))
      throw Error('That category already exists.');
    const item = {
      revision: stamp,
      id: action.id ?? crypto.randomUUID(),
      name,
      color: action.color,
    };
    return {
      prompts,
      categories: action.id
        ? categories.map((c) => (c.id === action.id ? item : c))
        : [...categories, item],
    };
  }
  if (action.type === 'deleteCategory') {
    return {
      categories: categories.filter((c) => c.id !== action.id),
      prompts: prompts.map((p) =>
        p.category === action.id ? { ...p, category: null, revision: stamp } : p,
      ),
    };
  }

  const old = prompts.find((p) => p.id === action.id);
  if (action.id && !old) throw Error('That prompt no longer exists.');
  checkRevision(action.revision, old?.revision);
  const now = Date.now();
  if (action.type === 'prompt') {
    const { draft } = action;
    if (draft.category && !categories.some((c) => c.id === draft.category))
      throw Error('That category no longer exists. Choose a different one.');
    const media = action.media.map((value) => {
      if (typeof value !== 'string') return added.get(value)!;
      if (!old?.media.includes(value)) throw Error('That attachment no longer exists.');
      return value;
    });
    const next = {
      ...draft,
      revision: stamp,
      title: draft.title.trim() || 'Untitled prompt',
      id: old?.id ?? crypto.randomUUID(),
      created: old?.created ?? now,
      updated: now,
      favorite: old?.favorite ?? false,
      trashed: old?.trashed ?? null,
      media,
    };
    return {
      categories,
      prompts: old ? prompts.map((p) => (p === old ? next : p)) : [next, ...prompts],
    };
  }
  if (action.type === 'delete') {
    if (!old?.trashed) throw Error('Only prompts in Trash can be deleted.');
    return { categories, prompts: prompts.filter((p) => p !== old) };
  }
  const patch =
    action.type === 'trash'
      ? { trashed: action.trash ? now : null }
      : { favorite: action.favorite };
  return {
    categories,
    prompts: prompts.map((p) => (p === old ? { ...p, ...patch, revision: stamp } : p)),
  };
}

// The showcase frame always shows the original examples. Storage can also be
// blocked, in which case edits last until this tab reloads.
let memory = initial;
const memoryFiles = new Map<string, Upload>();
const previews = new Map<string, Media>();
const database = new Promise<IDBDatabase | null>((resolve) => {
  if (window.self !== window.top) return resolve(null);
  try {
    const open = indexedDB.open('fui-promptdeck', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('library');
    open.onerror = () => resolve(null);
    open.onsuccess = () => resolve(open.result);
  } catch {
    resolve(null);
  }
});

function read<T>(store: IDBObjectStore, key: string) {
  return new Promise<T | undefined>((resolve, reject) => {
    const request = store.get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function original(id: string) {
  const db = await database;
  const file = db
    ? await read<Upload>(db.transaction('library').objectStore('library'), id)
    : memoryFiles.get(id);
  return file && new File([file.bytes], file.name, { type: file.mime });
}

export async function fullSize(media: Media) {
  if (examples.has(media.id)) return media;
  const file = await original(media.id);
  if (!file) throw Error('That attachment no longer exists.');
  return { ...media, name: file.name, mime: file.type, src: URL.createObjectURL(file) };
}

export async function downloadCover(cover: Media) {
  const file = await fullSize(cover);
  const download = document.createElement('a');
  download.href = file.src;
  download.download = file.name;
  download.click();
  if (file.src.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(file.src), 60_000);
}

// Older libraries only stored original bytes. Upgrade each preview on its
// first visit, never opening a trashed file on the way to the active grid.
export async function loadPreviews(library: Library, trash: boolean, signal: AbortSignal) {
  const db = await database;
  if (!db || signal.aborted) return library;
  const prompts = library.prompts.filter((p) => !!p.trashed === trash);
  const missing = prompts.flatMap((p) => p.media.filter((m) => !m.mime));
  if (!missing.length) return library;
  const source = db.transaction('library').objectStore('library');
  const found = await Promise.all(missing.map(({ id }) => read<Media>(source, 'preview:' + id)));
  for (const [index, { id }] of missing.entries()) {
    if (signal.aborted) return library;
    const item = found[index];
    if (item) {
      previews.set(id, item);
      continue;
    }
    // Upgrade one original at a time to bound memory while decoding videos.
    const file = await original(id);
    if (signal.aborted) return library;
    if (!file) {
      // Keep the ID in the editor and let the remaining covers load.
      previews.set(id, {
        ...missing[index],
        name: 'Missing attachment',
        mime: 'application/octet-stream',
      });
      continue;
    }
    const data = await preview(id, file);
    if (signal.aborted) return library;
    previews.set(id, data);
    // A concurrent reset or delete may already have removed this attachment.
    const store = db.transaction('library', 'readwrite').objectStore('library');
    const exists = store.count(id);
    exists.onsuccess = () => {
      if (exists.result) store.put(data, 'preview:' + id);
    };
  }
  return {
    ...library,
    prompts: library.prompts.map((p) => ({
      ...p,
      media: p.media.map((m) => previews.get(m.id) ?? m),
    })),
  };
}

async function update(action?: Change): Promise<Library> {
  const db = await database;
  const added = new Map<File, string>();
  const files = new Map<string, Upload>();
  const images = new Map<string, Media>();
  // Private WebKit windows reject File objects in IndexedDB. Read the bytes
  // before opening a transaction, since waiting for a file would end it.
  if (action?.type === 'prompt') {
    for (const file of action.media) {
      if (typeof file === 'string' || added.has(file)) continue;
      if (!mediaTypes.includes(file.type)) throw Error('Choose a supported image or video.');
      const id = crypto.randomUUID();
      added.set(file, id);
      images.set(id, await preview(id, file));
      files.set(id, { name: file.name, mime: file.type, bytes: await file.arrayBuffer() });
    }
  }

  function apply(previous: Collection) {
    if (!action) return previous;
    return { ...change(previous, action, added), revision: crypto.randomUUID() };
  }
  // Verify the exact version the editor or confirmation started with in
  // the same transaction that replaces the record and removes its files.
  const saved = !db
    ? (memory = apply(memory))
    : await new Promise<Collection>((resolve, reject) => {
        const tx = db.transaction('library', action ? 'readwrite' : 'readonly');
        const store = tx.objectStore('library');
        const read = store.get('prompts');
        let next: Collection;
        read.onsuccess = () => {
          try {
            const previous = read.result ?? initial;
            next = apply(previous);
            if (!action) return;
            if (action.type === 'reset') store.clear();
            store.put(next, 'prompts');
            for (const [id, data] of files) {
              store.put(data, id);
              store.put(images.get(id), 'preview:' + id);
            }
            const kept = attached(next);
            for (const id of attached(previous)) {
              if (kept.has(id)) continue;
              store.delete(id);
              store.delete('preview:' + id);
            }
          } catch (error) {
            reject(error);
            tx.abort();
          }
        };
        tx.oncomplete = () => resolve(next);
        tx.onabort = () => reject(tx.error);
      });
  const kept = attached(saved);
  if (!db) for (const [id, data] of files) memoryFiles.set(id, data);
  for (const [id, item] of images) previews.set(id, item);
  for (const id of previews.keys()) {
    if (kept.has(id)) continue;
    previews.delete(id);
    memoryFiles.delete(id);
  }
  return {
    ...saved,
    temporary: !db && window.self === window.top,
    prompts: saved.prompts.map((p) => ({
      ...p,
      media: p.media.map(
        (id) =>
          examples.get(id) ??
          previews.get(id) ?? {
            id,
            src: '',
            name: 'Attachment',
            mime: '',
            size: 0,
          },
      ),
    })),
  };
}

export const load = () => update();
export const save = (action: Change) => update(action);
