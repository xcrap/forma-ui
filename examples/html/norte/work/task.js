/* The page of one task. */
import { change, taskOf } from '../data.js';
import * as data from '../data.js';
import {
  copyLink,
  did,
  fields,
  fill,
  find,
  home,
  html,
  onChange,
  setAbout,
  taskAt,
} from '../norte.js';
import { setPage } from '../shell.js';
import { taskView } from '../task.js';

const root = find('.view');
const view = taskView(root);
const id = new URLSearchParams(location.search).get('id');
setAbout({ of: () => [id] });
// Without a number there is nothing to show here, and the list is where one is found.
if (!id) location.replace(home);

let shown = false;
function draw() {
  if (!id) return;
  const task = taskOf(id);
  document.title = `${task ? task.title : 'No task here'} · Norte`;
  find('#number').textContent = id;
  find('#number').parentElement.hidden = false;
  find('.do').hidden = !task;
  if (!task) {
    shown = false;
    return fill(
      root,
      html`<div data-fui="empty-state">
        <h1 data-part="title">There is no task ${id}</h1>
        <p data-part="description">It may have been deleted, or the number is not right.</p>
        <div data-part="actions">
          <a data-fui="button" data-variant="secondary" href="${home}">Show all work</a>
        </div>
      </div>`,
    );
  }
  if (shown) view.refresh();
  else view.show(id);
  shown = true;
  // The order of the list as it is without filters.
  const order = data.inOrder().map((one) => one.id);
  const at = order.indexOf(id);
  for (const link of document.querySelectorAll('[data-step]')) {
    const next = order[at + Number(link.dataset.step)];
    // At the first and the last task there is nothing to go to, so there is no link.
    link.hidden = at < 0 || !next;
    if (next) link.href = taskAt(next);
  }
}
document.addEventListener('click', ({ target }) => {
  if (target.closest('[data-copy]')) copyLink(id);
  if (target.closest('[data-delete]')) {
    did(`“${taskOf(id).title}” deleted`, change([id], { gone: true }));
    find('[data-part="actions"] a', root)?.focus();
  }
});
const letters = Object.entries(fields).filter(([, { keys }]) => keys);
setPage({
  about: () => (taskOf(id) ? [id] : []),
  act: {
    j: () => find('[data-step="1"]').click(),
    k: () => find('[data-step="-1"]').click(),
    m: () => find('.activity textarea')?.focus(),
    ...Object.fromEntries(
      letters.map(([name, { keys }]) => [
        keys.toLowerCase(),
        () => find(`[data-field="${name}"] > button`, root)?.click(),
      ]),
    ),
  },
  keys: [
    [
      'This task',
      [
        ['Next task', 'J'],
        ['Task before', 'K'],
        ['Write a comment', 'M'],
      ],
    ],
    ['Change', letters.map(([, { label, keys }]) => [label, keys])],
  ],
});
onChange(draw);
draw();
