type Value = { value: string };
type Open = { open: boolean };
/**
 * Why something opened or closed: its button (`trigger`), a close button (`close`), a choice made in
 * it (`pick`), the key (`escape`), a press outside it (`outside`), a finger that pushed it away
 * (`swipe`), focus that moved on (`blur`), the pointer or focus on its trigger (`hover`), or its
 * trigger scrolled out of view or folded away with its bar (`away`).
 */
export type OpenReason =
  'trigger' | 'close' | 'pick' | 'escape' | 'outside' | 'swipe' | 'blur' | 'hover' | 'away';
/** A change that a script makes has no reason. */
type OpenChange = Open & { reason?: OpenReason };
type Page = { page: string };
type Section = Value & Open & { values: string[] };
/** All values, and those that come or go. */
type Tags = { value: string[]; added: string[]; removed: string[] };

/**
 * An event of a week planner. Its day is a text such as `2027-03-10` and its times are texts such as
 * `09:00`, as the clock on the wall shows them, without a time zone. The last one of a day is `24:00`.
 */
export interface PlannerEvent {
  id: string;
  name: string;
  /** Missing where the columns are no days. */
  day?: string | undefined;
  /** The `data-column` it is in, where the columns are rooms, people or days without a date. */
  column?: string | undefined;
  start: string;
  end: string;
  /** Its color, from 1 to 4. */
  kind?: number | undefined;
}
/** What somebody asks for. An event that is there already comes with how it was `before`. */
export type PlannerChange = PlannerEvent & {
  type: 'add' | 'move' | 'resize' | 'rename' | 'kind' | 'remove';
  before?: PlannerEvent;
};

/** What a context menu was opened on. Other components, and a menu opened by a script, say nothing. */
export interface ContextAbout {
  /** The element that was pressed, or that had the focus when a key asked for the menu. */
  target?: Element;
  /** The value of the nearest `data-context-value` around it. */
  context?: string;
}

/**
 * What the components tell the page, by the name of the event. All of them bubble. The ones that
 * start with `fui:before-` ask first, and `preventDefault()` keeps things as they are.
 *
 * Some ask first without that in their name. The page still shows the old state when they come, no
 * second event reports the change, and `preventDefault()` refuses it: `fui:day-select`,
 * `fui:dismiss`, `fui:file-remove`, `fui:kanban-move`, `fui:panel-change`, `fui:sidebar-change`,
 * `fui:sidebar-sheet`, `fui:sort` of a gallery, `fui:swatch-add`, `fui:swipe-action`,
 * `fui:tab-close`, `fui:table-expand`, `fui:table-sort`, `fui:tree-expand` and `fui:tree-select`.
 *
 * With these, `preventDefault()` means that the page does the work itself: `fui:action`,
 * `fui:autocomplete-select`, `fui:compose`, `fui:confirm`, `fui:create`, `fui:event-open`,
 * `fui:filter-change`, `fui:toast-action` and `fui:upload`.
 */
export interface FormaEventMap {
  'fui:accordion-change': CustomEvent<Section>;
  /**
   * From a form or a button with `data-busy="auto"`. It is busy until the promises that it is handed
   * are over. `button` is the one that was pressed.
   */
  'fui:action': CustomEvent<{
    button?: HTMLButtonElement;
    waitUntil(work: Promise<unknown>): void;
  }>;
  'fui:autocomplete-select': CustomEvent<Value & { label: string }>;
  'fui:before-accordion-change': CustomEvent<Section>;
  /** The card that comes forward, or null when all of them go back. */
  'fui:before-card-change': CustomEvent<{ value: string | null }>;
  'fui:before-events-change': CustomEvent<PlannerChange>;
  'fui:before-open-change': CustomEvent<OpenChange & ContextAbout>;
  'fui:before-page-change': CustomEvent<Page>;
  /** An empty value clears the choice. */
  'fui:before-segment-change': CustomEvent<Value>;
  'fui:before-tab-change': CustomEvent<Value>;
  'fui:before-tags-change': CustomEvent<Tags>;
  'fui:card-change': CustomEvent<{ value: string | null }>;
  'fui:changes': CustomEvent<{ count: number; changed: boolean }>;
  'fui:color-change': CustomEvent<Value>;
  'fui:command': CustomEvent<Value>;
  'fui:command-query': CustomEvent<{ query: string }>;
  'fui:complete': CustomEvent<{ code: string }>;
  'fui:compose': CustomEvent<{ text: string; formData: FormData }>;
  /** The dialog waits for the promise that it is handed, and stays open if that fails. */
  'fui:confirm': CustomEvent<{ waitUntil(work: Promise<unknown>): void }>;
  'fui:context-select': CustomEvent<Value & ContextAbout>;
  /** After the press. `copied` is false where the browser refused. */
  'fui:copy': CustomEvent<{ text: string; copied: boolean }>;
  'fui:country-change': CustomEvent<{ country: string }>;
  'fui:create': CustomEvent<Value>;
  'fui:day-select': CustomEvent<Value & { date: string }>;
  /** Other days of a week planner are in view. */
  'fui:days-change': CustomEvent<{ first: string; last: string }>;
  'fui:dismiss': CustomEvent<null>;
  'fui:dropdown-select': CustomEvent<Value>;
  'fui:editor-change': CustomEvent<{ html: string }>;
  'fui:editor-error': CustomEvent<null>;
  /** Somebody has pressed an event of a week planner. Prevent it to show your own dialog. */
  'fui:event-open': CustomEvent<PlannerEvent>;
  'fui:events-change': CustomEvent<PlannerChange>;
  'fui:file-remove': CustomEvent<Value>;
  'fui:filter-change': CustomEvent<{ params: URLSearchParams; count: number }>;
  /**
   * Write other words for the value into `text`. The `index` says which end of a range it is. A ruler
   * also asks for the figures on its tape, and a knob for its ends and for how it is now. When a knob
   * asks for its value it has a `state`, and the words for the `line` below can change too.
   */
  'fui:format': CustomEvent<{
    value: number;
    text: string;
    index?: number;
    now?: number | undefined;
    state?: 'above' | 'same' | 'below' | 'off';
    line?: string | undefined;
  }>;
  'fui:gallery-select': CustomEvent<{ values: string[] }>;
  'fui:kanban-move': CustomEvent<{ card: string; from: string; to: string; before: string | null }>;
  'fui:month-change': CustomEvent<{ month: string }>;
  'fui:open-change': CustomEvent<OpenChange & ContextAbout>;
  'fui:page-change': CustomEvent<Page>;
  'fui:panel-change': CustomEvent<{ index: number; collapsed: boolean }>;
  /** In E.164 once it is a whole number, and as it was typed until then. */
  'fui:phone-change': CustomEvent<Value>;
  /** With an `index` of -1, no point is read any more. */
  'fui:point-change': CustomEvent<{
    index: number;
    label: string;
    values: { label: string; value: number; text: string }[];
  }>;
  'fui:resize': CustomEvent<{ sizes: number[] }>;
  'fui:reveal': CustomEvent<{ revealed: boolean }>;
  /** The exact place of a ruler while it moves, also between two steps of its range. */
  'fui:ruler-slide': CustomEvent<{ value: number }>;
  'fui:search': CustomEvent<{ query: string }>;
  'fui:sidebar-change': CustomEvent<{ collapsed: boolean }>;
  'fui:sidebar-sheet': CustomEvent<Open>;
  /** A signature was drawn or typed, or is gone. The value is the name, or an SVG as text. */
  'fui:signature-change': CustomEvent<Value & { state: 'empty' | 'drawn' | 'typed' }>;
  /** Undo was pressed in a field that is signed. It stays signed if this is prevented. */
  'fui:signature-reopen': CustomEvent<null>;
  'fui:slide-change': CustomEvent<{ index: number }>;
  /** A gallery asks first, and says which item goes where. The places are counted from zero. */
  'fui:sort': CustomEvent<{
    order: (string | File)[];
    value?: string;
    from?: number;
    to?: number;
  }>;
  'fui:stop': CustomEvent<null>;
  'fui:swatch-add': CustomEvent<Value>;
  /**
   * From a row of a swipe list, for the button with this value: pulled out to the end (`swipe`), or
   * pressed. It waits for the promises that it is handed, and the row comes back if one fails or
   * answers `false`. A row that `leaves` is taken out of the list after that, and `undo` puts it back.
   */
  'fui:swipe-action': CustomEvent<
    Value & {
      reason: 'swipe' | 'press';
      leaves: boolean;
      waitUntil(work: Promise<unknown>): void;
      undo(): void;
    }
  >;
  'fui:tab-change': CustomEvent<Value>;
  'fui:tab-close': CustomEvent<Value>;
  'fui:table-expand': CustomEvent<Open & { id: string }>;
  'fui:table-resize': CustomEvent<{ column: number; key?: string; width: number }>;
  'fui:table-select': CustomEvent<{ values: string[] }>;
  'fui:table-sort': CustomEvent<{
    column: number;
    key?: string;
    direction: 'ascending' | 'descending';
  }>;
  'fui:tags-change': CustomEvent<Tags>;
  /** It runs, waits or is over, or has another length. The times are in seconds. */
  'fui:timer-change': CustomEvent<{
    state: 'ready' | 'running' | 'paused' | 'done';
    left: number;
    duration: number;
  }>;
  'fui:timer-done': CustomEvent<null>;
  'fui:toast-action': CustomEvent<{ trigger: HTMLElement }>;
  'fui:toggle': CustomEvent<{ pressed: boolean }>;
  'fui:tree-expand': CustomEvent<Value & { expanded: boolean; values: string[] }>;
  'fui:tree-load': CustomEvent<Value & { fail(): void }>;
  /** `selected` and `values` come with a tree that has several choices. */
  'fui:tree-select': CustomEvent<Value & { selected?: boolean; values?: string[] }>;
  /**
   * A new file, before it is sent or added to the form. Call `respondWith` with a changed `File`, a
   * promise of one, or a function that makes one, which only runs for a few files at the same time.
   * Nothing leaves the file as it is, and an `Error` refuses it with its message.
   */
  'fui:transform': CustomEvent<{
    file: File;
    signal: AbortSignal;
    respondWith(
      answer: File | Promise<File | void> | (() => File | void | Promise<File | void>),
    ): void;
  }>;
  /** Prevent it to send the file yourself, and call `done` with its name or `fail` with why not. */
  'fui:upload': CustomEvent<{
    file: File;
    signal: AbortSignal;
    progress(share: number): void;
    done(value?: string | void): void;
    fail(message?: string): void;
  }>;
  /** Before each request to `data-upload-url`. Set the headers that your server needs. */
  'fui:upload-request': CustomEvent<{ file: File; headers: Headers }>;
  /** The server has the file, and calls it `value`. */
  'fui:uploaded': CustomEvent<Value & { file: File }>;
  /** Another picture is open in a viewer, or none any more. */
  'fui:view-change': CustomEvent<{
    index: number | null;
    value: string | null;
    href: string | null;
  }>;
}

// So `addEventListener('fui:tab-change', …)` knows its event on every element, the document and the
// window.
declare global {
  interface GlobalEventHandlersEventMap extends FormaEventMap {}
  interface ElementEventMap extends FormaEventMap {}
  interface ShadowRootEventMap extends FormaEventMap {}
}
