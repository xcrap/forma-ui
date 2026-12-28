type Params = string | URLSearchParams;
type Values = Params | Record<string, string | readonly string[]>;
type Row = string | number;
type Navigation = { replace?: boolean | undefined };

export interface ListOptions {
  /** The names from a GET form that belong to this list. Repeated names are kept. */
  filters: readonly string[];
  /** Allowed sort keys. A minus sign in front of one asks for descending order. */
  sort?: readonly string[] | undefined;
  defaultSort?: string | undefined;
  pageSize?: number | undefined;
  pageSizes?: readonly number[] | undefined;
  /** The server can start with the same search string as the browser. */
  initial?: Params | undefined;
  /** Only these filters go in a view or shared link. Defaults to all except q, query and search. */
  viewFilters?: readonly string[] | undefined;
  /** Views stay in memory unless the application provides both storage and a key. */
  storage?: Pick<Storage, 'getItem' | 'setItem'> | undefined;
  key?: string | undefined;
}

const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
const numberOf = (value: string | null) => (value && /^\d+$/.test(value) ? Number(value) : 0);

function fields(input: Values, names: Set<string>) {
  const values = typeof input === 'string' ? new URLSearchParams(input) : input;
  const entries = Symbol.iterator in values ? values : Object.entries(values);
  const filters = new URLSearchParams();
  for (const [name, entry] of entries) {
    if (!names.has(name)) continue;
    for (const value of typeof entry === 'string' ? [entry] : entry)
      if (value) filters.append(name, value);
  }
  filters.sort();
  return filters;
}

/** State for a filter bar, table and pagination. The page owns the rows and all requests. */
export function createList(options: ListOptions): List {
  const { list, restore } = listState(options);
  restore();
  return list;
}

/** React restores browser-only views after hydration. */
export function listState(options: ListOptions) {
  const reserved = ['sort', 'page', 'size'];
  const names = new Set(options.filters.filter((name) => name && !reserved.includes(name)));
  const shared = new Set(
    [...names].filter(
      (name) => options.viewFilters?.includes(name) ?? !/^(q|query|search)$/i.test(name),
    ),
  );
  const sorts = new Set(options.sort);
  const validSort = (value: string) => value && sorts.has(value.replace(/^-/, ''));
  const firstSort =
    options.defaultSort && validSort(options.defaultSort) ? options.defaultSort : '';
  const size = options.pageSize ?? options.pageSizes?.[0] ?? 20;
  if (!positive(size)) throw new RangeError('Expected a positive page size');
  const validSize = (n: number) =>
    positive(n) && (!options.pageSizes || n === size || options.pageSizes.includes(n));

  function read(input: Params, keys = names) {
    const params = new URLSearchParams(input);
    const sort = params.get('sort') ?? '';
    const page = numberOf(params.get('page'));
    const pageSize = numberOf(params.get('size'));
    return {
      filters: fields(params, keys),
      sort: validSort(sort) ? sort : firstSort,
      page: positive(page) ? page : 1,
      pageSize: validSize(pageSize) ? pageSize : size,
    };
  }
  type State = ReturnType<typeof read>;
  function write(state: State, view = false) {
    const params = view ? fields(state.filters, shared) : new URLSearchParams(state.filters);
    if (state.sort !== firstSort) params.set('sort', state.sort);
    if (state.pageSize !== size) params.set('size', String(state.pageSize));
    if (!view && state.page > 1) params.set('page', String(state.page));
    return params;
  }

  let state = read(options.initial ?? '');
  let revision = 0;
  const listeners = new Set<() => void>();
  function notify() {
    revision++;
    for (const listen of listeners) listen();
  }

  // With every match selected the set holds only the exceptions, even for millions of rows.
  let all = false;
  const ids = new Set<string>();
  function select(rows: Iterable<Row>, checked: (id: string) => boolean) {
    let changed = false;
    for (const row of rows) {
      const id = String(row);
      if (checked(id) === (all !== ids.has(id))) continue;
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      changed = true;
    }
    if (changed) notify();
  }
  function selectAll(checked = true) {
    if (all === checked && !ids.size) return;
    all = checked;
    ids.clear();
    notify();
  }

  let browser: Window | undefined;
  let disconnect: (() => void) | undefined;
  function change(next: State, navigation?: Navigation | false, view = false) {
    const filtered = String(next.filters) !== String(state.filters);
    const changed =
      filtered ||
      next.sort !== state.sort ||
      next.page !== state.page ||
      next.pageSize !== state.pageSize;
    if (!changed && !view) return;
    if (changed && browser && navigation !== false) {
      const { location, history } = browser;
      const url = new URL(location.href);
      for (const name of [...names, ...reserved]) url.searchParams.delete(name);
      for (const [name, value] of write(next)) url.searchParams.append(name, value);
      if (navigation?.replace) history.replaceState(history.state, '', url);
      else history.pushState(history.state, '', url);
    }
    if (filtered || view) {
      all = false;
      ids.clear();
    }
    state = next;
    notify();
  }

  const { storage, key } = options;
  let saved = new Map<string, string>();
  let stored: string | null | undefined;
  let restored = false;
  function restore() {
    if (restored || !storage || !key) return;
    restored = true;
    try {
      stored = storage.getItem(key) ?? null;
      const entries: unknown = JSON.parse(stored ?? '[]');
      if (Array.isArray(entries))
        for (const entry of entries) {
          if (!Array.isArray(entry)) continue;
          const [name, params] = entry;
          if (typeof name === 'string' && name.trim() && typeof params === 'string')
            saved.set(name.trim(), String(write(read(params, shared), true)));
        }
    } catch {
      // A broken or inaccessible store cannot stop the reader using the list.
    }
    if (saved.size) notify();
  }
  function save(next: Map<string, string>) {
    if (storage && key) {
      try {
        // A stale tab must not overwrite views saved, renamed or deleted in another.
        if ((storage.getItem(key) ?? null) !== stored) return false;
        const value = JSON.stringify([...next]);
        storage.setItem(key, value);
        stored = value;
      } catch {
        return false;
      }
    }
    saved = next;
    notify();
    return true;
  }

  const list = {
    subscribe(listen: () => void) {
      listeners.add(listen);
      return () => {
        listeners.delete(listen);
      };
    },
    revision: () => revision,
    /** Adopt the current address, then follow Back and Forward. Return the cleanup function. */
    connect(win: Window = window) {
      disconnect?.();
      browser = win;
      const fromURL = () => change(read(win.location.search), false);
      const stop = () => {
        win.removeEventListener('popstate', fromURL);
        if (disconnect === stop) browser = disconnect = undefined;
      };
      disconnect = stop;
      win.addEventListener('popstate', fromURL);
      fromURL();
      return stop;
    },
    get params() {
      return write(state);
    },
    get filters() {
      return new URLSearchParams(state.filters);
    },
    get sort() {
      return state.sort;
    },
    get page() {
      return state.page;
    },
    get pageSize() {
      return state.pageSize;
    },
    /** A link to the current view, without the page, selection or unrelated query parameters. */
    href() {
      const query = String(write(state, true));
      const path = browser?.location.pathname ?? '';
      return (path.startsWith('//') ? '/.' + path : path) + (query || !path ? '?' + query : '');
    },
    setParams(input: Params, navigation?: Navigation) {
      change(read(input), navigation);
    },
    setFilters(input: Values, navigation?: Navigation) {
      change({ ...state, filters: fields(input, names), page: 1 }, navigation);
    },
    setSort(sort: string, navigation?: Navigation) {
      if (!sort || validSort(sort))
        change({ ...state, sort: sort || firstSort, page: 1 }, navigation);
    },
    setPage(page: number, navigation?: Navigation) {
      if (positive(page)) change({ ...state, page }, navigation);
    },
    setPageSize(pageSize: number, navigation?: Navigation) {
      if (validSize(pageSize)) change({ ...state, pageSize, page: 1 }, navigation);
    },
    /** Once the result count is known, replace a page that no longer exists. */
    clamp(total: number) {
      const last = Math.max(1, Math.ceil(total / state.pageSize));
      if (total >= 0 && state.page > last) change({ ...state, page: last }, { replace: true });
      return state.page;
    },
    /** When all is true, ids are exclusions. Otherwise they are the selected rows. */
    get selection() {
      return { all, ids: [...ids] };
    },
    /** Restore a selection after undoing an action in the same results. */
    setSelection(snapshot: { all: boolean; ids: readonly string[] }) {
      all = snapshot.all;
      ids.clear();
      for (const id of snapshot.ids) ids.add(id);
      notify();
    },
    isSelected: (id: Row) => all !== ids.has(String(id)),
    selectedCount: (total: number) =>
      Math.max(0, Math.min(total, all ? total - ids.size : ids.size)),
    select(rows: Row | Iterable<Row>, checked = true) {
      select(typeof rows === 'object' ? rows : [rows], () => checked);
    },
    /** Apply a table's checked values to this page alone. */
    selectPage(visible: Iterable<Row>, checked: Iterable<Row>) {
      const wanted = new Set(Array.from(checked, String));
      select(visible, (id) => wanted.has(id));
    },
    selectAll,
    clearSelection: () => selectAll(false),
    get views() {
      return [...saved].map(([name, params]) => ({ name, params }));
    },
    get viewParams() {
      return String(write(state, true));
    },
    /** Create a view or replace the one with this name. A storage failure leaves it untouched. */
    saveView(name: string, params?: Params) {
      // A child can act in its own effect before the parent's first effect.
      restore();
      const source = params === undefined ? state : read(params, shared);
      return !!name.trim() && save(new Map(saved).set(name.trim(), String(write(source, true))));
    },
    /** Start at page one with nothing selected. An empty name restores the unfiltered list. */
    applyView(name: string, navigation?: Navigation) {
      restore();
      const params = name ? saved.get(name.trim()) : '';
      if (params === undefined) return false;
      change(read(params, shared), navigation, true);
      return true;
    },
    renameView(from: string, to: string) {
      restore();
      const name = to.trim();
      if (!name || !saved.has(from.trim()) || saved.has(name)) return false;
      return save(
        new Map([...saved].map(([key, value]) => [key === from.trim() ? name : key, value])),
      );
    },
    deleteView(name: string) {
      restore();
      const next = new Map(saved);
      return next.delete(name.trim()) && save(next);
    },
  };
  return { list, restore };
}

export type List = ReturnType<typeof listState>['list'];
