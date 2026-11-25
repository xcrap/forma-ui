import { enhance, notify } from '../../packages/core/src/index.js';

import { syncTheme } from '../../packages/core/src/theme.js';
syncTheme();
enhance();

const stories = document.querySelector('#stories');
const filters = document.querySelector('[data-ui="filter-bar"]');
const editor = document.querySelector('#editor');
const notice = document.querySelector('[data-ui="toast-region"]');
const draftKey = 'forma-ui:editorial-example:drafts:v1';

function readDrafts() {
  try {
    const drafts = JSON.parse(localStorage.getItem(draftKey) ?? '[]');
    if (Array.isArray(drafts)) {
      return drafts.filter(
        (draft) =>
          draft &&
          typeof draft.title === 'string' &&
          typeof draft.section === 'string' &&
          typeof draft.summary === 'string' &&
          Array.isArray(draft.images) &&
          draft.images.every((name) => typeof name === 'string'),
      );
    }
  } catch {
    // Browsers can disable storage or remove a previous example's data.
  }
  return [];
}

function addDraftRow(draft) {
  const row = document.createElement('tr');
  row.dataset.status = 'draft';
  const title = document.createElement('th');
  title.scope = 'row';
  const details = document.createElement('details');
  const heading = document.createElement('summary');
  const thumbnail = document.createElement('span');
  thumbnail.className = 'draft-icon';
  thumbnail.setAttribute('aria-hidden', 'true');
  thumbnail.textContent = '¶';
  const label = document.createElement('span');
  label.dataset.storyTitle = '';
  label.textContent = draft.title;
  heading.append(thumbnail, label);
  const description = document.createElement('p');
  description.textContent = draft.summary || 'No synopsis yet.';
  details.append(heading, description);
  if (draft.images.length) {
    const attachments = document.createElement('p');
    attachments.textContent = 'Photos: ' + draft.images.join(', ');
    details.append(attachments);
  }
  title.append(details);
  row.append(title);
  row.insertCell().textContent = draft.section;
  const status = document.createElement('span');
  status.dataset.ui = 'badge';
  status.dataset.dot = '';
  status.textContent = 'Draft';
  row.insertCell().append(status);
  stories.prepend(row);
  return row;
}

const searchInput = filters.elements.namedItem('q');
const statusInput = filters.elements.namedItem('status');
const statusLinks = [...document.querySelectorAll('[data-status-filter]')];

function currentFilters() {
  const params = new URLSearchParams(location.search);
  const status = params.get('status');
  return {
    query: params.get('q') ?? '',
    status: ['published', 'draft'].includes(status) ? status : '',
  };
}

function filterUrl(query, status) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  if (query) url.searchParams.set('q', query);
  if (status) url.searchParams.set('status', status);
  return url;
}

function showMatches() {
  const { query, status } = currentFilters();
  const needle = query.trim().toLocaleLowerCase();
  const counts = { published: 0, draft: 0 };
  let visible = 0;
  for (const row of stories.rows) {
    const title = row.querySelector('[data-story-title]').textContent;
    const section = row.cells[1].textContent;
    counts[row.dataset.status]++;
    row.hidden =
      (status && row.dataset.status !== status) ||
      !(title + ' ' + section).toLocaleLowerCase().includes(needle);
    if (!row.hidden) visible++;
  }
  if (searchInput.value !== query) searchInput.value = query;
  statusInput.value = status;
  for (const link of statusLinks) {
    const value = link.dataset.statusFilter;
    link.href = filterUrl(query, value).href;
    if (value === status) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    link.querySelector('span').textContent = value ? counts[value] : stories.rows.length;
  }
  const total = stories.rows.length;
  document.querySelector('[data-record-count]').textContent =
    (query || status ? visible + ' of ' : '') + total + (total === 1 ? ' story' : ' stories');
  document.querySelector('[data-empty]').hidden = visible > 0;
}

readDrafts().forEach(addDraftRow);
showMatches();
document.querySelectorAll('[data-needs-js]').forEach((element) => {
  element.hidden = false;
});
searchInput.addEventListener('input', () => {
  history.replaceState(null, '', filterUrl(searchInput.value, statusInput.value));
  showMatches();
});
for (const link of statusLinks) {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    history.pushState(null, '', link.href);
    showMatches();
  });
}
window.addEventListener('popstate', showMatches);
document.querySelector('[data-open-story]').addEventListener('click', (event) => {
  event.preventDefault();
  const story = document.querySelector('#story-vineyard');
  if (story.closest('tr').hidden) {
    history.pushState(null, '', filterUrl('', ''));
    showMatches();
  }
  story.open = true;
  story.querySelector('summary').focus();
  story.scrollIntoView({ block: 'nearest', behavior: 'instant' });
});

editor.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(editor);
  const title = data.get('headline').trim();
  const headline = editor.elements.namedItem('headline');
  if (!title) {
    headline.setCustomValidity('Enter a story title.');
    headline.reportValidity();
    return;
  }
  const draft = {
    title,
    section: data.get('section'),
    summary: data.get('summary').trim(),
    images: [...editor.elements.namedItem('images').files].map((file) => file.name),
  };
  let saved = true;
  try {
    localStorage.setItem(draftKey, JSON.stringify([...readDrafts(), draft]));
  } catch {
    saved = false;
  }
  const row = addDraftRow(draft);
  showMatches();
  editor.reset();
  editor.closest('dialog').close();
  const message = saved
    ? 'Draft saved.'
    : 'Draft added for this visit. Browser storage is unavailable.';
  notify(notice, message + (row.hidden ? ' Clear the filters to see it.' : ''));
});

editor.elements.namedItem('headline').addEventListener('input', (event) => {
  event.target.setCustomValidity('');
});
