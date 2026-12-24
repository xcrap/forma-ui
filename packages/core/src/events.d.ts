type Value = { value: string };
type Open = { open: boolean };
type Page = { page: string };
type Section = Value & Open & { values: string[] };

/**
 * What the components tell the page, by the name of the event. All of them bubble. The ones that
 * start with `ui:before-` ask first, and `preventDefault()` keeps things as they are.
 */
export interface FormaEventMap {
  'ui:accordion-change': CustomEvent<Section>;
  'ui:autocomplete-select': CustomEvent<Value & { label: string }>;
  'ui:before-accordion-change': CustomEvent<Section>;
  'ui:before-open-change': CustomEvent<Open & { reason?: string }>;
  'ui:before-page-change': CustomEvent<Page>;
  'ui:before-tab-change': CustomEvent<Value>;
  'ui:changes': CustomEvent<{ count: number; changed: boolean }>;
  'ui:color-change': CustomEvent<Value>;
  'ui:command': CustomEvent<Value>;
  'ui:command-query': CustomEvent<{ query: string }>;
  'ui:complete': CustomEvent<{ code: string }>;
  'ui:compose': CustomEvent<{ text: string; formData: FormData }>;
  /** The dialog waits for the promise that it is handed, and stays open if that fails. */
  'ui:confirm': CustomEvent<{ waitUntil(work: Promise<unknown>): void }>;
  'ui:context-select': CustomEvent<Value>;
  'ui:country-change': CustomEvent<{ country: string }>;
  'ui:create': CustomEvent<Value>;
  'ui:day-select': CustomEvent<Value & { date: string }>;
  'ui:dismiss': CustomEvent<null>;
  'ui:dropdown-select': CustomEvent<Value>;
  'ui:editor-change': CustomEvent<{ html: string }>;
  'ui:editor-error': CustomEvent<null>;
  'ui:file-remove': CustomEvent<Value>;
  'ui:filter-change': CustomEvent<{ params: URLSearchParams; count: number }>;
  /** Write other words for the value into `text`. */
  'ui:format': CustomEvent<{ value: number; text: string; index?: number }>;
  'ui:kanban-move': CustomEvent<{ card: string; from: string; to: string; before: string | null }>;
  'ui:month-change': CustomEvent<{ month: string }>;
  'ui:open-change': CustomEvent<Open>;
  'ui:page-change': CustomEvent<Page>;
  'ui:panel-change': CustomEvent<{ index: number; collapsed: boolean }>;
  /** With an `index` of -1, no point is read any more. */
  'ui:point-change': CustomEvent<{
    index: number;
    label: string;
    values: { label: string; value: number; text: string }[];
  }>;
  'ui:resize': CustomEvent<{ sizes: number[] }>;
  'ui:reveal': CustomEvent<{ revealed: boolean }>;
  'ui:search': CustomEvent<{ query: string }>;
  'ui:sidebar-change': CustomEvent<{ collapsed: boolean }>;
  'ui:sidebar-sheet': CustomEvent<Open>;
  'ui:slide-change': CustomEvent<{ index: number }>;
  'ui:sort': CustomEvent<{ order: (string | File)[] }>;
  'ui:stop': CustomEvent<null>;
  'ui:swatch-add': CustomEvent<Value>;
  'ui:tab-change': CustomEvent<Value>;
  'ui:tab-close': CustomEvent<Value>;
  'ui:table-expand': CustomEvent<Open & { id: string }>;
  'ui:table-resize': CustomEvent<{ column: number; key?: string; width: number }>;
  'ui:table-select': CustomEvent<{ values: string[] }>;
  'ui:table-sort': CustomEvent<{
    column: number;
    key?: string;
    direction: 'ascending' | 'descending';
  }>;
  'ui:toast-action': CustomEvent<{ trigger: HTMLElement }>;
  'ui:toggle': CustomEvent<{ pressed: boolean }>;
  'ui:tree-expand': CustomEvent<Value & { expanded: boolean; values: string[] }>;
  'ui:tree-load': CustomEvent<Value & { fail(): void }>;
  /** `selected` and `values` come with a tree that has several choices. */
  'ui:tree-select': CustomEvent<Value & { selected?: boolean; values?: string[] }>;
  /** Prevent it to send the file yourself, and call `done` with its name or `fail` with why not. */
  'ui:upload': CustomEvent<{
    file: File;
    signal: AbortSignal;
    progress(share: number): void;
    done(value?: string | void): void;
    fail(message?: string): void;
  }>;
}

// So `addEventListener('ui:tab-change', …)` knows its event on every element, the document and the
// window.
declare global {
  interface GlobalEventHandlersEventMap extends FormaEventMap {}
  interface ElementEventMap extends FormaEventMap {}
  interface ShadowRootEventMap extends FormaEventMap {}
}
