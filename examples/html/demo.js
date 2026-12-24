import { clearProblem, enhance, notify } from '../../packages/core/src/index.js';
import { saveAppearance, syncTheme } from '../../packages/core/src/theme.js';
import {
  add,
  bounds,
  canMove,
  drop,
  fits,
  issue,
  longestStory,
  moves,
  pack,
  pagesLabel,
  pagesOver,
  paginate,
  range,
  remove,
  resize,
  samePlan,
  sections,
  sectionSize,
  statuses,
  unpack,
} from './plan.js';
import { createFlatplan } from './flatplan.js';
import { drawPage, make } from './pages.js';

// The inline script in the head set the mode early. syncTheme owns it from now on.
delete document.documentElement.dataset.theme;
syncTheme();
enhance();

const pageSize = 8;
const draftKey = 'forma-ui:editorial-example:drafts:v1';
const planKey = 'forma-ui:editorial-example:plan:v1';
const tones = {
  'Ana Freitas': 'sage',
  'Marta Rocha': 'ochre',
  'João Costa': 'iris',
};
/** Links and drafts from an earlier version of this example still use the old names. */
const renamed = { scheduled: 'laid-out', published: 'sent' };
const statusFrom = (value) => {
  const status = renamed[value] ?? value ?? '';
  return Object.hasOwn(statuses, status) ? status : '';
};

const find = (selector, root = document) => root.querySelector(selector);
const stories = find('#stories');
const filters = find('[data-ui="filter-bar"]');
const editor = find('#editor');
const notice = find('[data-ui="toast-region"]');
const register = find('.register');
const pages = find('[data-ui="pagination"] ol');
const proof = find('[data-proof]');
const planStatus = find('[data-plan-status]');

const icon = (name) =>
  make('span', { 'data-ui': 'icon', 'data-icon': name, 'aria-hidden': 'true' });
const plural = (count, word) => count + ' ' + word + (count === 1 ? '' : 's');
const rowOf = (id) => stories.querySelector(`tr[data-story="${CSS.escape(id)}"]`);
const textOf = (row, name) => find(`[data-${name}]`, row).textContent.trim();

/* ---------- The issue ---------- */

// The register holds the words of a story, the plan holds its place.
let items = issue.map((item) => {
  const row = item.kind === 'story' && rowOf(item.id);
  if (!row) return item;
  return {
    ...item,
    title: textOf(row, 'title'),
    summary: textOf(row, 'summary'),
    section: textOf(row, 'section'),
    editor: find('[data-editor] .row-editor > :last-child', row).textContent.trim(),
    status: row.dataset.status,
    updated: find('time', row).dateTime,
  };
});
/** The plan as it is published. Reset goes back to it, and only what differs from it is kept. */
const original = items;
/** The original plan with someone's own drafts in it, on the pages a new draft would take. */
const withDrafts = (drafts) => drafts.reduce(add, original);
const draftsIn = (list) => list.filter((item) => item.images);
const itemOf = (id) => items.find((item) => item.id === id);
const entryOf = (id) => paginate(items).find(({ item }) => item.id === id);
let selection = { id: 'vineyard', page: entryOf('vineyard').start };

const plan = createFlatplan(find('[data-plan]'), {
  onSelect: select,
  onOpen(id, page) {
    select(id, page);
    if (narrow.matches) openProof();
    else find('[data-proof-title]').focus({ preventScroll: true });
  },
  onMove: movePages,
  onSettle(id) {
    selection = { id, page: plan.entries.find(({ item }) => item.id === id).start };
    plan.select(selection.id, selection.page);
  },
  announce(message) {
    planStatus.textContent = message;
  },
});

/** Show the issue everywhere it is described: plan, proof, register and the line on top. */
function show(options) {
  plan.render(items, options);
  const entries = plan.entries;
  for (const row of [...stories.rows]) if (!itemOf(row.dataset.story)) row.remove();
  for (const { item, start, end, over } of entries) {
    if (item.kind !== 'story') continue;
    const row = rowOf(item.id) ?? addDraftRow(item);
    // The register reads in page order, like the magazine.
    stories.append(row);
    const cell = find('[data-pages]', row);
    cell.textContent = range(start, end);
    cell.toggleAttribute('data-over', over > 0);
    find('.row-pages', row).textContent = pagesLabel(start, end).toLowerCase();
    if (row.dataset.status !== item.status) {
      row.dataset.status = item.status;
      // The drawing in the first cell has a state as well.
      find('td[data-state]', row).replaceChildren(statusBadge(item.status));
    }
    if (row.dataset.updated !== item.updated) {
      row.dataset.updated = item.updated;
      find('[data-updated]', row).replaceChildren(dateLabel(item.updated));
    }
    drawThumb(row, item);
    fillRowMenu(row, item);
  }
  const over = pagesOver(items);
  const total = sections.length * sectionSize;
  const left = items.reduce(
    (sum, { status, pages: count }) => sum + (status === 'sent' ? 0 : count),
    0,
  );
  const line = find('[data-to-send]');
  line.textContent = left
    ? left + ' of its ' + (total + over) + ' pages'
    : 'None of its ' + total + ' pages';
  if (!entryOf(selection.id)) selection = { id: 'vineyard', page: entryOf('vineyard').start };
  showSteps();
  showProof();
  plan.select(selection.id, selection.page);
  showMatches();
}

function drawThumb(row, item) {
  const thumb = find('.thumb', row);
  const face = item.status + item.title;
  const drawn = thumb.dataset.face ?? (thumb.firstElementChild && face);
  thumb.dataset.face = face;
  if (drawn === face) return;
  thumb.replaceChildren(drawPage(item, 0, { side: 'right' }));
}
function dateLabel(iso) {
  if (!iso) return make('span', {}, 'Earlier');
  // A bare date is a day, not midnight in Greenwich.
  const date = new Date(iso.length > 10 ? iso : iso + 'T12:00');
  const today = date.toDateString() === new Date().toDateString();
  const label = today
    ? 'Today'
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return make('time', { datetime: iso }, label);
}
function statusBadge(status) {
  const { label, variant } = statuses[status];
  return make('span', { 'data-ui': 'badge', 'data-dot': '', 'data-variant': variant }, label);
}

/* ---------- Changes and undo ---------- */

/*
  Every change replaces the list of items, so undoing one means showing the list from before.
  There is one message at a time, about the latest step, and its button takes back exactly what
  it says. Earlier steps are behind the Undo button below the plan and Ctrl or Command and Z.
*/
const messageTime = 8000;
const undoButton = find('[data-undo]');
const resetButton = find('[data-reset]');
const steps = [];
let undone = [];
let message = null;
let warned = false;

/** `merge` counts repeated presses as one step for as long as their message is up. */
function commit(key, next, { merge, before = items, log, travel, from, ...step }) {
  const last = steps.at(-1);
  const repeated =
    merge && last?.key === key && !undone.length && Date.now() - last.at < messageTime;
  if (repeated) {
    steps.pop();
    last.entry?.remove();
    before = last.before;
  }
  items = next;
  undone = [];
  steps.push({ key, before, after: next, at: Date.now(), id: selection.id, ...step });
  const kept = save();
  show({ travel, from });
  const made = steps.at(-1);
  made.entry = log && logActivity(log.title, log.done);
  if (!kept && !warned) {
    warned = true;
    made.description = [
      made.description,
      'Browser storage is unavailable, so changes stay only for this visit.',
    ]
      .filter(Boolean)
      .join(' ');
  }
  tell(made, repeated);
  keepInSight();
}
function tell(step, repeated) {
  const { message: words, description, tone } = step;
  const onClick = () => steps.at(-1) === step && undo({ travel: true, refocus: true });
  const options = { description: description || undefined, tone };
  say(words, { ...options, action: { label: 'Undo', onClick } }, repeated);
}
/** A new message takes the place of the one before, whose button would no longer be right. */
function say(words, options, repeated) {
  const all = { duration: messageTime, ...options };
  if (repeated) return message.update(words, all);
  message?.();
  message = notify(notice, words, all);
}
function undo(how) {
  const step = steps.pop();
  if (!step) return;
  undone.push(step);
  step.entry?.remove();
  go(step.before, step, how);
  const onClick = () => undone.at(-1) === step && redo({ travel: true, refocus: true });
  say(step.back(), { action: { label: 'Redo', onClick } });
}
function redo(how) {
  const step = undone.pop();
  if (!step) return;
  steps.push(step);
  if (step.entry) find('[data-activity]').prepend(step.entry);
  go(step.after, step, how);
  tell(step);
}
/** Show the plan before or after a step, with the story that the step was about. */
function go(next, { id }, { travel, refocus } = {}) {
  items = next;
  save();
  if (itemOf(id)) selection = { id, page: entryOf(id).start };
  show({ travel });
  keepInSight();
  // Safari leaves focus on the page around a clicked button instead of on the button.
  const lost = document.activeElement.matches('body, #main, [hidden], [hidden] *');
  if (!refocus && !lost) return;
  if (sheet.open) find('[data-proof-title]', proof).focus({ preventScroll: true });
  else (plan.leafOf(selection.id) ?? find('#main')).focus({ preventScroll: true });
}

function showSteps() {
  const last = steps.at(-1);
  undoButton.hidden = !last;
  find('span', undoButton).textContent = last ? ': ' + last.message : '';
  resetButton.hidden = samePlan(items, withDrafts(draftsIn(items)));
}
undoButton.addEventListener('click', () => undo({ travel: true }));
resetButton.addEventListener('click', () => {
  const drafts = draftsIn(items);
  commit('reset', withDrafts(drafts), {
    travel: true,
    message: 'The plan is back to the original.',
    description:
      drafts.length > 0 &&
      (drafts.length === 1 ? 'Your draft is still in it.' : 'Your drafts are still in it.'),
    back: () => 'Your changes to the plan are back.',
    log: { title: 'Winter issue', done: 'reset to the original plan' },
  });
  if (resetButton.hidden) undoButton.focus();
});
document.addEventListener('keydown', (event) => {
  if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== 'z') return;
  // Fields have their own undo, and a story in the air or a question on screen comes first.
  if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (find('.leaf[data-lifted], dialog[open]:not(#proof-sheet)')) return;
  event.preventDefault();
  if (event.shiftKey) redo();
  else undo();
});

function movePages(id, next, { before, from, travel = Boolean(from) } = {}) {
  const item = next.find((other) => other.id === id);
  const { start, end, over } = paginate(next).find((entry) => entry.item.id === id);
  const home = paginate(before ?? items).find((entry) => entry.item.id === id);
  selection = { id, page: start };
  commit('move:' + id, next, {
    before,
    from,
    travel,
    message: item.title + ' is now on ' + pagesLabel(start, end, true).toLowerCase() + '.',
    description: closing(end, over),
    back: () =>
      item.title + ' is back on ' + pagesLabel(home.start, home.end, true).toLowerCase() + '.',
    log: item.kind === 'story' && {
      title: item.title,
      done: 'moved to ' + pagesLabel(start, end, true).toLowerCase(),
    },
  });
}
const closing = (page, over) => {
  if (over) return 'That is past the last open page.';
  const { short } = sections[Math.floor((page - 1) / sectionSize)];
  return 'That section ' + short.replace(/^on press/, 'is on press') + '.';
};

const stateWords = (status) =>
  status === 'draft' ? 'a draft' : statuses[status].label.toLowerCase();
function setStatus(id, status) {
  const item = itemOf(id);
  const { done } = statuses[status];
  commit(
    'status:' + id,
    items.map((other) =>
      other === item ? { ...item, status, updated: new Date().toISOString() } : other,
    ),
    {
      message:
        item.title + (item.kind === 'story' && done === 'laid out' ? ' is ' : ' was ') + done + '.',
      tone: status === 'sent' ? 'success' : undefined,
      id,
      back: () => item.title + ' is ' + stateWords(item.status) + ' again.',
      log: { title: item.title, done },
    },
  );
}

function setLength(id, count) {
  const item = itemOf(id);
  if (item.pages === count) return;
  const next = resize(items, id, count);
  const over = pagesOver(next);
  const open = next.filter(({ kind }) => kind === 'open').length;
  commit('length:' + id, next, {
    id,
    merge: true,
    travel: true,
    back: () => item.title + ' has ' + plural(itemOf(id).pages, 'page') + ' again.',
    message: item.title + ' now has ' + plural(count, 'page') + '.',
    description: over
      ? 'The issue is ' + plural(over, 'page') + ' over.'
      : open
        ? plural(open, 'page') + (open === 1 ? ' is' : ' are') + ' open.'
        : 'No open pages are left.',
    tone: over ? 'warning' : undefined,
    log: { title: item.title, done: 'set to ' + plural(count, 'page') },
  });
}

function logActivity(title, done) {
  const list = find('[data-activity]');
  const entry = make(
    'li',
    {},
    make('strong', {}, title),
    make(
      'p',
      {},
      done[0].toUpperCase() + done.slice(1) + ' by you, ',
      make('time', { datetime: new Date().toISOString() }, 'just now'),
    ),
  );
  list.prepend(entry);
  return entry;
}

/* ---------- The proof ---------- */

const narrow = matchMedia('(max-width: 74.99rem)');
const sheet = find('#proof-sheet');
const slot = find('.proof-slot');
const firstPage = find('#first-page');
const lengthInput = find('#story-length');

function select(id, page, { pointer } = {}) {
  selection = { id, page };
  plan.select(id, page);
  showProof();
  if (pointer) openProof();
}
function openProof() {
  if (!narrow.matches || sheet.open) return;
  sheet.showModal();
  find('[data-proof-title]', proof).focus();
  keepInSight();
}
/** The sheet covers the lower part of the plan, so the spread it is about moves above it. */
function keepInSight() {
  if (!sheet.open) return;
  const spread = find('.leaf[data-current]').getBoundingClientRect();
  const hidden = spread.bottom + 12 - (innerHeight - sheet.offsetHeight);
  const top = spread.top - find('.desk-header').offsetHeight - 12;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (hidden > 0) scrollBy({ top: Math.min(hidden, top), behavior: still ? 'instant' : 'smooth' });
}
/** One proof, beside the plan or in a sheet over it. */
function houseProof() {
  if (narrow.matches) sheet.append(proof);
  else {
    if (sheet.open) sheet.close();
    slot.append(proof);
  }
}
sheet.append(
  make(
    'button',
    {
      type: 'button',
      'data-ui': 'button',
      'data-variant': 'ghost',
      'data-part': 'dismiss',
      'data-dialog-close': '',
      'aria-label': 'Close',
    },
    icon('x'),
  ),
);
narrow.addEventListener('change', houseProof);
sheet.addEventListener('close', () => plan.leafOf(selection.id)?.focus({ preventScroll: true }));

function showProof() {
  const entries = plan.entries;
  const entry = entries.find(({ item }) => item.id === selection.id);
  const { item, start, end, over } = entry;
  const page = Math.min(Math.max(selection.page, start), end);
  selection.page = page;
  // A spread is an even page and the odd one beside it. The covers stand alone.
  const left = page - (page % 2);
  const spread = find('[data-proof-spread]', proof);
  const shown = [left, left + 1].map((number) => {
    const other = entries.find(
      (candidate) =>
        number >= candidate.start && number <= candidate.end && (!over || candidate.over),
    );
    if (!other) return make('span', { class: 'page', 'data-kind': 'none' });
    return drawPage(other.item, number - other.start, {
      side: number % 2 ? 'right' : 'left',
      number,
      issue: entries,
    });
  });
  spread.replaceChildren(...shown);
  spread.setAttribute(
    'aria-label',
    'Drawing of ' +
      pagesLabel(Math.max(1, left), Math.min(left + 1, 64 + over), true).toLowerCase(),
  );
  const own = pagesLabel(start, end);
  find('[data-proof-pages]', proof).textContent = own + (over ? ', over' : '');
  const [before, after] = proof.querySelectorAll('[data-turn]');
  before.disabled = left <= start;
  after.disabled = left + 1 >= end;
  before.parentElement.hidden = item.pages < 2 || (before.disabled && after.disabled);

  find('[data-proof-title]', proof).textContent = item.title;
  find('[data-proof-summary]', proof).textContent = item.summary || item.note || 'No synopsis yet.';
  const facts = item.status === 'open' ? [] : [statusBadge(item.status)];
  if (item.kind === 'story')
    facts.push(
      make('span', { class: 'key', 'data-section': item.section }, item.section),
      make('span', {}, item.editor),
    );
  find('[data-proof-facts]', proof).replaceChildren(...facts);

  const movable = canMove(item);
  const form = find('[data-proof-place]', proof);
  form.hidden = !movable || item.kind !== 'story';
  if (!form.hidden) fillPlaces(entry);
  const note = find('[data-proof-note]', proof);
  const words = noteFor(entry);
  note.hidden = !words;
  note.textContent = words;
  fillActions(item);
}
function noteFor({ item, start }) {
  if (item.printed) return 'On press since Friday. These pages keep their place.';
  if (item.keep && item.kind !== 'cover')
    return 'This page keeps its place at the front of the issue.';
  if (item.kind === 'story' && item.pages > 1 && item.pages % 2 === 0 && start % 2)
    return 'It starts on a right-hand page, so its spreads are split. Move it by one page to join them.';
  return '';
}
function fillPlaces({ item }) {
  const { first, last } = bounds(items);
  const from = items.indexOf(item);
  const options = [];
  for (let index = first; index <= last; index++) {
    if (index === from + 1) continue;
    const next = drop(items, item, index);
    const { start } = paginate(next).find((entry) => entry.item === item);
    const before = next[next.indexOf(item) - 1];
    const where = fits(items, item, index)
      ? ', open'
      : before.kind === 'ad'
        ? ', after an ad'
        : before.kind === 'open'
          ? ', after the open pages'
          : ', after ' + before.slug;
    options.push(make('option', { value: index }, start + where));
  }
  firstPage.replaceChildren(...options);
  firstPage.value = from;
  lengthInput.value = item.pages;
  lengthInput.dispatchEvent(new Event('input', { bubbles: true }));
}
function fillActions(item) {
  const actions = find('[data-proof-actions]', proof);
  if (item.kind === 'open') {
    actions.replaceChildren(
      make(
        'button',
        { type: 'button', 'data-ui': 'button', 'data-size': 'sm', 'data-dialog-open': 'new-story' },
        icon('plus'),
        'New draft',
      ),
    );
    return;
  }
  if (item.kind === 'ad' || item.printed) return actions.replaceChildren();
  const focused = actions.contains(document.activeElement);
  const steps = moves[item.status].map(([status, label, glyph], index) =>
    make(
      'button',
      {
        type: 'button',
        'data-ui': 'button',
        'data-size': 'sm',
        'data-variant': index || item.status === 'sent' ? 'secondary' : null,
        'data-status': status,
      },
      index ? '' : icon(glyph),
      label,
    ),
  );
  actions.replaceChildren(...steps);
  if (focused) steps[0].focus();
}
find('[data-proof-actions]', proof).addEventListener('click', ({ target }) => {
  const status = target.closest('[data-status]')?.dataset.status;
  if (status) setStatus(selection.id, status);
});
firstPage.addEventListener('change', () => {
  const item = itemOf(selection.id);
  const before = items;
  movePages(item.id, drop(items, item, Number(firstPage.value)), { before, travel: true });
});
lengthInput.addEventListener('change', () => {
  if (lengthInput.validity.valid) setLength(selection.id, Number(lengthInput.value));
});
find('[data-proof-place]', proof).addEventListener('submit', (event) => event.preventDefault());
proof.addEventListener('click', ({ target }) => {
  const turn = target.closest('[data-turn]');
  if (!turn) return;
  const { start, end } = entryOf(selection.id);
  const left = selection.page - (selection.page % 2) + 2 * Number(turn.dataset.turn);
  select(selection.id, Math.min(Math.max(left, start), end));
  if (turn.disabled) proof.querySelector('[data-turn]:enabled')?.focus();
});

/* ---------- Drafts ---------- */

/** Drafts are items too. Their photos tell them from the stories in the register. */
const draftItem = (draft) => ({ ...draft, kind: 'story', slug: draft.title });

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    // Browsers can disable storage or remove a previous example's data.
    return null;
  }
}
function readDrafts() {
  const saved = read(draftKey);
  if (!Array.isArray(saved)) return [];
  const taken = new Set(original.map(({ id }) => id));
  return saved
    .filter(
      (draft) =>
        draft &&
        typeof draft.title === 'string' &&
        typeof draft.section === 'string' &&
        typeof draft.summary === 'string' &&
        Array.isArray(draft.images) &&
        draft.images.every((name) => typeof name === 'string'),
    )
    .map(({ id, title, section, summary, images, ...draft }, index) => {
      if (typeof id !== 'string' || taken.has(id)) id = 'draft-' + index;
      taken.add(id);
      return draftItem({
        id,
        title,
        section,
        summary,
        images,
        // Drafts saved by an earlier version of this example have none of these.
        editor: typeof draft.editor === 'string' ? draft.editor : 'Leonor Melo',
        status: statusFrom(draft.status) || 'draft',
        pages:
          Number.isInteger(draft.pages) && draft.pages > 0 && draft.pages <= longestStory
            ? draft.pages
            : 2,
        updated: Number.isFinite(Date.parse(draft.updated)) ? draft.updated : null,
      });
    });
}
/** Keep the drafts, and the plan while it differs from the original. */
function save() {
  const drafts = draftsIn(items);
  try {
    localStorage.setItem(
      draftKey,
      JSON.stringify(drafts.map(({ kind: _kind, slug: _slug, ...draft }) => draft)),
    );
    if (samePlan(items, withDrafts(drafts))) localStorage.removeItem(planKey);
    else localStorage.setItem(planKey, JSON.stringify(pack(items, original)));
    return true;
  } catch {
    return false;
  }
}

function addDraftRow(draft) {
  const initials = draft.editor
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2);
  const details = make(
    'details',
    { id: 'story-' + draft.id },
    make(
      'summary',
      {},
      make('span', { class: 'thumb', 'aria-hidden': 'true' }),
      make(
        'span',
        { 'data-story-title': '' },
        make('span', { 'data-title': '' }, draft.title),
        make('small', {}, 'Your draft', make('span', { class: 'row-pages' })),
      ),
    ),
    make('p', { 'data-summary': '' }, draft.summary || 'No synopsis yet.'),
  );
  if (draft.images.length) details.append(make('p', {}, 'Photos: ' + draft.images.join(', ')));
  const row = make(
    'tr',
    { 'data-story': draft.id, 'data-status': draft.status },
    make('th', { scope: 'row' }, details),
    make('td', { 'data-pages': '' }),
    make('td', { 'data-section': '' }, draft.section),
    make(
      'td',
      { 'data-editor': '' },
      make(
        'span',
        { class: 'row-editor' },
        make(
          'span',
          {
            'data-ui': 'avatar',
            'data-size': 'sm',
            'data-tone': tones[draft.editor],
            'aria-hidden': 'true',
          },
          initials,
        ),
        make('span', {}, draft.editor),
      ),
    ),
    make('td', { 'data-state': '' }, statusBadge(draft.status)),
    make('td', { 'data-numeric': '', 'data-updated': '' }, dateLabel(draft.updated)),
    make('td', { 'data-row-actions': '' }),
  );
  addRowMenu(row);
  stories.append(row);
  return row;
}

/* ---------- Row menus ---------- */

let menus = 0;
function addRowMenu(row) {
  const id = 'story-menu-' + ++menus;
  const story = row.dataset.story;
  const trigger = make(
    'button',
    {
      type: 'button',
      'data-ui': 'button',
      'data-variant': 'ghost',
      'data-size': 'sm',
      'data-icon-only': '',
      'data-indicator': 'none',
      popovertarget: id,
      'aria-label': 'Actions for ' + textOf(row, 'title'),
    },
    icon('ellipsis'),
  );
  const panel = make('div', { id, popover: 'auto', 'data-part': 'panel' });
  panel.addEventListener('click', (event) => {
    const action = event.target.closest('button')?.dataset.action;
    if (!action) return;
    // Close and restore focus first: the action may move, hide or remove this row.
    panel.hidePopover?.();
    trigger.focus();
    if (action === 'plan') showInPlan(story);
    else if (action === 'open') openStory(row);
    else if (action === 'delete') confirmDelete(story);
    else {
      setStatus(story, action);
      keepFocusNear(row);
    }
  });
  find('[data-row-actions]', row).replaceChildren(
    make('div', { 'data-ui': 'dropdown' }, trigger, panel),
  );
}
function fillRowMenu(row, item) {
  const panel = find('[data-part="panel"]', row);
  if (!panel || panel.dataset.for === item.status) return;
  panel.dataset.for = item.status;
  const button = (action, label, glyph, extra) =>
    make('button', { type: 'button', 'data-action': action, ...extra }, icon(glyph), label);
  panel.replaceChildren(
    button('plan', 'Show in the plan', 'grid'),
    button('open', 'Read synopsis', 'file-text'),
    ...(item.printed
      ? []
      : moves[item.status].map(([status, label, glyph]) => button(status, label, glyph))),
    ...(item.images
      ? [button('delete', 'Delete draft…', 'trash-2', { 'data-tone': 'danger' })]
      : []),
  );
}
function showInPlan(id) {
  select(id, entryOf(id).start);
  const target = plan.leafOf(id);
  target.scrollIntoView({ block: 'center', behavior: 'instant' });
  target.focus({ preventScroll: true });
}

/* ---------- Filters ---------- */

const searchInput = filters.elements.namedItem('q');
const sectionInput = filters.elements.namedItem('section');
const statusInput = filters.elements.namedItem('status');
const statusLinks = [...document.querySelectorAll('[data-status-filter]')];
const navLinks = [...document.querySelectorAll('[data-nav-status]')];

function currentFilters() {
  const params = new URLSearchParams(location.search);
  const section = params.get('section') ?? '';
  return {
    query: params.get('q') ?? '',
    status: statusFrom(params.get('status')),
    section: [...sectionInput.options].some((option) => option.value === section) ? section : '',
    page: Math.max(1, Math.trunc(Number(params.get('page'))) || 1),
  };
}

function filterUrl({ query = '', status = '', section = '', page = 1 } = {}) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  if (query) url.searchParams.set('q', query);
  if (status) url.searchParams.set('status', status);
  if (section) url.searchParams.set('section', section);
  if (page > 1) url.searchParams.set('page', page);
  return url;
}

function showPages(active, page, total) {
  const held = pages.contains(document.activeElement) && document.activeElement.dataset.key;
  const link = (to, label, content, attributes = {}) => {
    const enabled = to >= 1 && to <= total;
    return make(
      'li',
      {},
      make(
        'a',
        {
          'aria-label': label,
          href: enabled ? filterUrl({ ...active, page: to }).href : null,
          'aria-disabled': enabled ? null : 'true',
          // A link without a destination is not a link to assistive technology.
          role: enabled ? null : 'link',
          ...attributes,
        },
        content,
      ),
    );
  };
  pages.replaceChildren(
    link(page - 1, 'Previous page', icon('chevron-left'), { rel: 'prev', 'data-key': 'prev' }),
    ...Array.from({ length: total }, (_, index) =>
      link(index + 1, 'Page ' + (index + 1), String(index + 1), {
        'aria-current': index + 1 === page ? 'page' : null,
        'data-key': index + 1,
      }),
    ),
    link(page + 1, 'Next page', icon('chevron-right'), { rel: 'next', 'data-key': 'next' }),
  );
  if (held) {
    const same = pages.querySelector('a[href][data-key="' + held + '"]');
    (same ?? pages.querySelector('[aria-current]')).focus();
  }
}

function showMatches() {
  const active = currentFilters();
  const { query, status, section } = active;
  const needle = query.trim().toLocaleLowerCase();
  const counts = Object.fromEntries(Object.keys(statuses).map((name) => [name, 0]));
  const passes = (item, ...words) =>
    (!status || item.status === status) &&
    (!section || item.section === section) &&
    words.join(' ').toLocaleLowerCase().includes(needle);
  const matches = [];
  for (const row of stories.rows) {
    const item = itemOf(row.dataset.story);
    counts[item.status]++;
    row.hidden = true;
    if (passes(item, find('[data-story-title]', row).textContent, item.section, item.editor))
      matches.push(row);
  }
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const page = Math.min(active.page, pageCount);
  const start = (page - 1) * pageSize;
  const shown = matches.slice(start, start + pageSize);
  shown.forEach((row, index) => {
    row.hidden = false;
    row.toggleAttribute('data-last', index === shown.length - 1);
  });

  const filtered = Boolean(query || status || section);
  const found = new Set(matches.map((row) => row.dataset.story));
  // The letter, the ads and the credits are not in the register, but they have a state as well.
  plan.filter((item) =>
    item.kind === 'story' ? !filtered || found.has(item.id) : passes(item, item.title, item.slug),
  );
  if (searchInput.value !== query) searchInput.value = query;
  sectionInput.value = section;
  statusInput.value = status;
  const total = stories.rows.length;
  for (const link of statusLinks) {
    const value = link.dataset.statusFilter;
    const legend = link.closest('.plan-states');
    // In the plan a second press on a state shows the whole issue again.
    link.href = filterUrl({ query, section, status: legend && value === status ? '' : value }).href;
    if (value === status) {
      link.setAttribute('aria-current', legend ? 'true' : 'page');
      // On a narrow screen the filters scroll sideways; keep the active one in view.
      if (!legend) link.parentElement.scrollLeft = link.offsetLeft - 16;
    } else link.removeAttribute('aria-current');
    if (!legend) find('span', link).textContent = value ? counts[value] : total;
  }
  for (const link of navLinks) {
    if (link.dataset.navStatus === status) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  find('[data-record-count]').textContent =
    (filtered ? matches.length + ' of ' : '') + total + ' stories';
  find('[data-page-range]').replaceChildren(
    make('span', { class: 'range-word' }, 'Showing '),
    start + 1 + ' to ' + (start + shown.length) + ' of ' + matches.length,
  );
  showPages(active, page, pageCount);
  register.toggleAttribute('data-paged', pageCount > 1);
  register.toggleAttribute('data-nothing', !matches.length);
  const empty = find('[data-empty]');
  empty.hidden = matches.length > 0;
  find('[data-part="title"]', empty).textContent = query.trim()
    ? 'No story matches “' + query.trim() + '”'
    : 'No story matches these filters';
}

function visit(filter, replace = false) {
  history[replace ? 'replaceState' : 'pushState'](null, '', filterUrl(filter));
  showMatches();
}

function openStory(row) {
  if (row.hidden) visit({ page: Math.floor(row.sectionRowIndex / pageSize) + 1 });
  const story = find('details', row);
  story.open = true;
  find('summary', story).focus({ preventScroll: true });
  story.scrollIntoView({ block: 'nearest', behavior: 'instant' });
}

// A story can leave the current view, so focus continues at the first one that remains.
function keepFocusNear(row) {
  if (row.isConnected && !row.hidden) return find('[popovertarget]', row).focus();
  const next = find('tr:not([hidden]) [popovertarget]', stories) ?? find('[data-clear]');
  next.focus();
}

const deleteDialog = find('#delete-draft');
let deleting = null;
function confirmDelete(id) {
  deleting = id;
  find('[data-delete-title]', deleteDialog).textContent = '“' + itemOf(id).title + '”';
  deleteDialog.returnValue = '';
  deleteDialog.showModal();
}
deleteDialog.addEventListener('close', () => {
  const id = deleting;
  deleting = null;
  if (!id || deleteDialog.returnValue !== 'delete') return;
  const row = rowOf(id);
  const { title } = itemOf(id);
  selection = { id, page: entryOf(id).start };
  commit('delete:' + id, remove(items, id), {
    travel: true,
    message: 'Draft deleted.',
    back: () => 'The draft “' + title + '” is back.',
  });
  keepFocusNear(row);
});

/* ---------- Start ---------- */

for (const row of stories.rows) addRowMenu(row);
const drafts = readDrafts();
const kept = read(planKey);
const arranged = kept && unpack(kept, original, drafts);
items = arranged || withDrafts(drafts);
houseProof();
show();
document.documentElement.dataset.ready = '';
if (kept && !arranged) {
  // Made from an earlier version of the issue, so its pages no longer add up.
  save();
  say('Your plan from the last visit does not fit this issue.', {
    description:
      'This is the original plan.' + (drafts.length ? ' Your drafts are still in it.' : ''),
  });
}

filters.addEventListener('submit', (event) => event.preventDefault());
for (const control of [searchInput, sectionInput]) {
  control.addEventListener('input', () => {
    visit(
      { query: searchInput.value, section: sectionInput.value, status: statusInput.value },
      true,
    );
  });
}
// Filters, page numbers and navigation are real links, so new tabs and Back keep working.
document.addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
  const link = event.target.closest?.(
    '[data-status-filter], [data-nav-status], [data-clear], #account-menu a[href^="?"], [data-ui="pagination"] a[href]',
  );
  if (!link) return;
  event.preventDefault();
  const url = link.matches('[data-clear]') ? filterUrl() : link.href;
  history.pushState(null, '', url);
  showMatches();
  if (link.matches('[data-clear]')) searchInput.focus();
});
window.addEventListener('popstate', showMatches);
// Links from the catalog can point at one story or at the photo credits.
const linked = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
if (linked && linked.matches('details')) {
  const row = linked.closest('#stories tr');
  if (row) {
    select(row.dataset.story, entryOf(row.dataset.story).start);
    openStory(row);
  } else {
    linked.open = true;
  }
  // This can run before the styles are in, when nothing is in its place yet.
  addEventListener('load', () => linked.scrollIntoView({ block: 'center', behavior: 'instant' }));
}

// On paper the desk is light, and the photographs keep their credits.
let onScreen;
addEventListener('beforeprint', () => {
  const { dataset } = document.documentElement;
  const credits = find('#photo-credits');
  onScreen = { theme: dataset.theme, open: credits.open };
  dataset.theme = 'light';
  credits.open = true;
});
addEventListener('afterprint', () => {
  if (onScreen.theme) document.documentElement.dataset.theme = onScreen.theme;
  else delete document.documentElement.dataset.theme;
  find('#photo-credits').open = onScreen.open;
});
find('[data-print]').addEventListener('click', () => print());

const themeToggle = find('[data-theme-toggle]');
const themeColor = find('meta[name="theme-color"]');
const systemDark = matchMedia('(prefers-color-scheme: dark)');
function showsDark() {
  const { theme } = document.documentElement.dataset;
  return theme === 'dark' || (theme === 'system' && systemDark.matches);
}
function describeMode() {
  const dark = showsDark();
  themeToggle.dataset.showing = dark ? 'dark' : 'light';
  themeToggle.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
  themeColor.content = getComputedStyle(document.documentElement).getPropertyValue('--ui-bg');
}
themeToggle.addEventListener('click', () => {
  saveAppearance(showsDark() ? 'light' : 'dark');
});
systemDark.addEventListener('change', describeMode);
new MutationObserver(describeMode).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['data-theme'],
});
describeMode();

// The library checks the fields and says what is wrong below them.
editor.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(editor);
  const title = data.get('headline').trim();
  const draft = draftItem({
    id: 'draft-' + Date.now().toString(36),
    title,
    section: data.get('section'),
    editor: data.get('editor'),
    summary: data.get('summary').trim(),
    images: [...editor.elements.namedItem('images').files].map((file) => file.name),
    status: 'draft',
    pages: Number(data.get('pages')),
    updated: new Date().toISOString(),
  });
  const next = add(items, draft);
  const { start, end } = paginate(next).find(({ item }) => item === draft);
  const over = pagesOver(next);
  selection = { id: draft.id, page: start };
  editor.reset();
  editor.closest('dialog').close();
  commit('draft:' + draft.id, next, {
    travel: true,
    message: 'Draft saved on ' + pagesLabel(start, end, true).toLowerCase() + '.',
    description: over > 0 && 'The issue is now ' + plural(over, 'page') + ' over.',
    tone: over ? 'warning' : undefined,
    back: () => 'The draft “' + title + '” is off the plan.',
    log: { title, done: 'drafted' },
  });
});
// A canceled draft keeps its words, but not a complaint about them.
editor.closest('dialog').addEventListener('close', () => {
  for (const control of editor.elements) clearProblem(control);
});
