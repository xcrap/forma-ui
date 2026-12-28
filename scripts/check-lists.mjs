import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { useList } from 'formafui/react';
import { createList, listState } from '../packages/core/typescript/src/list.ts';

// The same GET query on a server and in the browser, including more than one choice.
const options = { filters: ['q', 'status', 'tag'], sort: ['title', 'reads'], pageSizes: [8, 24] };
const initial = '?other=keep&page=2&status=Draft&tag=pt&tag=es&q=A%2BB&sort=-reads&size=24';
const list = createList({ ...options, initial });
assert.deepEqual(list.filters.getAll('tag'), ['pt', 'es']);
assert.equal(list.filters.get('q'), 'A+B');
assert.equal(list.pageSize, 24);
assert.equal(list.sort, '-reads');
assert.equal(list.page, 2);
assert.equal(list.params.has('other'), false);
assert.equal(list.href(), '?status=Draft&tag=pt&tag=es&sort=-reads&size=24');
list.filters.delete('q');
list.params.set('status', 'Other');
assert.equal(list.filters.get('q'), 'A+B');
assert.equal(list.filters.get('status'), 'Draft');
list.setParams('page=-2&size=100000&sort=unknown&tag=');
assert.equal(String(list.params), '');
list.setPage(0);
list.setPage(Infinity);
list.setPageSize(3);
list.setSort('--title');
assert.equal(list.page, 1);
assert.equal(list.pageSize, 8);
assert.equal(list.sort, '');
list.setFilters({ q: '', tag: ['pt', 'es'], status: '', token: 'no' });
assert.equal(String(list.params), 'tag=pt&tag=es');
list.setPage(8);
assert.equal(list.clamp(9), 2);
assert.equal(list.clamp(0), 1);

// Only the current page is replaced by a table event. Other pages and exceptions survive sorting.
list.selectPage([1, 2, 3], ['1', '3', '4']);
list.setPage(2);
list.selectPage([4, 5], ['4']);
list.setSort('-reads');
assert.equal(list.page, 1);
assert.deepEqual(list.selection, { all: false, ids: ['1', '3', '4'] });
list.selectAll();
list.selectPage([1, 2, 3], ['1', '3']);
list.select('42', false);
list.select([2], true);
list.setPage(35);
list.setPageSize(24);
assert.equal(list.page, 1);
assert.equal(list.selectedCount(1_000_000), 999_999);
assert.deepEqual(list.selection, { all: true, ids: ['42'] });
const previous = list.selection;
list.clearSelection();
list.setSelection(previous);
previous.ids.length = 0;
assert.equal(list.isSelected(42), false);
assert.equal(list.isSelected(2), true);
list.setFilters({ tag: ['pt'] });
assert.deepEqual(list.selection, { all: false, ids: [] });
assert.equal(list.sort, '-reads');

// Saved views are reusable queries, with no row IDs, unrelated parameters, page or search by default.
const data = new Map();
const storage = {
  getItem: (key) => data.get(key),
  setItem: (key, value) => data.set(key, value),
};
const settings = { ...options, initial, storage, key: 'articles' };
const articles = createList(settings);
articles.select('private');
assert.equal(articles.saveView(' Drafts '), true);
assert.equal(articles.saveView('  '), false);
assert.equal(data.get('articles'), '[["Drafts","status=Draft&tag=pt&tag=es&sort=-reads&size=24"]]');

// Server markup and the first browser render must agree even if the visitor has saved views.
function Views() {
  const { views } = useList(settings);
  return createElement('output', null, views.map((view) => view.name).join());
}
assert.equal(renderToString(createElement(Views)), '<output></output>');
const mounted = listState(settings);
assert.deepEqual(mounted.list.views, []);
let updates = 0;
mounted.list.subscribe(() => updates++);
mounted.restore();
mounted.restore(); // Strict Mode repeats effects.
assert.equal(updates, 1);
assert.deepEqual(mounted.list.views, articles.views);
const early = listState(settings);
early.list.saveView('Review', 'status=Review');
early.restore();
assert.deepEqual(early.list.views[0], articles.views[0], 'an early save preserves existing views');
early.list.deleteView('Review');

const restored = createList(settings);
assert.equal(restored.applyView('Drafts'), true);
assert.equal(String(restored.params), restored.views[0].params);
restored.selectAll();
restored.applyView('Drafts');
assert.equal(restored.selectedCount(80), 0);
restored.setFilters({ status: 'Review' });
assert.notEqual(restored.viewParams, restored.views[0].params);
restored.saveView('Review');
assert.equal(restored.renameView('Review', 'Drafts'), false);
assert.equal(restored.renameView('Review', 'Edited'), true);
const [deleted] = restored.views;
assert.equal(restored.deleteView(deleted.name), true);
assert.equal(restored.applyView(deleted.name), false);
restored.saveView(deleted.name, deleted.params);
assert.deepEqual(restored.views[1], deleted);
restored.applyView('');
assert.equal(String(restored.params), '');
restored.saveView('Edited');
assert.equal(restored.views[0].params, '');
const named = createList({ ...settings, viewFilters: ['q', 'status'] });
named.saveView('Search');
assert.equal(named.href(), '?q=A%2BB&status=Draft&sort=-reads&size=24');
assert.equal(named.views[2].params, named.viewParams);
const blocked = createList({
  ...settings,
  storage: {
    ...storage,
    setItem() {
      throw new Error('full');
    },
  },
});
assert.equal(blocked.deleteView('Search'), false);
assert.equal(blocked.views.length, 3);
// A second tab still has the old view list. None of its writes may erase newer entries.
const stale = createList(settings);
const original = stale.views;
assert.equal(named.saveView('Published', 'status=Published'), true);
assert.equal(stale.saveView('Recent'), false);
assert.equal(stale.renameView('Drafts', 'Unfinished'), false);
assert.equal(stale.deleteView('Search'), false);
assert.deepEqual(stale.views, original);
const fresh = createList(settings);
assert.equal(fresh.views.at(-1).name, 'Published');
assert.equal(fresh.saveView('Recent'), true);
data.set('articles', 'corrupt');
assert.deepEqual(createList(settings).views, []);

// A router can keep its own history state, unrelated parameters and fragment.
const win = new EventTarget();
const stack = [new URL('https://example.test/articles/' + initial + '#list')];
const router = { position: 2 };
win.location = stack[0];
win.history = {
  state: router,
  replaceState(state, _, url) {
    assert.equal(state, router);
    stack[stack.length - 1] = win.location = url;
  },
  pushState(state, _, url) {
    assert.equal(state, router);
    stack.push(url);
    win.location = url;
  },
};
const old = list.connect(win);
const stop = list.connect(win);
old();
assert.equal(list.page, 2);
let changes = 0;
const unsubscribe = list.subscribe(() => changes++);
list.setFilters({ status: 'Draft', q: 'f' });
list.setFilters({ status: 'Draft', q: 'fo' }, { replace: true });
assert.equal(changes, 2);
assert.equal(stack.length, 2);
assert.equal(win.location.searchParams.get('other'), 'keep');
assert.equal(win.location.hash, '#list');
assert.equal(list.href(), '/articles/?status=Draft&sort=-reads&size=24');
list.setPage(9);
list.clamp(50);
assert.equal(stack.length, 3);
assert.equal(win.location.searchParams.get('page'), '3');
list.selectAll();
win.location = stack[0];
win.dispatchEvent(new Event('popstate'));
assert.equal(list.page, 2);
assert.equal(list.selectedCount(50), 0);
assert.equal(stack.length, 3);
win.location = stack[1];
win.dispatchEvent(new Event('popstate'));
assert.equal(list.filters.get('q'), 'fo');
stop();
unsubscribe();
const before = changes;
list.setPage(2);
win.dispatchEvent(new Event('popstate'));
assert.equal(changes, before);
assert.equal(stack.length, 3);
assert.equal(list.page, 2);
console.log('Verified list queries, history, saved views and cross-page selection.');
