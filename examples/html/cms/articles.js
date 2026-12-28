import { createList } from '../../../packages/core/src/list.js';
import { createColumns } from '../../../packages/core/src/columns.js';
import { notifyUndo } from '../../../packages/core/src/undo.js';
import { articleViews, choice } from './views.js';
import { desk, authorOf, photoOf, issue, save } from './data.js';
import { start, find, copy, picture, edit, submit, say, count } from './folio.js';

const query = find('#query');
const statuses = document.getElementsByName('status');
const table = find('table');
const dialog = find('#story');
const form = find('form', dialog);
const list = createList({
  filters: ['q', 'status'],
  viewFilters: ['q', 'status'],
  sort: ['title', 'author', 'status', 'reads'],
  pageSizes: [8],
  storage: {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
  },
  key: 'folio-article-views',
});
list.connect();
const columns = createColumns(table, {
  storageKey: 'folio-articles',
  narrowHidden: ['reads'],
  narrowAt: 40,
  panel: find('#columns'),
});
articleViews(list);
let matches = [];
const bulk = find('#bulk');
const all = find('#all-matches');
const review = find('#review');
const rows = () => [...table.querySelectorAll('tbody input')];
function selection() {
  const size = list.selectedCount(matches.length);
  for (const box of rows()) box.checked = list.isSelected(box.value);
  table.dispatchEvent(new Event('fui:refresh'));
  bulk.hidden = !size;
  const message =
    size && size === matches.length
      ? 'All ' + count(size) + ' selected'
      : count(size) + (list.selection.all ? ' of ' + count(matches.length) : '') + ' selected';
  find('#selected-count').textContent = message;
  all.hidden = size === matches.length || matches.length <= list.pageSize;
  all.textContent = 'Select all ' + count(matches.length);
  review.disabled = !matches.some((a) => list.isSelected(a.id) && a.status !== 'Review');
  const total = find('#selection-total');
  if ((size || total.textContent) && total.textContent !== message) total.textContent = message;
}
const space = new ResizeObserver((entries) => {
  for (const { target } of entries)
    find('main').style.setProperty(
      target === bulk ? '--_bulk-height' : '--_message-height',
      target.offsetHeight + 'px',
    );
});
space.observe(bulk);
space.observe(find('#messages'));
function focusList() {
  (matches.length ? find('thead input', table) : find('#reset')).focus({ preventScroll: true });
}
table.addEventListener('fui:table-select', (event) => {
  event.preventDefault();
  list.selectPage(
    rows().map((box) => box.value),
    event.detail.values,
  );
});
all.onclick = () => {
  list.selectAll();
  find('#clear').focus({ preventScroll: true });
};
find('#clear').onclick = () => {
  list.clearSelection();
  focusList();
};

const sorts = [
  ['', 'Default'],
  ['title', 'Title A to Z'],
  ['-title', 'Title Z to A'],
  ['status', 'Status A to Z'],
  ['-status', 'Status Z to A'],
  ['author', 'Author A to Z'],
  ['-author', 'Author Z to A'],
  ['-reads', 'Most read'],
  ['reads', 'Least read'],
];
const sorting = find('#sorting');
sorting.append(...sorts.map(([key, label]) => choice(key, label)));
find('#sort-menu').addEventListener('fui:dropdown-select', ({ detail }) =>
  list.setSort(detail.value),
);
table.addEventListener('fui:table-sort', (event) => {
  event.preventDefault();
  const { key } = event.detail;
  const first = key === 'reads' ? '-' + key : key;
  const second = key === 'reads' ? key : '-' + key;
  list.setSort(list.sort === first ? second : list.sort === second ? '' : first);
});
const collator = new Intl.Collator('en-GB', { numeric: true });
function sortRows() {
  const direction = list.sort.startsWith('-') ? -1 : 1;
  const key = list.sort.replace(/^-/, '');
  if (key === 'reads') {
    const empty = (a) => Number(a.status !== 'Published' && !a.readers);
    matches.sort((a, b) => empty(a) - empty(b) || direction * (a.readers - b.readers));
  } else if (key) {
    const text = (a) => (key === 'author' ? authorOf(a).name : a[key]);
    matches.sort((a, b) => direction * collator.compare(text(a), text(b)));
  }
  for (const head of table.querySelectorAll('thead th')) {
    if (head.dataset.key === key)
      head.setAttribute('aria-sort', direction === 1 ? 'ascending' : 'descending');
    else head.removeAttribute('aria-sort');
  }
  for (const row of sorting.children)
    row.setAttribute('aria-checked', String(row.dataset.value === list.sort));
  find('#sort-menu button').setAttribute(
    'aria-label',
    list.sort ? 'Sort, ' + find('[aria-checked="true"]', sorting).textContent : 'Sort',
  );
  sortNote();
}
function sortNote() {
  const key = list.sort.replace(/^-/, '');
  find('#sort-note').textContent =
    key && key !== 'title' && !columns.visible.includes(key) ? ' · Sorted by ' + key : '';
}
columns.subscribe(sortNote);

let drawn;
function draw() {
  drawn = String(list.params);
  const filters = list.filters;
  const term = filters.get('q') ?? '';
  if (query.value !== term) {
    query.value = term;
    query.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const status =
    [...statuses].find((input) => input.value === filters.get('status')) ?? statuses[0];
  status.checked = true;
  const search = term.trim();
  const found = desk.articles.filter((article) =>
    (article.title + ' ' + authorOf(article).name).toLowerCase().includes(search.toLowerCase()),
  );
  const under = (value) => found.filter((a) => value === 'All' || a.status === value);
  // Each status says how many of the articles that were searched for it holds.
  for (const input of statuses)
    find('[data-part="count"]', input.parentElement).textContent = count(under(input.value).length);
  matches = under(status.value);
  sortRows();
  const size = list.pageSize;
  const pages = Math.max(1, Math.ceil(matches.length / size));
  if (list.page > pages) return list.clamp(matches.length);
  const page = list.page;
  const first = (page - 1) * size;
  const rows = matches.slice(first, first + size).map((article) => {
    const row = copy('#row').rows[0];
    const check = find('input', row);
    check.value = article.id;
    check.checked = list.isSelected(article.id);
    check.setAttribute('aria-label', 'Select ' + article.title);
    const title = find('button', row);
    title.textContent = article.title;
    title.dataset.id = article.id;
    // The other cells of the row are named by the title alone, without its opening line.
    title.parentElement.abbr = article.title;
    const opening = find('small', row);
    if (article.body.trim()) opening.textContent = article.body;
    else opening.remove();
    const photo = photoOf(article);
    if (photo) picture(find('img', row), photo);
    else find('img', row).remove();
    const badge = find('[data-fui="badge"]', row);
    badge.textContent = article.status;
    if (article.status !== 'Draft')
      badge.dataset.tone = article.status === 'Published' ? 'success' : 'warning';
    find('.author', row).textContent = authorOf(article).name;
    const reads = find('.reads', row);
    // What is not out yet cannot have been read. That is not the same as a zero.
    const waiting = article.status !== 'Published' && !article.readers;
    reads.toggleAttribute('data-none', waiting);
    if (waiting) {
      reads.setAttribute('aria-label', 'Not published yet');
      const dash = document.createElement('span');
      dash.className = 'wide';
      dash.textContent = '–';
      reads.append(dash);
    } else reads.textContent = count(article.readers);
    const unit = document.createElement('span');
    unit.className = 'compact';
    unit.textContent = waiting ? 'No reads' : ' reads';
    reads.append(unit);
    return row;
  });
  table.tBodies[0].replaceChildren(...rows);
  table.parentElement.hidden = !rows.length;
  const empty = find('#empty');
  empty.hidden = !!rows.length;
  find('h2', empty).textContent = 'No articles found';
  find('#range').textContent = rows.length
    ? first + 1 + ' to ' + (first + rows.length) + ' of ' + matches.length
    : 'No articles';
  find('#previous').disabled = page === 1;
  find('#next').disabled = page === pages;
  find('nav[data-fui="pagination"]').hidden = pages === 1;
  selection();
}
list.subscribe(() => (String(list.params) === drawn ? selection() : draw()));
function filter(replace) {
  const status = [...statuses].find((input) => input.checked).value;
  list.setFilters({ q: query.value, status: status === 'All' ? '' : status }, { replace });
}
let typing = false;
query.addEventListener('input', () => {
  if (query.value === (list.filters.get('q') ?? '')) return;
  filter(typing);
  typing = !!query.value;
});
function finishSearch() {
  typing = false;
}
query.addEventListener('blur', finishSearch);
window.addEventListener('popstate', finishSearch);
for (const input of statuses) input.onchange = () => filter(false);
function resetFilters() {
  list.clearSelection();
  list.setParams('');
  draw();
}
find('#reset').onclick = () => {
  resetFilters();
  query.focus();
};
function turnPage(event, step) {
  list.setPage(list.page + step);
  if (event.detail === 0) find('tbody .headline button', table)?.focus();
}
find('#previous').onclick = (event) => turnPage(event, -1);
find('#next').onclick = (event) => turnPage(event, 1);

review.onclick = () => {
  const selected = matches.filter((a) => list.isSelected(a.id));
  const changes = new Map(
    selected.filter((a) => a.status !== 'Review').map((a) => [a.id, a.status]),
  );
  if (!changes.size) return;
  const { all } = list.selection;
  const chosen = new Set(selected.map((a) => a.id));
  const filters = String(list.filters);
  const error = save((next) => {
    for (const a of next.articles) if (changes.has(a.id)) a.status = 'Review';
  });
  if (error) return say(error);
  list.clearSelection();
  draw();
  focusList();
  notifyUndo(count(changes.size) + ' moved to review', {
    undo() {
      // Restore just the affected statuses. Never overwrite another edit or another tab.
      const current = desk.articles.filter((a) => changes.has(a.id));
      if (
        current.length !== changes.size ||
        current.some((a) => a.status !== 'Review' || issue({ ...a, status: changes.get(a.id) }))
      )
        throw new Error('Article changed');
      const error = save((next) => {
        for (const a of next.articles) if (changes.has(a.id)) a.status = changes.get(a.id);
      });
      if (error) throw new Error(error);
      // Undo is reachable inside an open editor. Leave any new choice in that form alone.
      if (
        dialog.open &&
        editing &&
        changes.has(editing.id) &&
        form.elements.stage.value === 'Review'
      )
        form.elements.stage.value = changes.get(editing.id);
      draw();
      if (String(list.filters) === filters && !list.selectedCount(matches.length)) {
        // Even after Select all, a draft created since the move was never selected.
        const ids = matches.filter((a) => chosen.has(a.id) !== all).map((a) => a.id);
        list.setSelection({ all, ids });
        if (!dialog.open) review.focus({ preventScroll: true });
      }
    },
    success: 'Move undone',
    error: 'Could not undo. Check the articles and try again.',
  });
};

function choices(key) {
  const menu = find('#' + key);
  const button = menu.previousElementSibling;
  const select = (value) => {
    menu.dataset.value = value;
    for (const row of menu.children) {
      const active = row.dataset.value === value;
      row.setAttribute('aria-checked', String(active));
      if (active) button.textContent = menu.getAttribute('aria-label') + ' · ' + row.textContent;
    }
  };
  menu.parentElement.addEventListener('fui:dropdown-select', (event) => select(event.detail.value));
  return (options, current) => {
    menu.replaceChildren(
      ...options.map((option) => {
        const row = document.createElement('button');
        row.type = 'button';
        row.setAttribute('role', 'menuitemradio');
        row.textContent = option.name;
        row.dataset.value = option.id;
        return row;
      }),
    );
    select(current);
  };
}
const chooseAuthor = choices('author');
const chooseCover = choices('cover');
let editing;
edit(dialog, (id) => {
  editing = desk.articles.find((article) => article.id === id);
  find('#story-heading').textContent = editing ? 'Edit article' : 'New article';
  find('#headline').value = editing?.title ?? '';
  find('#copy').value = editing?.body ?? '';
  const writers = desk.team.filter((person) => person.role !== 'Reader');
  chooseAuthor(writers, editing?.author ?? writers[0].id);
  chooseCover([{ id: 'none', name: 'No image' }, ...desk.photos], editing?.cover ?? 'none');
  form.elements.stage.value = editing?.status ?? desk.status;
});
submit(form, (data) => {
  const article = {
    id: editing?.id ?? crypto.randomUUID(),
    title: data.get('headline').trim(),
    body: data.get('copy'),
    author: find('#author').dataset.value,
    cover: find('#cover').dataset.value,
    status: data.get('stage'),
    readers: editing?.readers ?? 0,
  };
  if (!article.title) return 'Enter a title.';
  const error =
    issue(article) ??
    save((next) => {
      if (editing) next.articles[next.articles.findIndex((a) => a.id === article.id)] = article;
      else next.articles.unshift(article);
    });
  if (error) return error;
  dialog.close();
  if (editing) {
    list.clearSelection();
    draw();
  } else resetFilters();
  (find('button[data-id="' + article.id + '"]') ?? query).focus({ preventScroll: true });
  say('Article saved');
});
draw();
start();
