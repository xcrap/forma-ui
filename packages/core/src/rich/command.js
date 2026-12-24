import { composing } from '../composing.js';
import { closeDialog, followDialog, openDialog } from '../dialog.js';
import { fold } from '../fold.js';
import { word } from '../words.js';

let count = 0;

/** One highlight for the whole page, since a name can be registered once. */
const NAME = 'fui-command-match';
function highlightOf(win) {
  if (!win.CSS.highlights || !win.Highlight) return undefined;
  if (!win.CSS.highlights.has(NAME)) win.CSS.highlights.set(NAME, new win.Highlight());
  return win.CSS.highlights.get(NAME);
}

/** Where a folded word sits in a text, at the start of one of its words if it can. */
function find(text, word) {
  let folded = '';
  const places = [];
  let place = 0;
  for (const letter of text) {
    const plain = fold(letter);
    for (let index = 0; index < plain.length; index++) places.push(place);
    folded += plain;
    place += letter.length;
  }
  places.push(place);
  let at = folded.indexOf(word);
  for (let next = at; next > 0; next = folded.indexOf(word, next + 1))
    if (!/[\p{L}\p{N}]/u.test(folded[next - 1])) {
      at = next;
      break;
    }
  return at < 0 ? undefined : [places[at], places[at + word.length]];
}

export function enhanceCommand(root) {
  const dialog = root.querySelector('dialog');
  const panel = dialog ?? root;
  const search = panel.querySelector('input[type="search"]');
  const list = panel.querySelector('[data-part="actions"]');
  const trigger = root.querySelector('[data-command-open]');
  const back = panel.querySelector('[data-command-back]');
  if (!search) return () => {};
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const highlight = highlightOf(doc.defaultView);
  const ranges = new Set();
  const prefix = 'fui-command-' + ++count;
  const items = () => Array.from(panel.querySelectorAll('[data-command]'));
  const visible = () => items().filter((item) => !item.hidden && !item.matches(':disabled'));
  // The rows that opened a page, the last one for the page in view.
  let trail = [];
  const page = () => trail.at(-1)?.dataset.opens ?? '';
  const onPage = (item) => {
    // Around the palette the attribute means something else.
    const place = item.closest('[data-page]');
    return (list.contains(place) ? place.dataset.page : '') === page();
  };
  let active;
  let decorated = 0;

  /**
   * Scripts turn the plain field and buttons into a combobox: focus stays in the field while
   * the arrows move through the options. Without scripts every action is a normal tab stop.
   */
  function decorate() {
    const name = (element) => (element.id ||= prefix + '-' + ++decorated);
    search.setAttribute('role', 'combobox');
    search.setAttribute('aria-autocomplete', 'list');
    search.setAttribute('aria-controls', name(list));
    list.setAttribute('role', 'listbox');
    if (!list.hasAttribute('aria-label'))
      list.setAttribute(
        'aria-label',
        search.getAttribute('aria-label') || word(root, 'resultsLabel'),
      );
    for (const group of list.querySelectorAll('[data-command-group]')) {
      const title = group.querySelector('[data-part="group-title"]');
      if (!title) continue;
      group.setAttribute('role', 'group');
      group.setAttribute('aria-labelledby', name(title));
    }
    for (const item of items()) {
      name(item);
      item.setAttribute('role', 'option');
      item.tabIndex = -1;
    }
    panel.querySelector('[data-part="empty"]')?.setAttribute('role', 'status');
  }

  function activate(item, scroll) {
    active = item;
    for (const other of items()) {
      const selected = other === item;
      other.setAttribute('aria-selected', String(selected));
      other.toggleAttribute('data-active', selected);
    }
    if (item) search.setAttribute('aria-activedescendant', item.id);
    else search.removeAttribute('aria-activedescendant');
    if (!scroll || !item) return;
    // The first row of a group brings the name of the group along.
    const group = item.closest('[data-command-group]');
    if (group?.querySelector('[data-command]:not([hidden], :disabled)') === item)
      group.querySelector('[data-part="group-title"]')?.scrollIntoView({ block: 'nearest' });
    item.scrollIntoView({ block: 'nearest' });
  }

  /** Mark the letters that were typed. It adds no elements, so rows can belong to a framework. */
  function mark(words) {
    if (!highlight) return;
    for (const range of ranges) highlight.delete(range);
    ranges.clear();
    for (const item of items()) {
      let marked = false;
      if (!item.hidden) {
        const texts = [];
        const walker = doc.createTreeWalker(item, NodeFilter.SHOW_TEXT);
        while (walker.nextNode())
          if (!walker.currentNode.parentElement.closest('kbd, [data-part="leading"]'))
            texts.push(walker.currentNode);
        for (const word of words)
          for (const text of texts) {
            const place = find(text.data, word);
            if (!place) continue;
            const range = doc.createRange();
            range.setStart(text, place[0]);
            range.setEnd(text, place[1]);
            ranges.add(range);
            highlight.add(range);
            marked = true;
            break;
          }
      }
      item.toggleAttribute('data-matched', marked);
    }
  }

  function filter() {
    match();
    activate(visible()[0]);
    if (list) list.scrollTop = 0;
  }

  function match() {
    const words = fold(search.value).trim().split(/\s+/);
    // A server that has searched already knows better than the words on the rows.
    const searched = root.dataset.filter === 'none';
    items().forEach((item) => {
      const haystack = fold(item.textContent + ' ' + (item.dataset.keywords || ''));
      item.hidden = !onPage(item) || !(searched || words.every((word) => haystack.includes(word)));
    });
    panel.querySelectorAll('[data-command-group]').forEach((group) => {
      group.hidden = !group.querySelector('[data-command]:not([hidden])');
    });
    const found = visible().length > 0;
    const empty = panel.querySelector('[data-part="empty"]');
    if (empty) empty.hidden = found || root.hasAttribute('data-loading');
    search.setAttribute('aria-expanded', String(found));
    mark(words.filter(Boolean));
  }

  function start() {
    turn([]);
    search.focus();
  }

  /** Show another page of rows, with an empty search. Going back lands on the row it came from. */
  function turn(next) {
    const left = next.length < trail.length ? trail[next.length] : undefined;
    trail = next;
    if (back) back.hidden = !trail.length;
    const typed = search.value;
    search.value = '';
    filter();
    if (left && visible().includes(left)) activate(left, true);
    if (typed) report();
  }
  const report = () =>
    root.dispatchEvent(
      new CustomEvent('ui:command-query', { bubbles: true, detail: { query: search.value } }),
    );
  // However it opens, the palette starts from an empty search.
  dialog?.addEventListener(
    'ui:open-change',
    (event) => {
      if (event.target === dialog && event.detail.open) start();
    },
    { signal },
  );
  const unfollow = dialog && followDialog(dialog);
  // So does a list in a menu or a popover, which is how a long menu gets a filter.
  if (!dialog)
    root.closest('[popover]')?.addEventListener(
      'toggle',
      ({ target, newState }) => {
        if (newState === 'open' && target.contains(root)) start();
      },
      { signal },
    );
  trigger?.addEventListener(
    'click',
    () => {
      // Safari does not focus a clicked button, and focus has to come back to it.
      trigger.focus({ preventScroll: true });
      if (dialog) openDialog(dialog);
      else start();
    },
    { signal },
  );
  search.addEventListener(
    'input',
    () => {
      filter();
      report();
    },
    { signal },
  );
  doc.addEventListener(
    'keydown',
    (event) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        !(event.metaKey || event.ctrlKey)
      )
        return;
      if (
        root.dataset.shortcut &&
        event.key.toLowerCase() === root.dataset.shortcut.toLowerCase()
      ) {
        event.preventDefault();
        if (!dialog) start();
        else if (dialog.open) closeDialog(dialog);
        else openDialog(dialog);
      }
    },
    { signal },
  );
  panel.addEventListener(
    'click',
    (event) => {
      if (event.target.closest('[data-command-close]')) {
        if (dialog) closeDialog(dialog);
        return;
      }
      if (event.target.closest('[data-command-back]')) {
        turn(trail.slice(0, -1));
        search.focus();
        return;
      }
      const action = event.target.closest('[data-command]');
      if (!action || action.matches(':disabled')) return;
      if (action.dataset.opens) {
        // Around the list there can be a menu that closes at any choice.
        event.preventDefault();
        turn([...trail, action]);
        return;
      }
      if (dialog) closeDialog(dialog);
      root.dispatchEvent(
        new CustomEvent('ui:command', { bubbles: true, detail: { value: action.dataset.command } }),
      );
    },
    { signal },
  );
  panel.addEventListener(
    'mousedown',
    (event) => {
      if (event.target.closest('[data-command]')) event.preventDefault();
    },
    { signal },
  );
  // Move, not enter: a list that scrolls under a still pointer must not steal the highlight.
  // Down is for touch, where the pressed row would otherwise light up beside the active one.
  for (const type of ['pointermove', 'pointerdown']) {
    panel.addEventListener(
      type,
      (event) => {
        const item = event.target.closest('[data-command]');
        if (item && item !== active && !item.matches(':disabled')) activate(item);
      },
      { signal },
    );
  }
  search.addEventListener(
    'keydown',
    (event) => {
      if (composing(event)) return;
      const options = visible();
      const index = options.indexOf(active);
      if (event.key === 'Escape' && dialog) {
        // Chrome would only empty the field, and the button beside it says that Escape closes.
        event.preventDefault();
        closeDialog(dialog);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        active?.click();
      } else if (event.key === 'Backspace' && !search.value && trail.length) {
        event.preventDefault();
        turn(trail.slice(0, -1));
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        if (options.length)
          activate(options[(index + step + options.length) % options.length], true);
      }
    },
    { signal },
  );
  // Rows can arrive or change while the palette is open. Keep the reader's place among them.
  const observer = new MutationObserver(() => {
    decorate();
    list.setAttribute('aria-busy', String(root.hasAttribute('data-loading')));
    match();
    activate(visible().includes(active) ? active : visible()[0]);
  });
  if (list) {
    decorate();
    observer.observe(list, { childList: true, subtree: true });
    observer.observe(root, { attributeFilter: ['data-loading', 'data-filter'] });
  }
  filter();
  return () => {
    life.abort();
    observer.disconnect();
    for (const range of ranges) highlight.delete(range);
    unfollow?.();
    if (dialog?.isConnected && dialog.open) dialog.close();
    for (const name of ['role', 'aria-expanded', 'aria-activedescendant'])
      search.removeAttribute(name);
    list?.removeAttribute('role');
    for (const item of items()) {
      item.hidden = false;
      for (const name of ['role', 'tabindex', 'aria-selected', 'data-active', 'data-matched'])
        item.removeAttribute(name);
    }
  };
}
