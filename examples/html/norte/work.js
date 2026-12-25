/* All the work, as a list or as a board: groups, filters, selection and the keys that do everything. */
import { composing } from '../../../packages/core/src/composing.js';
import {
  cycle,
  daysUntil,
  labels,
  me,
  people,
  lastFirst,
  personOf,
  place,
  priorities,
  projects,
  states,
  taskOf,
} from './data.js';
import * as data from './data.js';
import {
  avatar,
  choices,
  choose,
  copyLink,
  count,
  dayWords,
  did,
  estimateWords,
  fields,
  fill,
  find,
  html,
  icon,
  labelDot,
  labelMark,
  menu,
  onChange,
  priorityMark,
  say,
  setAbout,
  setSubject,
  stateMark,
  subject,
  sumWords,
  taskAt,
  textOf,
  weekdayOf,
} from './norte.js';
import { isOpen, setPage, signOf } from './shell.js';
import { taskView } from './task.js';

const table = find('#tasks table');
const search = find('#search');
const scroller = find('#main');
const params = () => new URLSearchParams(location.search);

/* Words are compared without case and accents, like the search in the app that this team makes. */
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/* What the address asks for. A list can be sent to someone, and the back button returns to it. */
const filters = {
  person: { label: 'Person', test: (task, values) => values.includes(task.person || 'nobody') },
  label: {
    label: 'Label',
    test: (task, values) => values.some((name) => task.labels.includes(name)),
  },
  priority: { label: 'Priority', test: (task, values) => values.includes(String(task.priority)) },
  due: {
    label: 'Due',
    test: (task, values) =>
      values.some((value) =>
        value === 'late'
          ? task.due && daysUntil(task.due) < 0
          : value === 'cycle'
            ? task.due && task.due <= cycle.end
            : !task.due && task.state !== 'done',
      ),
  },
  project: { label: 'Project', test: (task, values) => values.includes(task.project || 'none') },
  cycle: { label: 'Cycle', test: (task, values) => values.includes(task.cycle ? 'this' : 'none') },
};
const filterChoices = {
  person: () => [
    ...people.map((person) => ({
      value: person.id,
      words: person.name,
      short: person.first,
      mark: avatar(person),
    })),
    { value: 'nobody', words: 'Nobody', mark: avatar() },
  ],
  label: () =>
    Object.entries(labels).map(([value, words]) => ({
      value,
      words,
      mark: labelDot(value),
    })),
  priority: () =>
    [4, 3, 2, 1, 0].map((value) => ({
      value: String(value),
      words: priorities[value],
      mark: priorityMark(value),
    })),
  due: () => [
    { value: 'late', words: 'Late' },
    { value: 'cycle', words: 'In this cycle' },
    { value: 'none', words: 'No date' },
  ],
  project: () => [
    ...Object.entries(projects).map(([value, { name }]) => ({ value, words: name })),
    { value: 'none', words: 'No project' },
  ],
  cycle: () => [
    { value: 'this', words: `Cycle ${cycle.number}`, short: String(cycle.number) },
    { value: 'none', words: 'Not planned' },
  ],
};
const groupings = {
  state: {
    label: 'State',
    order: Object.keys(states),
    of: ({ state }) => state,
    name: (key) => states[key],
    give: (key) => ({ state: key }),
  },
  person: {
    label: 'Person',
    order: [...people.map(({ id }) => id), ''],
    of: ({ person }) => person,
    name: (key) => personOf({ person: key })?.name ?? 'Nobody',
    give: (key) => ({ person: key }),
  },
  priority: {
    label: 'Priority',
    order: ['4', '3', '2', '1', '0'],
    of: ({ priority }) => String(priority),
    name: (key) => priorities[key],
    give: (key) => ({ priority: Number(key) }),
  },
  none: {
    label: 'Nothing',
    order: ['all'],
    of: () => 'all',
    name: () => 'All tasks',
    give: () => ({}),
  },
};
const last = '9999';
const sorts = {
  priority: ['Priority', (a, b) => place(a) - place(b)],
  due: [
    'Due date',
    (a, b) =>
      (a.due || last).localeCompare(b.due || last) || b.priority - a.priority || b.id - a.id,
  ],
  newest: ['Newest', (a, b) => b.id - a.id],
};
const names = {
  '': 'Work',
  [`person=${me}`]: 'My work',
  'label=bug': 'Bugs',
  'due=cycle': 'Due in this cycle',
  'person=nobody': 'Without a person',
};

/* One row. */
function row(task) {
  const person = personOf(task);
  const { state, priority, parts, title, id } = task;
  const day = state === 'done' ? task.closed : task.due;
  const late = state !== 'done' && day && daysUntil(day) < 0;
  const ready = parts.filter(({ done }) => done).length;
  const stateWords =
    states[state] +
    (parts.length && state === 'doing' ? `, ${ready} of ${parts.length} parts done` : '');
  const due = dayWords(day) || 'No date';
  return html`<tr
    role="row"
    data-id="${id}"
    data-context-value="${id}"
    ${state === 'done' && 'data-done'}
  >
    <td role="cell" class="check">
      <input
        type="checkbox"
        data-fui="checkbox"
        value="${id}"
        tabindex="-1"
        aria-label="Select ${title}"
      />
    </td>
    <td role="cell" class="priority">
      ${menu('priority', id, { face: priorityMark(priority), words: priorities[priority], tab: false })}
    </td>
    <td role="cell" class="number">${id}</td>
    <td role="cell" class="state">
      ${menu('state', id, { face: stateMark(state, parts), words: stateWords, tab: false })}
    </td>
    <th role="rowheader" scope="row" class="title">
      <a data-part="row-link" href="${taskAt(id)}" tabindex="-1">${title}</a>
    </th>
    <td role="cell" class="labels"><div>${task.labels.map(labelMark)}</div></td>
    <td role="cell" class="estimate">${estimateWords(task.estimate)}</td>
    <td role="cell" class="due" ${late && 'data-late'}>
      ${
        state === 'done'
          ? html`<span>${due}</span>`
          : menu('due', id, {
              face: day ? due : html`<span class="add">Add a date</span>`,
              words: due,
              tab: false,
            })
      }
    </td>
    <td role="cell" class="person">
      ${menu('person', id, {
        face: html`${avatar(person)}${person && html`<span class="first" aria-hidden="true">${person.first}</span>`}`,
        words: person?.name ?? 'Nobody',
        seen: !!person,
        tab: false,
        end: true,
      })}
    </td>
    <td role="cell" class="end"></td>
  </tr>`;
}
const heading = (key, list, grouping) => {
  const name = grouping.name(key);
  return html`<tr role="row" class="group">
    <th role="rowheader" scope="rowgroup" colspan="10">
      <div>
        <button
          type="button"
          class="fold"
          data-fui="button"
          data-variant="ghost"
          data-size="sm"
          aria-expanded="${String(!closed.has(`${grouping.label}-${key}`))}"
        >
          ${icon('chevron-down')}<span>${name}</span>
          <span class="count"><span class="unseen">, tasks: </span>${list.length}</span>
        </button>
        <span class="sum">${sumWords(list)}</span>
        ${
          key !== 'done' &&
          html`<button
            type="button"
            data-fui="button"
            data-variant="ghost"
            data-size="sm"
            data-icon-only
            data-new="${key}"
            aria-label="New task in ${name}"
          >
            ${icon('plus')}
          </button>`
        }
      </div>
    </th>
  </tr>`;
};

/* Drawing. Only a row that says something else is made again, so the focus and the pointer stay. */
const template = document.createElement('template');
const drawn = new Map();
function make(id, markup) {
  const text = textOf(markup);
  const known = drawn.get(id);
  if (known?.text === text) return known.node;
  template.innerHTML = text;
  const node = template.content.firstElementChild;
  drawn.set(id, { text, node });
  return node;
}
/** The groups that are folded, also the next time. */
const closedKey = 'norte-folded';
let closed = new Set();
try {
  closed = new Set(JSON.parse(localStorage.getItem(closedKey)));
} catch {
  // They all begin open.
}
function keepClosed() {
  try {
    localStorage.setItem(closedKey, JSON.stringify([...closed]));
  } catch {
    // They stay folded for as long as the page is open.
  }
}
let selected = new Set();
let shown = [];
let active;
const context = find('#tasks');
const board = find('#board');
const isBoard = () => params().get('show') === 'board';
/* A task is a row of the list or a card of the board, and most of what follows does not mind. */
const itemOf = (target) => target?.closest?.('tr[data-id], [data-card]');
const rowOf = (id) => id && (isBoard() ? board : table).querySelector(`[data-id="${id}"]`);
/** Those that are not folded away. The page does not have to be laid out to know them. */
const rows = () => [
  ...(isBoard() ? board : table).querySelectorAll('[data-id]:not([data-closed] > *)'),
];
const groupOf = (item) => item.closest('tbody')?.dataset.group ?? item.closest('section')?.id;

function draw() {
  const now = params();
  const words = plain(now.get('q') ?? '')
    .split(/\s+/)
    .filter(Boolean);
  const asked = Object.keys(filters).filter((name) => now.has(name));
  const grouping = groupings[now.get('group')] ?? groupings.state;
  const [, compare] = sorts[now.get('sort')] ?? sorts.priority;
  const showDone = now.get('done') !== 'no';
  const list = data.tasks.filter(
    (task) =>
      (showDone || task.state !== 'done') &&
      asked.every((name) => filters[name].test(task, now.getAll(name))) &&
      words.every((word) =>
        plain(
          [
            task.id,
            task.title,
            personOf(task)?.name,
            ...task.labels.map((name) => labels[name]),
          ].join(' '),
        ).includes(word),
      ),
  );
  const lanes = grouping.order.map((key) => {
    const inside = list.filter((task) => grouping.of(task) === key);
    return [key, inside.sort(grouping === groupings.state && key === 'done' ? lastFirst : compare)];
  });
  const groups = lanes.filter(([, inside]) => inside.length);
  shown = groups.flatMap(([, inside]) => inside);

  const held = document.activeElement;
  const item = context.contains(held) && itemOf(held);
  const left = item && {
    id: item.dataset.id,
    group: groupOf(item),
    index: rows().indexOf(item),
    stop: [...item.querySelectorAll('a, button, input')].indexOf(held),
  };
  const asBoard = isBoard();
  board.hidden = !asBoard || !shown.length;
  find('[data-fui="table-frame"]', context).hidden = asBoard;
  find(`#shape [value="${asBoard ? 'board' : 'list'}"]`).checked = true;
  if (asBoard) {
    selected.clear();
    drawBoard(grouping, showDone ? lanes : lanes.filter(([key]) => key !== 'done'));
  } else drawList(groups, grouping);

  selected = new Set([...selected].filter((id) => shown.some((task) => task.id === id)));
  for (const box of table.querySelectorAll('.check input')) box.checked = selected.has(box.value);
  markAny();
  table.hidden = !shown.length;
  table.dispatchEvent(new Event('fui:refresh'));
  mark(words);
  frame(now, list, asked, words);
  peek();

  // The focus stays with its task. One that went to another group leaves it to the next in line,
  // but a card takes it along, because it was moved to be somewhere else.
  if (left && !itemOf(document.activeElement)) {
    const all = rows();
    const same = rowOf(left.id);
    const stays = same && all.includes(same) && (asBoard || groupOf(same) === left.group);
    const next = stays ? same : all[Math.min(left.index, all.length - 1)];
    if (next) stand(next, { quiet: true });
    if (stays && asBoard)
      [...same.querySelectorAll('a, button')][left.stop]?.focus({ preventScroll: true });
  }
  const current = rowOf(active) ?? rows()[0];
  if (current) stand(current, { focus: false });
}
function drawList(groups, grouping) {
  const bodies = groups.map(([key, inside]) => {
    const id = `${grouping.label}-${key}`;
    let body = table.querySelector(`tbody[data-group="${id}"]`);
    if (!body) {
      body = document.createElement('tbody');
      body.dataset.group = id;
      body.dataset.key = key;
      body.setAttribute('role', 'rowgroup');
    }
    body.toggleAttribute('data-closed', closed.has(id));
    const wanted = [
      make('group-' + id, heading(key, inside, grouping)),
      ...inside.map((task) => make(task.id, row(task))),
    ];
    put(body, wanted);
    return body;
  });
  bodies.forEach((body, at) => {
    if (table.tBodies[at] !== body) table.insertBefore(body, table.tBodies[at] ?? null);
  });
  while (table.tBodies.length > bodies.length) table.tBodies[table.tBodies.length - 1].remove();
}
/** These children in this order, and only what is not there yet is moved. */
function put(parent, wanted) {
  wanted.forEach((node, at) => {
    if (parent.children[at] !== node) parent.insertBefore(node, parent.children[at] ?? null);
  });
  while (parent.children.length > wanted.length) parent.lastElementChild.remove();
}

/* The board. The lanes are the groups of the list, so to move a card is to change its task. */
const card = (task) => {
  const { id, title, state, parts, priority } = task;
  const person = personOf(task);
  const day = state === 'done' ? task.closed : task.due;
  return html`<a data-part="title" href="${taskAt(id)}" tabindex="-1">${title}</a>
    ${avatar(person)}
    <div class="facts">
      <span class="number">${id}</span>
      ${priorityMark(priority)}<span class="unseen">${priorities[priority]} priority.</span>
      ${
        state === 'doing' &&
        parts.length > 0 &&
        html`${stateMark(state, parts)}<span class="unseen"
            >${parts.filter(({ done }) => done).length} of ${parts.length} parts done.</span
          >`
      }
      ${task.labels.slice(0, 1).map(labelMark)}
      ${day && html`<span class="day" ${state !== 'done' && daysUntil(day) < 0 && 'data-late'}>${dayWords(day)}</span>`}
      <span class="unseen">${person?.name ?? 'Nobody has it'}</span>
    </div>
    <div data-part="moves">
      <button type="button" tabindex="-1" data-move="previous" aria-label="Move ${title} back">
        ←
      </button>
      <button type="button" tabindex="-1" data-move="next" aria-label="Move ${title} on">→</button>
    </div>`;
};
function drawBoard(grouping, lanes) {
  board.setAttribute('aria-label', `Tasks by ${grouping.label.toLowerCase()}`);
  const known = new Map(
    [...board.querySelectorAll('[data-card]')].map((one) => [one.dataset.id, one]),
  );
  put(
    find('[data-part="lanes"]', board),
    lanes.map(([key, inside]) => {
      const id = `lane-${grouping.label}-${key}`;
      let lane = document.getElementById(id);
      const name = grouping.name(key);
      if (!lane) {
        lane = document.createElement('section');
        lane.id = id;
        lane.dataset.lane = key;
        fill(
          lane,
          html`<header>
              <h3>${name}</h3>
              <span data-part="count"></span><span class="sum"></span>
              ${
                key !== 'done' &&
                html`<div data-part="actions">
                  <button
                    type="button"
                    data-fui="button"
                    data-variant="ghost"
                    data-size="sm"
                    data-icon-only
                    data-new="${key}"
                    aria-label="New task in ${name}"
                  >
                    ${icon('plus')}
                  </button>
                </div>`
              }
            </header>
            <div data-part="cards" data-empty="Nothing here"></div>`,
        );
      }
      find('.sum', lane).textContent = sumWords(inside);
      put(
        find('[data-part="cards"]', lane),
        inside.map((task) => {
          let item = known.get(task.id);
          if (!item) {
            item = document.createElement('article');
            item.dataset.card = item.dataset.id = item.dataset.contextValue = task.id;
            item.draggable = true;
          }
          const text = textOf(card(task));
          if (item.text !== text) item.innerHTML = item.text = text;
          return item;
        }),
      );
      return lane;
    }),
  );
}
board.addEventListener('fui:kanban-move', (event) => {
  const { card: id, from, to, before } = event.detail;
  const now = params();
  const name = Object.keys(groupings).find((one) => one === now.get('group')) ?? 'state';
  const byHand = !sorts[now.get('sort')] && !(name === 'state' && to === 'done');
  if (from === to && !byHand) return event.preventDefault();
  const lane = shown.filter((task) => task.id !== id && groupings[name].of(task) === to);
  const at = before ? lane.findIndex((task) => task.id === before) : lane.length;
  const [above, below] = [lane[at - 1], lane[at]];
  const rank =
    above && below
      ? (place(above) + place(below)) / 2
      : above
        ? place(above) + 1
        : below
          ? place(below) - 1
          : null;
  // The board moves the card first, so it lands where it was let go.
  queueMicrotask(() => {
    if (from !== to) return choose([id], `${name}:${to}`, byHand ? { rank } : undefined);
    did(`“${taskOf(id).title}” has a new place`, data.change([id], { rank }));
  });
});

/* What is around the list: its name, the filters that are on and what to say when it is empty. */
function frame(now, list, asked, words) {
  const only = new URLSearchParams(
    asked.flatMap((name) => now.getAll(name).map((value) => [name, value])),
  );
  const name = names[String(only)] ?? 'Work';
  document.title = `${name} · Norte`;
  find('h1').textContent = name;
  const inCycle = data.tasks.filter((task) => task.cycle);
  const left = daysUntil(cycle.end);
  const end = left ? 'on ' + weekdayOf(cycle.end) : 'today';
  find('#summary').textContent =
    asked.length + words.length && name === 'Work'
      ? `${list.length} of ${count(data.tasks.length, 'task')}${list.length ? `, ${sumWords(list)} of work.` : '.'}`
      : name === 'Work'
        ? `Cycle ${cycle.number} ends ${end}. ${inCycle.filter(({ state }) => state === 'done').length} of ${inCycle.length} tasks are done.`
        : `${count(list.filter(({ state }) => state !== 'done').length, 'open task')}, ${sumWords(list.filter(({ state }) => state !== 'done')) || 'no estimate'} of work.`;

  const chips = names[String(only)] !== undefined ? [] : asked;
  fill(
    find('#chips'),
    chips.map((key) => {
      const known = filterChoices[key]();
      const said = now.getAll(key).map((value) => {
        const choice = known.find((one) => one.value === value);
        return choice?.short ?? choice?.words;
      });
      return html`<span data-fui="badge" class="chip"
        >${filters[key].label}: ${said.join(', ')}<button
          type="button"
          data-part="remove"
          data-clear="${key}"
          aria-label="Take away the filter ${filters[key].label}"
        >
          ${icon('x')}
        </button></span
      >`;
    }),
  );
  if (document.activeElement !== search) search.value = now.get('q') ?? '';

  const here = String(only);
  for (const link of document.querySelectorAll('#shell-menu [data-list]')) {
    const on = link.getAttribute('data-list') === here;
    if (on) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  tell(words.length + asked.length ? count(list.length, 'task').replace(/^0/, 'No') : '', now);
  const none = find('#none');
  none.hidden = shown.length > 0;
  if (!none.hidden)
    fill(
      none,
      html`<h2 data-part="title">
          ${words.length ? `Nothing for “${now.get('q')}”` : 'No task fits these filters'}
        </h2>
        <p data-part="description">
          ${words.length ? 'Titles, numbers, labels and people are searched. Accents make no difference.' : 'Take one away to see more of the work.'}
        </p>
        <div data-part="actions">
          <button type="button" data-fui="button" data-variant="secondary" data-clear="all">
            Show all work
          </button>
        </div>`,
    );
}

/** How many were found, said when the search or a filter has changed and the typing has stopped. */
let telling;
let told;
function tell(words, now) {
  const question = JSON.stringify(['q', ...Object.keys(filters)].map((name) => now.getAll(name)));
  const isFirst = told === undefined;
  if (question === told) return;
  told = question;
  clearTimeout(telling);
  if (isFirst) return;
  telling = setTimeout(() => (find('#found').textContent = words || 'All tasks'), 600);
}

/** The letters that were typed, marked in the titles. */
function mark(words) {
  if (!CSS.highlights) return;
  const ranges = [];
  if (words.length)
    for (const link of table.querySelectorAll('.title a')) {
      const text = link.firstChild;
      // One letter for one letter, so that places in both texts are the same.
      const letters = Array.from(text.data, (letter) => plain(letter)[0] ?? ' ').join('');
      for (const word of words) {
        const at = letters.indexOf(word);
        if (at < 0) continue;
        const range = new Range();
        range.setStart(text, at);
        range.setEnd(text, at + word.length);
        ranges.push(range);
      }
    }
  CSS.highlights.set('norte-found', new Highlight(...ranges));
}

/* The row that the keys act on. It is the only one that Tab stops at. */
let standing = false;
function stand(item, { focus = true, quiet } = {}) {
  const stops = (one) =>
    [...one.querySelectorAll('a, button, input')].filter((stop) => !stop.closest('[popover]'));
  const before = rowOf(active);
  if (before && before !== item) for (const stop of stops(before)) stop.tabIndex = -1;
  active = item.dataset.id;
  for (const stop of stops(item)) stop.tabIndex = 0;
  if (!focus) return;
  standing = true;
  find('a', item).focus({ preventScroll: true });
  standing = false;
  if (!quiet) see(item);
}
/** Clear of the tools above and of the bar below. */
function see(item) {
  const box = item.getBoundingClientRect();
  const page = document.documentElement.clientHeight;
  const top = find('#tools').getBoundingClientRect().bottom + 48;
  const bottom = page - (selected.size ? 96 : 24);
  const by = box.top < top ? box.top - top : box.bottom > bottom ? box.bottom - bottom : 0;
  if (isBoard()) item.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  if (by) scroll(by);
}
function scroll(by) {
  const isPage = find('#shell').dataset.scroll === 'page';
  (isPage ? document.scrollingElement : scroller).scrollBy({ top: by, behavior: 'instant' });
}
/** The names of the groups all stay at the same place, so the next one covers those before it. */
function uncover(group) {
  const place = (body) => find('.group > th', body).getBoundingClientRect();
  const next = group.nextElementSibling;
  if (next && place(next).top < place(group).bottom)
    scroll(group.getBoundingClientRect().top - place(group).top);
}
context.addEventListener('focusin', ({ target }) => {
  if (target.closest('[popover]')) return;
  const item = itemOf(target);
  if (item && item.dataset.id !== active) stand(item, { focus: false });
  // Whoever presses it with a pointer sees it already.
  if (standing || !target.matches(':focus-visible')) return;
  if (item) see(item);
  else if (target.closest('.group')) uncover(target.closest('tbody'));
});
// The keys follow the pointer too, until the arrows are used again.
let hovered;
context.addEventListener('pointerover', ({ target, pointerType }) => {
  if (pointerType === 'touch') return;
  hovered = itemOf(target)?.dataset.id;
});
context.addEventListener('pointerleave', () => (hovered = undefined));
const current = () => itemOf(document.activeElement) ?? rowOf(hovered);

/* Selection. The table counts, and this remembers. */
table.addEventListener('fui:table-select', ({ detail }) => {
  selected = new Set(detail.values);
  markAny();
});
/** Shows the boxes of all rows. A rule with :has() would style the whole page again for each menu. */
function markAny() {
  table.toggleAttribute('data-any', selected.size > 0);
}
function select(ids, on) {
  for (const id of ids) {
    if (on) selected.add(id);
    else selected.delete(id);
    const box = find('.check input', rowOf(id));
    box.checked = on;
  }
  table.dispatchEvent(new Event('change'));
}
const chosen = (id) =>
  selected.has(id) || (!id && selected.size) ? [...selected] : id ? [id] : [];

/* Which tasks a menu is about: the one of its row, or all that are selected with it. */
setAbout({
  of(field) {
    if (field.closest('#sheet')) return [sheet.dataset.task];
    const item = itemOf(field);
    return item ? chosen(item.dataset.id) : [...selected];
  },
});
/** Open a menu of a task, or of all that are selected, on the row that asked for it. */
function openField(name) {
  if (selected.size) {
    const bar = find(`#selection [data-field="${name}"] > button`);
    if (bar) return bar.click();
  }
  const item = current() ?? rowOf(active);
  if (!item) return;
  stand(item);
  const button = find(`[data-field="${name}"] > button`, item);
  if (button) return button.click();
  // What has no place of its own in the row opens in the menu of the row.
  openMenu(item, name);
}

/* The menu of the right button, a long press and the menu key. */
const panel = find('#task-menu');
context.addEventListener('fui:before-open-change', ({ target, detail }) => {
  // The menus inside the rows send the same event.
  if (target === context && detail.open) fillMenu(detail.context);
});
function fillMenu(id) {
  const ids = chosen(id);
  setSubject(ids);
  const list = ids.map(taskOf);
  const one = list.length === 1;
  fill(
    panel,
    html`${one && html`<button type="button" role="menuitem" data-value="open:${id}">${icon('eye')} Open<kbd data-part="shortcut">↵</kbd></button>`}
      ${
        !isBoard() &&
        html`<button type="button" role="menuitem" data-value="select:${id}">
          ${icon('check')} ${selected.has(id) ? 'Take out of the selection' : 'Select'}<kbd
            data-part="shortcut"
            >X</kbd
          >
        </button>`
      }
      <div role="separator"></div>
      ${Object.entries(fields).map(
        ([name, { label, keys }]) =>
          html`<button
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              id="task-${name}"
              popovertarget="task-${name}-menu"
            >
              ${signOf(name)} ${label}
            </button>
            <div
              id="task-${name}-menu"
              role="menu"
              popover="auto"
              data-part="submenu"
              aria-labelledby="task-${name}"
            >
              ${choices(name, list)}
            </div>`,
      )}
      <div role="separator"></div>
      ${one && html`<button type="button" role="menuitem" data-value="copy:${id}">${icon('link')} Copy the link</button>`}
      <button type="button" role="menuitem" data-tone="danger" data-value="remove:">
        ${icon('trash-2')} ${one ? 'Delete' : `Delete ${list.length} tasks`}<kbd
          data-part="shortcut"
          >⌫</kbd
        >
      </button>`,
  );
}
function openMenu(item, name) {
  const box = find('a', item).getBoundingClientRect();
  item.dispatchEvent(
    new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: box.left,
      clientY: box.bottom,
    }),
  );
  if (name) find(`#task-${name}`)?.click();
}
context.addEventListener('fui:context-select', async ({ detail: { value = '' } }) => {
  const [name, id] = value.split(':');
  if (name === 'open') return open(id);
  if (name === 'select') return select([id], !selected.has(id));
  if (name === 'remove') return remove(subject());
  if (name === 'copy') return copyLink(id);
  if (fields[name]) choose(subject(), value);
});
function remove(ids) {
  if (!ids.length) return;
  const words =
    ids.length === 1 ? `“${taskOf(ids[0]).title}” deleted` : count(ids.length, 'task') + ' deleted';
  if (sheet.open && ids.includes(sheet.dataset.task)) sheet.close();
  did(words, data.change(ids, { gone: true }));
}

/* One task beside the list. It has the address of the list and its number, so it can be sent. */
const sheet = find('#sheet');
const view = taskView(find('.view', sheet), { heading: 'h2' });
const small = matchMedia('(width < 48rem)');
function open(id) {
  // On a phone there is no beside.
  if (small.matches) return location.assign(taskAt(id));
  go({ task: id });
}
/** The sheet follows the address. */
function peek() {
  const id = params().get('task');
  if (!id || !taskOf(id)) return sheet.open && sheet.close();
  if (sheet.dataset.task !== id) {
    sheet.dataset.task = id;
    view.show(id);
    find('.view', sheet).scrollTop = 0;
  } else view.refresh();
  const at = shown.findIndex((task) => task.id === id);
  find('.at', sheet).textContent = id;
  find('[data-step="-1"]', sheet).disabled = at <= 0;
  find('[data-step="1"]', sheet).disabled = at < 0 || at === shown.length - 1;
  find('.alone', sheet).href = taskAt(id);
  if (!sheet.open) sheet.showModal();
}
/** The task before or after this one, in the order of the list behind it. */
function step(by) {
  const at = shown.findIndex((task) => task.id === sheet.dataset.task);
  const next = shown[at + by];
  if (!next) return;
  active = next.id;
  go({ task: next.id }, { quiet: true });
}
sheet.addEventListener('close', () => {
  const id = sheet.dataset.task;
  view.leave();
  delete sheet.dataset.task;
  if (params().has('task')) go({ task: '' });
  if (rowOf(id)) stand(rowOf(id));
});
sheet.addEventListener('click', ({ target }) => {
  const by = target.closest('[data-step]')?.dataset.step;
  if (by) step(Number(by));
  if (target.closest('[data-copy]')) copyLink(sheet.dataset.task);
  if (target.closest('[data-delete]')) remove([sheet.dataset.task]);
});
context.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-part="row-link"], a[data-part="title"]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.defaultPrevented) return;
  event.preventDefault();
  open(itemOf(link).dataset.id);
});

/* The address. */
function go(changes, { quiet } = {}) {
  const now = params();
  for (const [name, value] of Object.entries(changes)) {
    now.delete(name);
    for (const one of [value].flat()) if (one) now.append(name, one);
  }
  const query = String(now);
  history[quiet ? 'replaceState' : 'pushState'](
    null,
    '',
    location.pathname + (query && '?' + query),
  );
  draw();
}
addEventListener('popstate', draw);
search.addEventListener('input', () => {
  const had = params().has('q');
  go({ q: search.value.trim() }, { quiet: had });
});
search.addEventListener('keydown', (event) => {
  if (composing(event)) return;
  if (event.key === 'Escape') {
    if (search.value) return;
    event.preventDefault();
  }
  if (event.key !== 'ArrowDown' && event.key !== 'Enter' && event.key !== 'Escape') return;
  const [top] = rows();
  if (!top) return;
  event.preventDefault();
  event.stopPropagation();
  stand(top);
});
document.addEventListener('click', (event) => {
  const { target } = event;
  const link = target.closest('a[data-list]');
  if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
    event.preventDefault();
    history.pushState(null, '', link.href);
    draw();
  }
  const clear = target.closest('[data-clear]')?.dataset.clear;
  if (clear === 'all') {
    search.value = '';
    history.pushState(null, '', location.pathname);
    draw();
    search.focus();
  } else if (clear) {
    go({ [clear]: '' });
    find('#filter > button').focus();
  }
  const toggle = target.closest('.fold');
  if (toggle) {
    const { group } = toggle.closest('tbody').dataset;
    if (!closed.delete(group)) closed.add(group);
    keepClosed();
    draw();
    find(`tbody[data-group="${group}"] .fold`, table)?.focus();
  }
});
find('#shape').addEventListener('change', ({ target }) => {
  go({ show: target.value === 'board' ? 'board' : '' });
});

/* Filters and view, two menus with a check at what is on. */
const filterMenu = find('#filter-menu');
filterMenu.addEventListener('beforetoggle', ({ target, newState }) => {
  if (target !== filterMenu || newState !== 'open') return;
  const now = params();
  fill(
    filterMenu,
    Object.entries(filters).map(
      ([name, { label }]) =>
        html`<button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            id="filter-${name}"
            popovertarget="filter-${name}-menu"
          >
            ${label}
          </button>
          <div
            id="filter-${name}-menu"
            role="menu"
            popover="auto"
            data-part="submenu"
            aria-labelledby="filter-${name}"
          >
            ${filterChoices[name]().map(
              ({ value, words, mark: before }) =>
                html`<button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked="${String(now.getAll(name).includes(value))}"
                  data-keep-open
                  data-value="${name}:${value}"
                  data-text="${words}"
                >
                  ${before && html`<span class="mark">${before}</span>`}${words}
                </button>`,
            )}
          </div>`,
    ),
  );
});
find('#filter').addEventListener('fui:dropdown-select', ({ detail }) => {
  const [name, value] = detail.value.split(':');
  const on = params().getAll(name);
  go({ [name]: on.includes(value) ? on.filter((one) => one !== value) : [...on, value] });
});
const viewMenu = find('#view-menu');
viewMenu.addEventListener('beforetoggle', ({ target, newState }) => {
  if (target !== viewMenu || newState !== 'open') return;
  const now = params();
  const radio = (name, value, words, first) =>
    html`<button
      type="button"
      role="menuitemradio"
      aria-checked="${String((now.get(name) ?? first) === value)}"
      data-keep-open
      data-value="${name}:${value === first ? '' : value}"
    >
      ${words}
    </button>`;
  fill(
    viewMenu,
    html`${
        // A phone has no room for this beside the title.
        !find('#shape').checkVisibility() &&
        html`<div role="group" aria-labelledby="shape-label">
            <span data-part="label" id="shape-label">Show as</span>
            ${radio('show', 'list', 'List', 'list')}${radio('show', 'board', 'Board', 'list')}
          </div>
          <div role="separator"></div>`
      }
      <div role="group" aria-labelledby="group-label">
        <span data-part="label" id="group-label">Group by</span>
        ${Object.entries(groupings).map(([value, { label }]) => radio('group', value, label, 'state'))}
      </div>
      <div role="separator"></div>
      <div role="group" aria-labelledby="sort-label">
        <span data-part="label" id="sort-label">Order</span>
        ${Object.entries(sorts).map(([value, [label]]) => radio('sort', value, label, 'priority'))}
      </div>
      <div role="separator"></div>
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked="${String(now.get('done') !== 'no')}"
        data-keep-open
        data-value="done:${now.get('done') === 'no' ? '' : 'no'}"
      >
        Show finished tasks
      </button>`,
  );
});
find('#view').addEventListener('fui:dropdown-select', ({ detail }) => {
  const [name, value] = detail.value.split(':');
  go({ [name]: name === 'done' ? (params().get('done') === 'no' ? '' : 'no') : value });
});

/* The keys. */
function move(by, { extend, across } = {}) {
  let list = rows();
  if (!list.length) return;
  const from = current();
  if (from && isBoard()) {
    const lanes = [...board.querySelectorAll('[data-lane]')]
      .map((lane) => [...lane.querySelectorAll('[data-id]')])
      .filter((lane) => lane.length);
    const lane = lanes.findIndex((cards) => cards.includes(from));
    if (across) {
      const beside = lanes[lane + across];
      if (!beside) return;
      return stand(beside[Math.min(lanes[lane].indexOf(from), beside.length - 1)]);
    }
    list = lanes[lane];
  }
  const at = from ? list.indexOf(from) : -1;
  const next =
    list[Math.max(0, Math.min(list.length - 1, at < 0 ? (by > 0 ? 0 : list.length - 1) : at + by))];
  if (extend && !isBoard())
    select(
      [from, next].filter(Boolean).map((item) => item.dataset.id),
      true,
    );
  hovered = undefined;
  stand(next);
}
const letters = Object.entries(fields).filter(([, { keys }]) => keys);
const act = {
  j: () => move(1),
  k: () => move(-1),
  x() {
    const item = current();
    if (!item || isBoard()) return;
    stand(item);
    select([item.dataset.id], !selected.has(item.dataset.id));
  },
  '/': () => {
    search.focus();
    search.select();
  },
  f: () => find('#filter > button').click(),
  v: () => find('#view > button').click(),
  b: () => go({ show: isBoard() ? '' : 'board' }),
  ...Object.fromEntries(
    letters.map(([name, { keys }]) => [keys.toLowerCase(), () => openField(name)]),
  ),
};
const inSheet = {
  j: () => step(1),
  k: () => step(-1),
  ...Object.fromEntries(
    letters.map(([name, { keys }]) => [
      keys.toLowerCase(),
      () => find(`[data-field="${name}"] > button`, sheet).click(),
    ]),
  ),
};
function key(event) {
  const { target, metaKey, ctrlKey, altKey, shiftKey } = event;
  const command = metaKey || ctrlKey;
  const name = event.key;
  if (sheet.open) {
    if (command || altKey || shiftKey) return;
    inSheet[name.toLowerCase()]?.();
    return name in inSheet;
  }
  if (command && name.toLowerCase() === 'a' && !isBoard()) {
    select(
      rows().map((item) => item.dataset.id),
      true,
    );
    return true;
  }
  if (command || altKey) return;
  if (target !== document.body && target !== scroller && !context.contains(target)) return;
  const by = { ArrowDown: 1, ArrowUp: -1 }[name];
  if (by) {
    move(by, { extend: shiftKey });
    return true;
  }
  const across = { ArrowRight: 1, ArrowLeft: -1 }[name];
  if (across && isBoard()) {
    const way = document.dir === 'rtl' ? -across : across;
    if (!shiftKey) move(0, { across: way });
    else find(`[data-move="${way > 0 ? 'next' : 'previous'}"]`, current())?.click();
    return true;
  }
  if (name === 'Home' || name === 'End') {
    const list = rows();
    if (list.length) stand(name === 'End' ? list.at(-1) : list[0]);
    return true;
  }
  if (name === 'Escape' && selected.size) {
    select([...selected], false);
    return true;
  }
  if (name === 'Backspace' || name === 'Delete') {
    remove(chosen(current()?.dataset.id));
    return true;
  }
  if (name === 'ContextMenu' || (shiftKey && name === 'F10')) {
    const item = current();
    if (item) openMenu(item);
    return !!item;
  }
}
setPage({
  act,
  key,
  inside: () => sheet.open && !isOpen(),
  about: () => (sheet.open ? [sheet.dataset.task] : chosen(current()?.dataset.id ?? active)),
  // A task that is written in a group belongs to that group.
  from: (group) =>
    group === undefined ? {} : (groupings[params().get('group')] ?? groupings.state).give(group),
  added(id) {
    const task = taskOf(id);
    if (!shown.includes(task)) {
      const show = { label: 'Show it', onClick: () => open(id) };
      return say(`“${task.title}” is number ${id}, and the filters hide it`, { action: show });
    }
    const grouping = groupings[params().get('group')] ?? groupings.state;
    if (closed.delete(`${grouping.label}-${grouping.of(task)}`)) {
      keepClosed();
      draw();
    }
    if (!find('#new-task').open && rowOf(id)) stand(rowOf(id));
  },
  keys: [
    [
      'Move and select',
      [
        ['Next and previous task', ['down', 'up']],
        ['Open the task', 'enter'],
        ['Select', 'X'],
        ['Select the next one too', 'shift+down'],
        ['Select all', 'command+A'],
        ['Clear the selection', 'escape'],
      ],
    ],
    ['Change', letters.map(([, { label, keys }]) => [label, keys])],
    [
      'Find',
      [
        ['Search the list', '/'],
        ['Filter', 'F'],
        ['View', 'V'],
        ['List or board', 'B'],
      ],
    ],
    [
      'On the board',
      [
        ['The lane beside it', ['left', 'right']],
        ['Take the card along', ['shift+left', 'shift+right']],
      ],
    ],
  ],
});

onChange(draw);
draw();
