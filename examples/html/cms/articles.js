import { desk, authorOf, photoOf, issue, save } from './data.js';
import { start, find, copy, picture, edit, submit, say, count } from './folio.js';

const query = find('#query');
const statuses = document.getElementsByName('status');
const table = find('table');
const dialog = find('#story');
const form = find('form', dialog);
const selected = new Set();
const size = 8;
let page = 1;
function status() {
  return [...statuses].find((input) => input.checked).value;
}

function selection() {
  const bulk = find('#bulk');
  bulk.hidden = !selected.size;
  const message = count(selected.size) + ' selected';
  find('[data-part="message"]', bulk).textContent = message;
  const total = find('#selection-total');
  if ((selected.size || total.textContent) && total.textContent !== message)
    total.textContent = message;
}
table.addEventListener('fui:table-select', (event) => {
  // Announce the total across all pages in place of the table's count on this page.
  event.preventDefault();
  for (const box of table.querySelectorAll('tbody input')) selected.delete(box.value);
  for (const id of event.detail.values) selected.add(id);
  selection();
});

function draw() {
  const search = query.value.trim();
  const found = desk.articles.filter((article) =>
    (article.title + ' ' + authorOf(article).name).toLowerCase().includes(search.toLowerCase()),
  );
  const under = (value) => found.filter((a) => value === 'All' || a.status === value);
  // Each status says how many of the articles that were searched for it holds.
  for (const input of statuses)
    find('[data-part="count"]', input.parentElement).textContent = count(under(input.value).length);
  const matches = under(status());
  const pages = Math.max(1, Math.ceil(matches.length / size));
  page = Math.min(pages, Math.max(1, page));
  const first = (page - 1) * size;
  const rows = matches.slice(first, first + size).map((article) => {
    const row = copy('#row').rows[0];
    const check = find('input', row);
    check.value = article.id;
    check.checked = selected.has(article.id);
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
    reads.textContent = waiting ? '–' : count(article.readers);
    reads.toggleAttribute('data-none', waiting);
    if (waiting) reads.setAttribute('aria-label', 'Not published yet');
    return row;
  });
  table.tBodies[0].replaceChildren(...rows);
  table.parentElement.hidden = !rows.length;
  const empty = find('#empty');
  empty.hidden = !!rows.length;
  find('h2', empty).textContent = search
    ? 'No articles match “' + search + '”'
    : 'No articles with this status';
  find('#range').textContent = rows.length
    ? first + 1 + ' to ' + (first + rows.length) + ' of ' + matches.length
    : 'No articles';
  find('#previous').disabled = page === 1;
  find('#next').disabled = page === pages;
  find('nav[data-fui="pagination"]').hidden = pages === 1;
  selection();
}
function update(nextPage) {
  page = nextPage;
  draw();
  const url = new URL(location.href);
  const params = url.searchParams;
  for (const [key, value] of [
    ['q', query.value],
    ['status', status() === 'All' ? '' : status()],
    ['page', page === 1 ? '' : page],
  ]) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  history.replaceState(null, '', url);
}
function filter() {
  selected.clear();
  update(1);
}
query.oninput = filter;
for (const input of statuses) input.onchange = filter;
function resetFilters() {
  statuses[0].checked = true;
  query.value = '';
  query.dispatchEvent(new Event('input', { bubbles: true }));
}
find('#reset').onclick = () => {
  resetFilters();
  query.focus();
};
function turnPage(event, step) {
  update(page + step);
  if (event.detail === 0) find('tbody .headline button', table)?.focus();
}
find('#previous').onclick = (event) => turnPage(event, -1);
find('#next').onclick = (event) => turnPage(event, 1);
find('#clear').onclick = () => {
  selected.clear();
  draw();
  find('input', table).focus();
};
find('#review').onclick = () => {
  const error = save((next) => {
    for (const a of next.articles) if (selected.has(a.id)) a.status = 'Review';
  });
  if (error) return say(error);
  selected.clear();
  update(page);
  query.focus();
  say('Selection moved to review');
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
  if (editing) update(page);
  else resetFilters();
  (find('button[data-id="' + article.id + '"]') ?? query).focus({ preventScroll: true });
  say('Article saved');
});
const params = new URLSearchParams(location.search);
query.value = params.get('q') ?? '';
for (const input of statuses) if (input.value === params.get('status')) input.checked = true;
page = parseInt(params.get('page'), 10) || 1;
draw();
start();
