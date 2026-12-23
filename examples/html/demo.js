import { enhance, notify } from '../../packages/core/src/index.js';

import { saveAppearance, syncTheme } from '../../packages/core/src/theme.js';
// The inline script in the head set the mode early. syncTheme owns it from now on.
delete document.documentElement.dataset.theme;
syncTheme();
enhance();

const pageSize = 8;
const draftKey = 'forma-ui:editorial-example:drafts:v1';
const publishedInOctober = 6;

const statuses = {
  draft: { label: 'Draft', done: 'returned to drafts' },
  review: { label: 'In review', variant: 'warning', done: 'sent to review' },
  scheduled: { label: 'Scheduled', variant: 'info', done: 'scheduled' },
  published: { label: 'Published', variant: 'success', done: 'published' },
};
// Each status lists the moves an editor can make from it.
const moves = {
  draft: [
    ['review', 'Send to review', 'send'],
    ['published', 'Publish now', 'circle-check'],
  ],
  review: [
    ['scheduled', 'Schedule', 'calendar'],
    ['published', 'Publish now', 'circle-check'],
    ['draft', 'Return to drafts', 'pencil'],
  ],
  scheduled: [
    ['published', 'Publish now', 'circle-check'],
    ['draft', 'Return to drafts', 'pencil'],
  ],
  published: [['draft', 'Unpublish', 'rotate-ccw']],
};
const tones = {
  'Ana Freitas': 'sage',
  'Marta Rocha': 'ochre',
  'João Costa': 'iris',
};

const find = (selector, root = document) => root.querySelector(selector);
const stories = find('#stories');
const filters = find('[data-ui="filter-bar"]');
const editor = find('#editor');
const notice = find('[data-ui="toast-region"]');
const register = find('.register');
const pages = find('[data-ui="pagination"] ol');
const drafts = new WeakMap();

/** A small element builder: strings become text, so user input is never parsed as HTML. */
function make(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes))
    if (value != null) element.setAttribute(name, value);
  element.append(...children);
  return element;
}
const icon = (name) =>
  make('span', { 'data-ui': 'icon', 'data-icon': name, 'aria-hidden': 'true' });

function readDrafts() {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey) ?? '[]');
    if (Array.isArray(saved)) {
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
        .map((draft, index) => ({
          ...draft,
          // Drafts saved by an earlier version of this example have none of these.
          id: draft.id ?? 'draft-' + index,
          editor: typeof draft.editor === 'string' ? draft.editor : 'Leonor Melo',
          status: Object.hasOwn(statuses, draft.status) ? draft.status : 'draft',
          updated: Number.isFinite(Date.parse(draft.updated)) ? draft.updated : null,
        }));
    }
  } catch {
    // Browsers can disable storage or remove a previous example's data.
  }
  return [];
}
function writeDrafts(list) {
  try {
    localStorage.setItem(draftKey, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

function dateLabel(iso) {
  if (!iso) return make('span', {}, 'Earlier');
  const date = new Date(iso);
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
const titleOf = (row) => find('[data-title]', row).textContent;

function addDraftRow(draft) {
  const initials = draft.editor
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2);
  const details = make(
    'details',
    {},
    make(
      'summary',
      {},
      make('span', { class: 'thumb', 'aria-hidden': 'true' }, icon('file-text')),
      make(
        'span',
        { 'data-story-title': '' },
        make('span', { 'data-title': '' }, draft.title),
        make('small', {}, 'Your draft', make('span', { class: 'row-section' }, draft.section)),
      ),
    ),
    make('p', {}, draft.summary || 'No synopsis yet.'),
  );
  if (draft.images.length) details.append(make('p', {}, 'Photos: ' + draft.images.join(', ')));
  const row = make(
    'tr',
    { 'data-status': draft.status },
    make('th', { scope: 'row' }, details),
    make('td', {}, draft.section),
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
    make('td', {}, statusBadge(draft.status)),
    make('td', { 'data-numeric': '' }, dateLabel(draft.updated)),
    make('td', { 'data-row-actions': '' }),
  );
  drafts.set(row, draft.id);
  addRowMenu(row);
  stories.prepend(row);
  return row;
}

let menus = 0;
function addRowMenu(row) {
  const id = 'story-menu-' + ++menus;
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
      'aria-label': 'Actions for ' + titleOf(row),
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
    if (action === 'open') openStory(row);
    else if (action === 'delete') confirmDelete(row);
    else moveStory(row, action);
  });
  find('[data-row-actions]', row).replaceChildren(
    make('div', { 'data-ui': 'dropdown' }, trigger, panel),
  );
  fillRowMenu(row);
}
function fillRowMenu(row) {
  const item = (action, label, glyph, extra) =>
    make('button', { type: 'button', 'data-action': action, ...extra }, icon(glyph), label);
  find('[data-part="panel"]', row).replaceChildren(
    item('open', 'Read synopsis', 'eye'),
    ...moves[row.dataset.status].map(([status, label, glyph]) => item(status, label, glyph)),
    ...(drafts.has(row)
      ? [item('delete', 'Delete draft…', 'trash-2', { 'data-tone': 'danger' })]
      : []),
  );
}

const searchInput = filters.elements.namedItem('q');
const sectionInput = filters.elements.namedItem('section');
const statusInput = filters.elements.namedItem('status');
const statusLinks = [...document.querySelectorAll('[data-status-filter]')];
const navLinks = [...document.querySelectorAll('[data-nav-status]')];

function currentFilters() {
  const params = new URLSearchParams(location.search);
  const status = params.get('status');
  const section = params.get('section') ?? '';
  return {
    query: params.get('q') ?? '',
    status: Object.hasOwn(statuses, status ?? '') ? status : '',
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
  const counts = { draft: 0, review: 0, scheduled: 0, published: 0 };
  const matches = [];
  for (const row of stories.rows) {
    const title = find('[data-story-title]', row).textContent;
    const rowSection = row.cells[1].textContent.trim();
    const text = title + ' ' + rowSection + ' ' + find('[data-editor]', row).textContent;
    counts[row.dataset.status]++;
    row.hidden = true;
    if (
      (!status || row.dataset.status === status) &&
      (!section || rowSection === section) &&
      text.toLocaleLowerCase().includes(needle)
    )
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

  if (searchInput.value !== query) searchInput.value = query;
  sectionInput.value = section;
  statusInput.value = status;
  const total = stories.rows.length;
  for (const link of statusLinks) {
    const value = link.dataset.statusFilter;
    link.href = filterUrl({ query, section, status: value }).href;
    if (value === status) {
      link.setAttribute('aria-current', 'page');
      // On a narrow screen the filters scroll sideways; keep the active one in view.
      link.parentElement.scrollLeft = link.offsetLeft - 16;
    } else link.removeAttribute('aria-current');
    find('span', link).textContent = value ? counts[value] : total;
  }
  for (const link of navLinks) {
    if (link.dataset.navStatus === status) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  find('[data-record-count]').textContent =
    (query || status || section ? matches.length + ' of ' : '') +
    total +
    (total === 1 ? ' story' : ' stories');
  find('[data-page-range]').replaceChildren(
    make('span', { class: 'range-word' }, 'Showing '),
    start + 1 + ' to ' + (start + shown.length) + ' of ' + matches.length,
  );
  showPages(active, page, pageCount);
  register.toggleAttribute('data-paged', pageCount > 1);
  register.toggleAttribute('data-nothing', !matches.length);
  find('[data-empty]').hidden = matches.length > 0;
  showSummary(counts, total);
}

function showSummary(counts, total) {
  const set = (name, value) => {
    find('[data-stat="' + name + '"]').textContent = value;
  };
  const ready = counts.published + counts.scheduled;
  const change = counts.published - publishedInOctober;
  set('published', counts.published);
  set(
    'change',
    change === 0
      ? 'Same as October'
      : Math.abs(change) + (change > 0 ? ' more' : ' fewer') + ' than October',
  );
  set('ready', ready);
  set('total', total);
  set('review', counts.review);
  set('draft', counts.draft);
  const progress = find('[data-ui="progress"]');
  progress.max = total;
  progress.value = ready;
  // The chart redraws itself when its data table changes. Anything new lands in the last week.
  const weeks = [...find('[data-weeks]').rows];
  const perWeek = weeks.map(() => 0);
  for (const row of stories.rows) {
    if (row.dataset.status !== 'published') continue;
    const day = Date.parse(find('time', row)?.dateTime ?? '');
    const week = Math.floor((day - Date.parse('2026-11-02')) / 6048e5);
    perWeek[Math.min(Math.max(week || 0, 0), weeks.length - 1)]++;
  }
  weeks.forEach((week, index) => {
    const cell = week.cells[1];
    if (cell.textContent !== String(perWeek[index])) cell.textContent = perWeek[index];
  });
}

function visit(filter, replace = false) {
  history[replace ? 'replaceState' : 'pushState'](null, '', filterUrl(filter));
  showMatches();
}

function openStory(row) {
  if (row.hidden) visit({ page: Math.floor(row.sectionRowIndex / pageSize) + 1 });
  const story = find('details', row);
  story.open = true;
  find('summary', story).focus();
  story.scrollIntoView({ block: 'nearest', behavior: 'instant' });
}

function logActivity(row, done) {
  const list = find('[data-activity]');
  const entry = make(
    'li',
    {},
    make('strong', {}, titleOf(row)),
    make(
      'p',
      {},
      done[0].toUpperCase() + done.slice(1) + ' by you, ',
      make('time', { datetime: new Date().toISOString() }, 'just now'),
    ),
  );
  list.prepend(entry);
  while (list.children.length > 4) list.lastElementChild.remove();
  return entry;
}

function setStatus(row, status, updated, date = [dateLabel(updated)]) {
  row.dataset.status = status;
  row.cells[3].replaceChildren(statusBadge(status));
  row.cells[4].replaceChildren(...date);
  fillRowMenu(row);
  if (drafts.has(row)) {
    const id = drafts.get(row);
    writeDrafts(
      readDrafts().map((draft) => (draft.id === id ? { ...draft, status, updated } : draft)),
    );
  }
}
// Only the latest change can be undone, so its message goes when something else happens.
let endUndo = () => {};
function moveStory(row, status) {
  endUndo();
  const previous = row.dataset.status;
  const date = Array.from(row.cells[4].childNodes);
  const saved = readDrafts().find((draft) => draft.id === drafts.get(row))?.updated;
  const updated = new Date().toISOString();
  setStatus(row, status, updated);
  const entry = logActivity(row, statuses[status].done);
  showMatches();
  keepFocusNear(row);
  endUndo = notify(notice, '“' + titleOf(row) + '” ' + statuses[status].done + '.', {
    tone: status === 'published' ? 'success' : undefined,
    action: {
      label: 'Undo',
      onClick() {
        setStatus(row, previous, saved, date);
        entry.remove();
        showMatches();
        if (row.hidden) keepFocusNear(row);
        else find('[popovertarget]', row).focus();
      },
    },
  });
}
// A story can leave the current view, so focus continues at the first one that remains.
function keepFocusNear(row) {
  if (row.isConnected && !row.hidden) return;
  const next = find('tr:not([hidden]) [popovertarget]', stories) ?? find('[data-clear]');
  next.focus();
}

const deleteDialog = find('#delete-draft');
let deleting = null;
function confirmDelete(row) {
  deleting = row;
  find('[data-delete-title]', deleteDialog).textContent = '“' + titleOf(row) + '”';
  deleteDialog.returnValue = '';
  deleteDialog.showModal();
}
deleteDialog.addEventListener('close', () => {
  const row = deleting;
  deleting = null;
  if (!row || deleteDialog.returnValue !== 'delete') return;
  endUndo();
  const id = drafts.get(row);
  writeDrafts(readDrafts().filter((draft) => draft.id !== id));
  row.remove();
  showMatches();
  keepFocusNear(row);
  notify(notice, 'Draft deleted.');
});

const saved = readDrafts();
if (saved.length) writeDrafts(saved);
for (const row of stories.rows) addRowMenu(row);
saved.forEach(addDraftRow);
document.querySelectorAll('[data-needs-js]').forEach((element) => {
  element.hidden = false;
});
showMatches();
document.documentElement.dataset.ready = '';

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
find('[data-open-story]').addEventListener('click', (event) => {
  event.preventDefault();
  openStory(find('#story-vineyard').closest('tr'));
});
// Links from the catalog can point at one story or at the photo credits.
const linked = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
if (linked && linked.closest('#stories')) openStory(linked.closest('tr'));
else if (linked && linked.matches('details')) {
  linked.open = true;
  linked.scrollIntoView({ block: 'nearest', behavior: 'instant' });
}

// The summary scrolls sideways on small screens. Only then does it need a tab stop.
const summary = find('[data-summary]');
new ResizeObserver(() => {
  if (summary.scrollWidth > summary.clientWidth) summary.tabIndex = 0;
  else summary.removeAttribute('tabindex');
}).observe(summary);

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

const headline = editor.elements.namedItem('headline');
const headlineError = find('#headline-error');
function showHeadlineError(shown) {
  headlineError.hidden = !shown;
  const state = { 'aria-invalid': 'true', 'aria-describedby': headlineError.id };
  for (const [name, value] of Object.entries(state))
    if (shown) headline.setAttribute(name, value);
    else headline.removeAttribute(name);
}
// The message below the field replaces the browser's own bubble.
editor.noValidate = true;
editor.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(editor);
  const title = data.get('headline').trim();
  if (!title) {
    showHeadlineError(true);
    headline.focus();
    return;
  }
  const draft = {
    id: Date.now().toString(36),
    title,
    section: data.get('section'),
    editor: data.get('editor'),
    summary: data.get('summary').trim(),
    images: [...editor.elements.namedItem('images').files].map((file) => file.name),
    status: 'draft',
    updated: new Date().toISOString(),
  };
  const stored = writeDrafts([...readDrafts(), draft]);
  const row = addDraftRow(draft);
  logActivity(row, 'drafted');
  showMatches();
  editor.reset();
  editor.closest('dialog').close();
  const message = stored
    ? 'Draft saved.'
    : 'Draft added for this visit. Browser storage is unavailable.';
  notify(notice, message + (row.hidden ? ' Clear the filters to see it.' : ''));
});

headline.addEventListener('input', () => showHeadlineError(false));
editor.closest('dialog').addEventListener('close', () => showHeadlineError(false));
