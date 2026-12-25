/* The inbox: every message is a question, and a question is answered with one key. */
import {
  answer,
  answerTo,
  historyOf,
  me,
  messages,
  people,
  taskOf,
  today,
  waiting,
} from '../data.js';
import {
  avatar,
  count,
  did,
  dayWords,
  fill,
  find,
  home,
  html,
  icon,
  onChange,
  stateMark,
  taskAt,
  whenWords,
} from '../norte.js';
import { setPage } from '../shell.js';

const list = find('#messages-list');
const pane = find('#message');
const person = (id) => people.find((one) => one.id === id);
const asked = () => new URLSearchParams(location.search).get('message');
const small = matchMedia('(width < 60rem)');
const finger = matchMedia('(pointer: coarse)');
const when = ({ day, at }) => (day === today ? at + ' AM' : dayWords(day));

/** The message that is open. On a wide screen there is one as long as something waits. */
const open = () =>
  messages.find(({ id }) => id === asked()) ?? (small.matches ? undefined : waiting()[0]);

let opened = asked();
function draw() {
  const now = open();
  const left = waiting().length;
  document.title = `${left ? `(${left}) ` : ''}Inbox · Norte`;
  find('#summary').textContent = left
    ? `${count(left, 'question')} ${left === 1 ? 'waits' : 'wait'} for you. One ${finger.matches ? 'tap' : 'key'} answers.`
    : 'Nothing waits for you.';
  for (const part of ['#inbox', '.head'])
    find(part).toggleAttribute('data-open', !!asked() && !!now);
  const held = document.activeElement?.closest?.('#messages-list a')?.dataset.id;
  fill(
    list,
    messages.map((message) => {
      const { id, from, line } = message;
      const said = answerTo(message);
      return html`<li>
        <a
          data-fui="item"
          data-appearance="ghost"
          href="?message=${id}"
          data-id="${id}"
          ${message === now && 'aria-current=true data-selected'}
          ${said && 'data-answered'}
        >
          <span data-part="leading">${avatar(person(from))}</span>
          <span data-part="content">
            <strong>${line}</strong>
            <small
              >${said ? html`${icon('check')} ${said.words ?? 'You wrote an answer'}` : person(from).name}</small
            >
          </span>
          <span data-part="trailing"
            >${when(message)}${
              !said &&
              html`<span data-fui="badge" data-dot data-tone="accent"
                ><span class="unseen">Waits for you</span></span
              >`
            }</span
          >
        </a>
      </li>`;
    }),
  );
  if (held) find(`a[data-id="${held}"]`, list)?.focus({ preventScroll: true });
  show(now);
  // On a small screen the message takes the place of the list, and the focus goes along.
  const before = opened;
  opened = asked();
  if (!small.matches || opened === before) return;
  (opened ? find('h2', pane) : find(`a[data-id="${before}"]`, list))?.focus();
}

let shown;
function show(message) {
  const said = message && answerTo(message);
  const task = message && taskOf(message.task);
  const key = JSON.stringify([message?.id, said, task]);
  // Someone may be writing here.
  if (shown === key) return;
  shown = key;
  if (!message)
    return fill(
      pane,
      html`<div data-fui="empty-state">
        <h2 data-part="title">Nothing waits for you</h2>
        <p data-part="description">Your answers stand under their tasks.</p>
        <div data-part="actions">
          <a data-fui="button" data-variant="secondary" href="${home}?person=${me}"
            >Go to my work</a
          >
        </div>
      </div>`,
    );
  const who = person(message.from);
  // What was said since, without the question itself and the answer above.
  const earlier = !task
    ? []
    : historyOf(task)
        .filter(
          ({ name, text }) => name === 'comment' && ![message.text, said?.says].includes(text),
        )
        .slice(-3)
        .reverse();
  fill(
    pane,
    html`<a class="back" data-fui="button" data-variant="ghost" data-size="sm" href="./"
        >${icon('chevron-left')}Inbox</a
      >
      <header>
        ${avatar(who)}
        <p><strong>${who.name}</strong><small>${who.role}</small></p>
        <time>${when(message)}</time>
      </header>
      <h2 tabindex="-1">${message.line}</h2>
      <p class="said">${message.text}</p>
      ${
        task &&
        html`<a class="about" href="${taskAt(task.id)}"
          >${stateMark(task.state, task.parts)}<span>${task.title}</span
          ><span class="number">${task.id}</span></a
        >`
      }
      ${
        said
          ? html`<div class="quote answered">
              ${avatar(person(me))}
              <p><strong>You</strong><span>${said.says}</span></p>
            </div>`
          : html`<div class="answers" role="group" aria-label="Your answer">
                ${message.answers.map(
                  ({ words }, at) =>
                    html`<button
                      type="button"
                      data-fui="button"
                      data-variant="secondary"
                      data-answer="${at}"
                      aria-keyshortcuts="${at + 1}"
                    >
                      ${words}<kbd data-fui="kbd" data-size="sm" data-appearance="soft"
                        >${at + 1}</kbd
                      >
                    </button>`,
                )}
              </div>
              <form data-fui="composer" data-inline data-submit-key="mod-enter">
                <label data-part="sr-label" for="answer">Your answer</label>
                <textarea
                  data-part="message"
                  id="answer"
                  name="answer"
                  rows="1"
                  data-max-rows="8"
                  placeholder="Or write to ${who.first}"
                  required
                ></textarea>
                <div data-part="actions">
                  <div data-part="trailing">
                    <button
                      type="submit"
                      data-part="icon-send"
                      data-fui="button"
                      data-size="sm"
                      aria-label="Send the answer"
                    >
                      ${icon('arrow-up')}
                    </button>
                  </div>
                </div>
              </form>`
      }
      ${
        earlier.length > 0 &&
        html`<section aria-labelledby="earlier">
          <h3 id="earlier">Said before about this task</h3>
          ${earlier.map(
            ({ by, at, text }) =>
              html`<div class="quote">
                ${avatar(person(by))}
                <p>
                  <strong>${by === me ? 'You' : person(by).first}</strong
                  ><small>${whenWords(at)}</small><span>${text}</span>
                </p>
              </div>`,
          )}
        </section>`
      }`,
  );
}

function go(id, { quiet } = {}) {
  history[quiet ? 'replaceState' : 'pushState'](null, '', id ? '?message=' + id : './');
  draw();
}
/** Answer the open message, and go on to the next one that waits. */
function reply(what) {
  const message = open();
  if (!message || answerTo(message)) return;
  const undo = answer(message, what);
  const next = waiting()[0];
  history.replaceState(null, '', next && !small.matches ? '?message=' + next.id : './');
  did(`${person(message.from).first} has your answer`, undo);
  // The keys go on from the list.
  (find('a[aria-current]', list) ?? find('#main')).focus({ preventScroll: true });
}
document.addEventListener('click', (event) => {
  const { target } = event;
  const at = target.closest('[data-answer]')?.dataset.answer;
  if (at !== undefined) return reply(open().answers[at]);
  const link = target.closest('#messages-list a, .back');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  go(link.dataset.id);
});
pane.addEventListener('fui:compose', (event) => {
  event.preventDefault();
  reply({ says: event.detail.text });
});
addEventListener('popstate', draw);
small.addEventListener('change', draw);

function step(by) {
  const at = messages.indexOf(open());
  const next = messages[Math.max(0, Math.min(messages.length - 1, at + by))];
  go(next.id, { quiet: true });
  find(`a[data-id="${next.id}"]`, list)?.focus({ preventScroll: true });
}
setPage({
  about: () => (open() ? [open().task] : []),
  act: {
    j: () => step(1),
    k: () => step(-1),
    1: () => reply(open()?.answers[0]),
    2: () => reply(open()?.answers[1]),
    r: () => find('#answer')?.focus(),
    o: () => open() && location.assign(taskAt(open().task)),
  },
  key({ key, target, metaKey, ctrlKey, altKey, shiftKey }) {
    if (metaKey || ctrlKey || altKey || shiftKey || pane.contains(target)) return;
    const by = { ArrowDown: 1, ArrowUp: -1 }[key];
    if (by) step(by);
    return !!by;
  },
  keys: [
    [
      'Read and answer',
      [
        ['Next and previous message', ['down', 'up']],
        ['First answer', '1'],
        ['Second answer', '2'],
        ['Write an answer', 'R'],
        ['Open the task', 'O'],
      ],
    ],
  ],
});
onChange(draw);
draw();
