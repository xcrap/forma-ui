/*
  What is the same on every page and needs a script anyway: finding anything by its name, a new
  task, the list of keys, and the keys that work everywhere.
*/
import { add, taskOf, personOf } from './data.js';
import * as data from './data.js';
import {
  count,
  dayWords,
  did,
  fields,
  fill,
  find,
  fold,
  home,
  html,
  draftOf,
  icon,
  isTyping,
  keepDraft,
  menu,
  setAbout,
  setSubject,
  setTheme,
  stateMark,
  subject,
  taskAt,
  undoLast,
  choose,
} from './norte.js';

/** What a page adds: its keys, the tasks its commands are about, and where a new task belongs. */
const page = { act: {}, keys: [], about: () => [], from: () => ({}), added: () => {} };
export const setPage = (more) => Object.assign(page, more);

const cap = (name) => {
  const named = {
    up: 'Up arrow',
    down: 'Down arrow',
    left: 'Left arrow',
    right: 'Right arrow',
    enter: 'Enter',
    shift: 'Shift',
    command: 'Command',
    escape: 'Escape',
    backspace: 'Backspace',
  }[name];
  return named ? html`<kbd data-key="${name}">${named}</kbd>` : html`<kbd>${name}</kbd>`;
};
const caps = (keys) =>
  [keys]
    .flat()
    .map((one, at, all) =>
      one === 'then'
        ? ' then '
        : html`${at > 0 && one.includes('+') && all[at - 1] !== 'then' && ' or '}
            <kbd data-fui="kbd">${one.split('+').map(cap)}</kbd>`,
    );
/** Everything the keyboard does here, in groups of what it does and with which keys. */
const everywhere = [
  [
    'Everywhere',
    [
      ['Find anything', 'command+K'],
      ['New task', 'C'],
      ['Undo', 'command+Z'],
      ['The last message, and back', 'F6'],
      ['Hide or show the sidebar', '['],
      ['These keys', '?'],
    ],
  ],
  [
    'Go to',
    [
      ['Inbox', ['G', 'then', 'I']],
      ['Work', ['G', 'then', 'W']],
      ['Cycle', ['G', 'then', 'C']],
      ['Roadmap', ['G', 'then', 'R']],
    ],
  ],
];
const places = { i: 'inbox/', w: '', c: 'cycle/', r: 'roadmap/' };

const holder = document.createElement('template');
fill(
  holder,
  html`<dialog
      data-fui="dialog"
      id="new-task"
      aria-labelledby="new-title"
      style="--fui-dialog-width: 38rem; --fui-dialog-padding: 1.5rem"
    >
      <h2 id="new-title">New task</h2>
      <form novalidate>
        <input
          data-fui="input"
          data-appearance="ghost"
          data-size="lg"
          name="title"
          aria-label="Title"
          placeholder="What has to be done"
          autocomplete="off"
          autofocus
        />
        <textarea
          data-fui="textarea"
          data-appearance="ghost"
          data-resize="auto"
          name="text"
          rows="3"
          aria-label="Description"
          placeholder="Add what the person who takes it has to know"
        ></textarea>
        <div class="properties"></div>
        <footer>
          <label class="more"
            ><input type="checkbox" data-fui="switch" role="switch" name="more" /> Add
            another</label
          >
          <button type="button" data-fui="button" data-variant="ghost" data-throw-away>
            Cancel
          </button>
          <button type="submit" data-fui="button">Add task</button>
        </footer>
      </form>
    </dialog>
    <dialog
      data-fui="dialog"
      id="keys"
      closedby="any"
      aria-labelledby="keys-title"
      style="--fui-dialog-width: 44rem"
    >
      <h2 id="keys-title">Keyboard</h2>
      <label data-fui="settings-row"
        ><span
          ><strong>Single-letter shortcuts</strong
          ><small>Turn them off if you dictate, or press keys by accident.</small></span
        ><input type="checkbox" data-fui="switch" role="switch" name="letters"
      /></label>
      <div class="keys"></div>
      <button
        data-part="dismiss"
        aria-label="Close"
        autofocus
        data-dialog-close
        type="button"
        data-fui="button"
        data-variant="ghost"
      >
        ${icon('x')}
      </button>
    </dialog>
    <div data-fui="command" id="palette">
      <dialog closedby="any" id="palette-dialog" aria-label="Find anything" data-fui="dialog">
        <div data-part="search">
          <button
            type="button"
            hidden
            data-command-back
            aria-label="Back"
            data-size="sm"
            data-variant="ghost"
            data-icon-only
            data-fui="button"
          >
            ${icon('chevron-left')}
          </button>
          <input
            type="search"
            data-fui="input"
            aria-label="Find anything"
            placeholder="Find a task or something to do"
          />
          <button
            data-command-close
            aria-label="Esc, close"
            type="button"
            data-fui="button"
            data-size="sm"
            data-variant="ghost"
          >
            Esc
          </button>
        </div>
        <div data-part="actions"></div>
        <p data-part="empty" hidden>Nothing with that name</p>
      </dialog>
    </div>`,
);
find('#messages').before(holder.content);

/* The keys. Those without another key beside them can be turned off, and that is kept. */
const lettersKey = 'norte-letters';
let letters = true;
try {
  letters = localStorage.getItem(lettersKey) !== 'off';
} catch {
  // They are on.
}
const keysDialog = find('#keys');
const lettersSwitch = find('[name="letters"]', keysDialog);
lettersSwitch.checked = letters;
lettersSwitch.addEventListener('change', () => {
  letters = lettersSwitch.checked;
  try {
    localStorage.setItem(lettersKey, letters ? 'on' : 'off');
  } catch {
    // The choice holds for this page.
  }
});
export function showKeys() {
  fill(
    find('.keys', keysDialog),
    [...page.keys, ...everywhere].map(
      ([name, rows]) =>
        html`<section>
          <h3>${name}</h3>
          <dl data-fui="kbd-list">
            ${rows.map(
              ([words, keys]) =>
                html`<div>
                  <dt>${words}</dt>
                  <dd>${caps(keys)}</dd>
                </div>`,
            )}
          </dl>
        </section>`,
    ),
  );
  keysDialog.showModal();
}

/* A new task. */
const dialog = find('#new-task');
const form = find('form', dialog);
let draft;
const empty = {
  title: '',
  state: 'next',
  priority: 2,
  person: '',
  labels: [],
  estimate: 0,
  due: '',
  project: '',
};
const asked = ['state', 'priority', 'person', 'labels', 'estimate', 'due', 'project'];
fill(
  find('.properties', dialog),
  asked.map((name) => menu(name, 'new', { variant: 'secondary', draft: true, words: '' })),
);
function drawDraft() {
  for (const field of dialog.querySelectorAll('[data-draft]')) {
    const name = field.dataset.draft;
    const { label, choices: known, many } = fields[name];
    const value = draft[name];
    const picked = known().filter((one) =>
      many ? value.includes(one.value) : one.value === value,
    );
    const words = many
      ? picked.map((one) => one.words).join(', ')
      : name === 'due'
        ? dayWords(value)
        : picked[0]?.words;
    const button = find('button', field);
    const nothing = many ? !value.length : !value;
    button.setAttribute('aria-label', `${label}: ${nothing ? 'none' : words}`);
    fill(button, html`${name !== 'due' && picked[0]?.mark}<span>${nothing ? label : words}</span>`);
    button.toggleAttribute('data-blank', nothing);
  }
}
/** What was not finished the last time is still there. */
export function compose(more) {
  const { title = '', text = '', ...left } = draftOf('task') ?? {};
  draft = { ...empty, ...left, ...more };
  if (draft.state === 'done') draft.state = 'next';
  form.reset();
  form.elements.title.value = title;
  form.elements.text.value = text;
  drawDraft();
  dialog.showModal();
}
function keepTask() {
  const [title, text] = [form.elements.title.value, form.elements.text.value];
  keepDraft('task', (title.trim() || text.trim()) && { ...draft, title, text });
}
form.addEventListener('input', keepTask);
find('[data-throw-away]', dialog).addEventListener('click', () => {
  const left = draftOf('task');
  keepDraft('task');
  dialog.close();
  if (!left) return;
  did('The new task is thrown away', () => {
    keepDraft('task', left);
    compose();
  });
});
setAbout({
  draft: () => draft,
  give(choice) {
    const at = choice.indexOf(':');
    const [name, raw] = [choice.slice(0, at), choice.slice(at + 1)];
    const { many, read = String } = fields[name];
    const value = read(raw);
    draft[name] = !many
      ? value
      : draft[name].includes(value)
        ? draft[name].filter((one) => one !== value)
        : [...draft[name], value];
    drawDraft();
    keepTask();
  },
});
form.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    form.requestSubmit();
  }
});
const plainText = document.createElement('p');
const paragraph = (line) => {
  plainText.textContent = line;
  return `<p>${plainText.innerHTML}</p>`;
};
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const { title: field, text, more } = form.elements;
  const title = field.value.trim();
  if (!title) return field.focus();
  const { id, undo } = add({
    ...draft,
    title,
    text: text.value.trim().split(/\n+/).filter(Boolean).map(paragraph).join(''),
  });
  keepDraft('task');
  if (more.checked) {
    field.value = text.value = '';
    field.focus();
  } else dialog.close();
  did(`“${title}” is number ${id}`, undo);
  page.added(id, draft);
});
document.addEventListener('click', ({ target }) => {
  if (target.closest('[data-show-keys]')) showKeys();
  const fresh = target.closest('[data-new]');
  if (fresh) compose(page.from(fresh.dataset.new || undefined));
});

/* Everything by its name. */
const palette = find('#palette');
const leading = (mark) => mark && html`<span data-part="leading" aria-hidden="true">${mark}</span>`;
const hint = (keys) => keys && html`<kbd data-part="shortcut">${keys}</kbd>`;
const signs = {
  state: 'circle-check',
  person: 'user',
  priority: 'flag',
  labels: 'tag',
  estimate: 'clock',
  due: 'calendar',
  project: 'folder',
  cycle: 'refresh-cw',
};
export const signOf = (name) => icon(signs[name]);
function fillPalette() {
  const ids = page.about();
  const light = document.documentElement.dataset.theme === 'light';
  setSubject(ids);
  fill(
    find('[data-part="actions"]', palette),
    html`${
        ids.length > 0 &&
        html`<div data-command-group>
          <p data-part="group-title">
            ${ids.length > 1 ? count(ids.length, 'selected task') : taskOf(ids[0])?.title}
          </p>
          ${Object.entries(fields).map(
            ([name, { label, keys }]) =>
              html`<button type="button" data-command="field:${name}" data-opens="${name}">
                ${signOf(name)} Change ${label.toLowerCase()}${hint(keys)}
              </button>`,
          )}
        </div>`
      }
      ${Object.keys(fields).map(
        (name) =>
          html`<div data-page="${name}" data-command-group>
            <p data-part="group-title">${fields[name].label}</p>
            ${fields[name]
              .choices()
              .map(
                ({ value, words, mark, note }) =>
                  html`<button type="button" data-command="give:${name}:${value}">
                    ${leading(mark)}${words}${hint(note)}
                  </button>`,
              )}
          </div>`,
      )}
      <div data-command-group>
        <p data-part="group-title">Do</p>
        <button type="button" data-command="new">${icon('plus')} New task${hint('C')}</button>
        <button type="button" data-command="undo">
          ${icon('undo')} Undo the last change${hint('⌘Z')}
        </button>
        <button type="button" data-command="keys">${icon('command')} Keyboard${hint('?')}</button>
        <button type="button" data-command="theme" data-keywords="light dark theme">
          ${icon(light ? 'moon' : 'sun')} Change to ${light ? 'dark' : 'light'}
        </button>
      </div>
      <div data-command-group>
        <p data-part="group-title">Go to</p>
        ${[...document.querySelectorAll('#shell-menu [data-part="groups"] a')].map((link) => {
          const place = Object.entries(places).find(([, path]) => home + path === link.href);
          return html`<a data-command="go" href="${link.getAttribute('href')}"
            >${icon(find('[data-icon]', link).dataset.icon)}
            ${find('[data-part="label"]', link).textContent}${place && hint('G ' + place[0].toUpperCase())}</a
          >`;
        })}
      </div>
      <div data-command-group>
        <p data-part="group-title">Tasks</p>
        ${data.tasks.map(
          (task) =>
            html`<a
              data-command="open"
              data-keywords="${task.id} ${personOf(task)?.name ?? ''}"
              href="${taskAt(task.id)}"
              >${leading(stateMark(task.state, task.parts))}${task.title}${hint(task.id)}</a
            >`,
        )}
      </div>`,
  );
}
export const openPalette = () => {
  fillPalette();
  find('dialog', palette).showModal();
};
palette.addEventListener('fui:command', ({ detail: { value } }) => {
  if (value.startsWith('give:')) choose(subject(), value.slice(5));
  ({
    new: () => compose(),
    undo: undoLast,
    keys: showKeys,
    theme: () => setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'),
  })[value]?.();
});
find('#open-palette').addEventListener('click', openPalette);

/* The keys that work on every page. */
/** A menu or a panel is open. A hint is not in the way of a key. */
export const isOpen = () =>
  !!document.querySelector(':is([data-part="panel"], [data-part="surface"]):popover-open');
export const isBusy = () => !!document.querySelector('dialog:modal') || isOpen();
let going = 0;
document.addEventListener('keydown', (event) => {
  const { key, target } = event;
  if (event.defaultPrevented || event.isComposing) return;
  const command = event.metaKey || event.ctrlKey;
  const letter = key.toLowerCase();
  if (command && letter === 'k' && !document.querySelector('dialog:modal')) {
    // In the text of a task the same keys make a link, once something is selected.
    if (target.closest?.('[data-fui="editor"]') && !getSelection().isCollapsed) return;
    event.preventDefault();
    return openPalette();
  }
  if (isTyping(target) || (isBusy() && !page.inside?.(target))) return;
  if (command && letter === 'z' && !event.shiftKey) {
    event.preventDefault();
    return undoLast();
  }
  const isLetter = key.length === 1 && key !== ' ' && !command && !event.altKey;
  if (isLetter && !letters) return;
  if (page.key?.(event)) return event.preventDefault();
  if (command || event.altKey) return;
  if (going && Date.now() - going < 1500 && letter in places) {
    event.preventDefault();
    going = 0;
    return location.assign(home + places[letter]);
  }
  going = letter === 'g' ? Date.now() : 0;
  const run = { c: () => compose(), '[': fold, '?': showKeys, ...page.act }[letter];
  if (!run || (event.shiftKey && key !== '?')) return;
  event.preventDefault();
  run();
});
