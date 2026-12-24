/*
  One task: its title and its text, which are edited where they stand, its parts, what happened to it
  and what it has. The sheet over the list and the page of a task are both made from this.
*/
import { composing } from '../../../packages/core/src/composing.js';
import { change, comment, historyOf, people, personOf, taskOf } from './data.js';
import * as data from './data.js';
import {
  avatar,
  did,
  draftOf,
  estimateWords,
  fields,
  fill,
  find,
  html,
  icon,
  keepDraft,
  labelMark,
  menu,
  priorityMark,
  shortDay,
  stateMark,
  textOf,
  valueWords,
  whenWords,
  written,
} from './norte.js';

const known = ['state', 'person', 'priority', 'labels', 'estimate', 'due', 'project', 'cycle'];
const person = (id) => people.find((one) => one.id === id);

/* What happened, in the words of the one who did it. */
const lower = (words) => words[0].toLowerCase() + words.slice(1);
const deeds = {
  written: () => 'wrote this task',
  part: ({ to }) => `finished “${to}”`,
  title: () => 'changed the title',
  labels: () => 'changed the labels',
  state: ({ to }) =>
    ({
      doing: 'started with it',
      done: 'finished it',
      next: 'put it up next',
      later: 'left it for later',
    })[to],
  person: ({ to, by }) =>
    !to ? 'took the name off' : to === by ? 'took it' : `gave it to ${person(to).first}`,
  priority: ({ to }) =>
    to ? `set the priority to ${lower(data.priorities[to])}` : 'took the priority off',
  estimate: ({ to }) => (to ? `expects ${estimateWords(to)}` : 'took the estimate off'),
  due: ({ to }) => (to ? `moved the date to ${shortDay(to)}` : 'took the date off'),
  cycle: ({ to }) => (to ? 'took it into this cycle' : 'left it for another cycle'),
  project: ({ to }) =>
    to ? `put it in “${data.projects[to].name}”` : 'took it out of its project',
};
function event(entry) {
  const who = person(entry.by);
  const name = entry.by === data.me ? 'You' : who.first;
  const time = html`<time datetime="${new Date(entry.at).toISOString()}"
    >${whenWords(entry.at)}</time
  >`;
  if (entry.name === 'comment')
    return html`<li data-comment>
      <span data-part="icon">${avatar(who)}</span>
      <strong>${name}</strong>${time}
      <p>${entry.text}</p>
    </li>`;
  return html`<li>
    <strong><b>${name}</b> ${deeds[entry.name](entry)}</strong>${time}
  </li>`;
}

/* What a task has, each with its menu. */
const faces = {
  state: (task) => stateMark(task.state, task.parts),
  person: (task) => avatar(personOf(task)),
  priority: (task) => priorityMark(task.priority),
};
function fact(name, task, id) {
  const { label } = fields[name];
  const words = valueWords(name, task);
  const nothing =
    name === 'cycle' ? !task.cycle : name === 'labels' ? !task.labels.length : !task[name];
  return html`<div>
    <dt>${label}</dt>
    <dd ${nothing && 'data-blank'}>
      ${menu(name, id, {
        words,
        reads: true,
        face:
          name === 'labels' && !nothing
            ? html`<span class="names"
                >${task.labels.map((one, at) => html`${at > 0 && html`<span class="unseen">, </span>`}${labelMark(one)}`)}</span
              >`
            : html`${faces[name] && html`<span class="mark" aria-hidden="true">${faces[name](task)}</span>`}<span
                  >${words}</span
                >`,
      })}
    </dd>
  </div>`;
}

const tools = [
  ['bold', 'Bold', 'bold', 'Meta+B Control+B'],
  ['italic', 'Italic', 'italic', 'Meta+I Control+I'],
  ['link', 'Link', 'link', 'Meta+K Control+K'],
  ['list', 'List', 'list', 'Shift+Meta+8 Control+Shift+8'],
  ['quote', 'Quote', 'quote', 'Shift+Meta+B Control+Shift+B'],
];

let made = 0;
export function taskView(root, { heading = 'h1' } = {}) {
  const name = 'task' + ++made;
  let id;
  /** Put markup into a place only when it says something new, so that what has the focus stays. */
  const last = new Map();
  function draw(selector, markup) {
    const text = textOf(markup);
    if (last.get(selector) === text) return;
    last.set(selector, text);
    const place = find(selector, root);
    const stops = () => [...place.querySelectorAll('a, button, input')];
    const at = stops().indexOf(document.activeElement);
    place.innerHTML = text;
    if (at >= 0) stops()[Math.min(at, stops().length - 1)]?.focus({ preventScroll: true });
  }

  function show(next) {
    id = next;
    last.clear();
    const task = taskOf(id);
    fill(
      root,
      html`<article class="task" aria-labelledby="${name}">
        <div class="story">
          ${heading === 'h1' ? html`<h1 class="unseen" id="${name}"></h1>` : html`<h2 class="unseen" id="${name}"></h2>`}
          <textarea
            data-fui="textarea"
            data-appearance="ghost"
            data-resize="auto"
            rows="1"
            class="title"
            aria-label="Title"
            enterkeyhint="done"
            spellcheck="false"
          ></textarea>
          <div data-fui="editor" data-toolbar="bubble" data-slash data-appearance="frameless">
            <div role="group" aria-label="Format the text" data-part="toolbar">
              ${tools.map(
                ([format, words, sign, keys]) =>
                  html`<button
                    type="button"
                    data-format="${format}"
                    aria-label="${words}"
                    aria-keyshortcuts="${keys}"
                  >
                    ${icon(sign)}
                  </button>`,
              )}
            </div>
            <div
              data-part="document"
              aria-label="Description"
              role="textbox"
              aria-multiline="true"
              contenteditable="true"
              data-placeholder="Add what the person who takes it has to know, or type / for a list"
            >
              ${written(task.text)}
            </div>
            <textarea data-part="value" name="text" hidden readonly></textarea>
          </div>
        </div>
        <dl class="facts"></dl>
        <section class="parts" aria-labelledby="${name}-parts">
          <header>
            ${heading === 'h1' ? html`<h2 id="${name}-parts">Parts</h2>` : html`<h3 id="${name}-parts">Parts</h3>`}
            <span class="much"></span>
          </header>
          <ul role="list"></ul>
          <form>
            ${icon('plus')}<input
              data-fui="input"
              data-appearance="ghost"
              data-size="sm"
              name="part"
              aria-label="Add a part"
              placeholder="Add a part"
              autocomplete="off"
            />
          </form>
        </section>
        <section class="activity" aria-labelledby="${name}-activity">
          ${heading === 'h1' ? html`<h2 id="${name}-activity">Activity</h2>` : html`<h3 id="${name}-activity">Activity</h3>`}
          <ol
            role="list"
            data-fui="timeline"
            data-size="sm"
            aria-labelledby="${name}-activity"
          ></ol>
          <form data-fui="composer" data-inline data-submit-key="mod-enter">
            <label data-part="sr-label" for="${name}-comment">Comment</label>
            <textarea
              data-part="message"
              id="${name}-comment"
              name="comment"
              rows="1"
              data-max-rows="8"
              placeholder="Write a comment"
              required
            ></textarea>
            <div data-part="actions">
              <div data-part="trailing">
                <button
                  type="submit"
                  data-part="icon-send"
                  data-fui="button"
                  data-size="sm"
                  aria-label="Send the comment"
                >
                  ${icon('arrow-up')}
                </button>
              </div>
            </div>
          </form>
        </section>
      </article>`,
    );
    find('.activity textarea', root).value = draftOf('comment-' + id) ?? '';
    refresh();
  }

  function refresh() {
    const task = taskOf(id);
    if (!task) return;
    const title = find('.title', root);
    find('#' + name, root).textContent = task.title;
    if (document.activeElement !== title && title.value !== task.title) {
      title.value = task.title;
      title.dispatchEvent(new Event('input', { bubbles: true }));
    }
    draw(
      '.facts',
      known.map((one) => fact(one, task, name)),
    );
    const ready = task.parts.filter(({ done }) => done).length;
    draw(
      '.much',
      task.parts.length > 0 &&
        html`${stateMark('doing', task.parts)} ${ready} of ${task.parts.length}`,
    );
    draw(
      '.parts ul',
      task.parts.map(
        ({ words, done }, at) =>
          html`<li ${done && 'data-done'}>
            <label
              ><input
                type="checkbox"
                data-fui="checkbox"
                data-at="${at}"
                ${done && 'checked'}
              /><span>${words}</span></label
            ><button
              type="button"
              data-fui="button"
              data-variant="ghost"
              data-size="sm"
              data-icon-only
              data-drop="${at}"
              aria-label="Take away ${words}"
            >
              ${icon('x')}
            </button>
          </li>`,
      ),
    );
    draw('.activity > ol', historyOf(task).map(event));
  }

  /* Changes. A title or a text counts once someone leaves it. */
  root.addEventListener('keydown', (event) => {
    const { target, key } = event;
    if (composing(event)) return;
    if (target.matches('.title') && (key === 'Enter' || key === 'Escape')) {
      event.preventDefault();
      if (key === 'Escape') target.value = taskOf(id).title;
      target.blur();
    }
  });
  function keepTitle() {
    const field = find('.title', root);
    const task = taskOf(id);
    if (!field || !task) return;
    const title = field.value.replace(/\s+/g, ' ').trim();
    if (!title) field.value = task.title;
    else if (title !== task.title) did('The title is changed', change([id], { title }));
  }
  root.addEventListener('focusout', ({ target }) => target.matches('.title') && keepTitle());
  let text;
  root.addEventListener('fui:editor-change', ({ target }) => {
    text = find('[data-part="value"]', target).value;
  });
  /** The text is kept when the focus goes, and before another task takes its place. */
  function leave() {
    const task = taskOf(id);
    if (text === undefined || !task) return;
    const next = text;
    text = undefined;
    if (next === task.text) return;
    did('The text is changed', change([id], { text: next }));
  }
  // Who closes the page has left the field as well.
  addEventListener('pagehide', () => {
    keepTitle();
    leave();
  });
  root.addEventListener('input', ({ target }) => {
    if (target.name === 'comment') keepDraft('comment-' + id, target.value);
  });
  root.addEventListener('focusout', ({ target, relatedTarget }) => {
    const editor = target.closest('[data-fui="editor"]');
    if (editor && !editor.contains(relatedTarget)) leave();
  });
  root.addEventListener('change', ({ target }) => {
    const at = target.dataset.at;
    if (at === undefined) return;
    const { parts } = taskOf(id);
    const part = parts[at];
    const next = parts.map((one) =>
      one === part ? { ...one, done: target.checked, day: target.checked ? data.today : '' } : one,
    );
    const left = next.filter(({ done }) => !done).length;
    did(
      !target.checked
        ? `“${part.words}” is open again`
        : left
          ? `One part done, ${left} to go`
          : 'All parts are done',
      change([id], { parts: next }),
    );
  });
  root.addEventListener('click', ({ target }) => {
    const at = target.closest('[data-drop]')?.dataset.drop;
    if (at === undefined) return;
    const { parts } = taskOf(id);
    did(
      `“${parts[at].words}” taken away`,
      change([id], { parts: parts.filter((one) => one !== parts[at]) }),
    );
  });
  root.addEventListener('submit', (event) => {
    const field = event.target.elements.part;
    if (!field) return;
    event.preventDefault();
    const words = field.value.trim();
    if (!words) return;
    field.value = '';
    did(
      'A part is added',
      change([id], { parts: [...taskOf(id).parts, { words, done: false, day: '' }] }),
    );
  });
  root.addEventListener('fui:compose', (event) => {
    event.preventDefault();
    const { text: words } = event.detail;
    event.target.reset();
    keepDraft('comment-' + id);
    did('Your comment is sent', comment(id, words));
  });
  return { show, refresh, leave };
}
