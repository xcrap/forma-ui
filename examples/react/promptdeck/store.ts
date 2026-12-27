import { mediaTypes, type Category, type Draft, type Library, type Prompt } from './library';
import { samples } from './samples';

export type Change =
  | { type: 'category'; id?: string; name: string; color: string }
  | { type: 'deleteCategory'; id: string }
  | { type: 'prompt'; id?: string; draft: Draft; media: (File | string)[] }
  | { type: 'favorite'; id: string; favorite: boolean }
  | { type: 'trash'; id: string; trash: boolean }
  | { type: 'delete'; id: string }
  | { type: 'reset' };
export type Modify = typeof save;

// Only the ordered IDs belong to a prompt. Sample URLs can change with each
// build and a blob URL only works in the document that created it.
type Entry = Omit<Prompt, 'media'> & { media: string[] };
type Collection = { prompts: Entry[]; categories: Category[] };
type Upload = { name: string; mime: string; bytes: ArrayBuffer };
const starter = samples();
const sources = new Map(starter.prompts.flatMap((p) => p.media.map((m) => [m.id, m] as const)));
const initial: Collection = {
  categories: starter.categories,
  prompts: starter.prompts.map((p) => ({ ...p, media: p.media.map((m) => m.id) })),
};
const attached = (library: Collection) => new Set(library.prompts.flatMap((p) => p.media));

function display(library: Collection, files: Map<string, Upload>): Library {
  const kept = attached(library);
  for (const [id, item] of sources) {
    if (!kept.has(id) && item.src.startsWith('blob:')) {
      URL.revokeObjectURL(item.src);
      sources.delete(id);
    }
  }
  for (const [id, { name, mime, bytes }] of files) {
    if (sources.has(id)) continue;
    const src = URL.createObjectURL(new Blob([bytes], { type: mime }));
    sources.set(id, { id, name, mime, size: bytes.byteLength, src });
  }
  return {
    categories: library.categories,
    prompts: library.prompts.map((p) => ({
      ...p,
      media: p.media.flatMap((id) => sources.get(id) ?? []),
    })),
  };
}

function change(
  { categories, prompts }: Collection,
  action: Change,
  added: Map<File, string>,
): Collection {
  if (action.type === 'reset') return initial;
  if (action.type === 'category') {
    const name = action.name.trim();
    if (!name) throw Error('Enter a category name.');
    if (action.id && !categories.some((c) => c.id === action.id))
      throw Error('That category no longer exists.');
    if (categories.some((c) => c.id !== action.id && c.name.toLowerCase() === name.toLowerCase()))
      throw Error('That category already exists.');
    const item = { id: action.id ?? crypto.randomUUID(), name, color: action.color };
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
      prompts: prompts.map((p) => (p.category === action.id ? { ...p, category: null } : p)),
    };
  }

  const old = prompts.find((p) => p.id === action.id);
  if (action.id && !old) throw Error('That prompt no longer exists.');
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
  if (action.type === 'delete') return { categories, prompts: prompts.filter((p) => p !== old) };
  const patch =
    action.type === 'trash'
      ? { trashed: action.trash ? now : null }
      : { favorite: action.favorite };
  return { categories, prompts: prompts.map((p) => (p === old ? { ...p, ...patch } : p)) };
}

// The showcase frame always shows the original examples. Storage can also be
// blocked, in which case edits last until this tab reloads.
let memory = initial;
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

async function update(action?: Change): Promise<Library> {
  const db = await database;
  const added = new Map<File, string>();
  const files = new Map<string, Upload>();
  // Private WebKit windows reject File objects in IndexedDB. Read the bytes
  // before opening a transaction, since waiting for a file would end it.
  if (action?.type === 'prompt') {
    for (const file of action.media) {
      if (typeof file === 'string' || added.has(file)) continue;
      if (!mediaTypes.includes(file.type)) throw Error('Choose a supported image or video.');
      const id = crypto.randomUUID();
      added.set(file, id);
      files.set(id, { name: file.name, mime: file.type, bytes: await file.arrayBuffer() });
    }
  }
  if (!db) {
    if (action) memory = change(memory, action, added);
    return display(memory, files);
  }

  // Write only the files that changed. Editing a title or starring a card
  // should never copy every video in the library.
  const saved = await new Promise<Collection>((resolve, reject) => {
    const tx = db.transaction('library', action ? 'readwrite' : 'readonly');
    const store = tx.objectStore('library');
    const read = store.get('prompts');
    let next: Collection;
    read.onsuccess = () => {
      try {
        const previous = read.result ?? initial;
        next = action ? change(previous, action, added) : previous;
        const kept = attached(next);
        if (action?.type === 'reset') store.clear();
        else if (action) {
          store.put(next, 'prompts');
          for (const [id, data] of files) store.put(data, id);
          for (const id of attached(previous)) if (!kept.has(id)) store.delete(id);
        }
        for (const id of kept) {
          if (sources.has(id) || files.has(id)) continue;
          const file = store.get(id);
          file.onsuccess = () => {
            if (file.result) files.set(id, file.result);
          };
        }
      } catch (error) {
        reject(error);
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(next);
    tx.onabort = () => reject(tx.error);
  });
  return display(saved, files);
}

export const load = () => update();
export const save = (action: Change) => update(action);
