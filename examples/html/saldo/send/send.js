import { clearProblem, enhance, showProblem } from '../../../../packages/core/src/index.js';
import {
  accounts,
  balance,
  byYou,
  daysFrom,
  free,
  iso,
  payments,
  people,
  personOf,
  send,
} from '../data.js';
import {
  cents as centsOf,
  date,
  drawSearch,
  fill,
  find,
  home,
  html,
  money,
  onDay,
  say,
  tile,
  weekday,
} from '../saldo.js';

/*
  One question at a time. What has been answered stands above the question, and leads back to it.
  Each step is in the history, so Back goes to the step before.
*/
const order = ['who', 'amount', 'when', 'review', 'sent'];
const fresh = () => ({ from: 'everyday', on: 'today', note: '', amount: '' });
let answers = fresh();
const root = find('#steps');

const firstName = (name) => name.split(' ')[0];
const today = () => iso(Date.now());
/** The day it goes: undefined is now. */
const goesOn = () => {
  const { on, day } = answers;
  if (on === 'tomorrow') return +daysFrom(Date.now(), 1) + 7 * 36e5;
  if (on === 'day' && day && day > today()) return +new Date(`${day}T07:00`);
};
const dayWords = () => {
  const at = goesOn();
  if (!at) return 'today';
  return iso(at) === iso(daysFrom(Date.now(), 1)) ? 'tomorrow' : `on ${weekday(at)}`;
};

/* Account numbers. The two digits after the country are a check on all the others. */
const lengths = { AT: 20, BE: 16, CH: 21, DE: 22, DK: 18, ES: 24, FI: 18, FR: 27, GB: 22, IE: 22 };
Object.assign(lengths, { IT: 27, LU: 20, NL: 18, NO: 15, PL: 28, PT: 25, SE: 24, SI: 19 });
const countries = new Intl.DisplayNames('en-GB', { type: 'region' });
const looksLikeNumber = (text) => /^[a-z]{2}\s*\d/i.test(text.trim());
const inFours = (text) =>
  text
    .replace(/\s/g, '')
    .toUpperCase()
    .replace(/(.{4})(?=.)/g, '$1 ');
function checkNumber(text) {
  const plain = text.replace(/\s/g, '').toUpperCase();
  const country = plain.slice(0, 2);
  const length = lengths[country];
  if (!length) return { words: `Saldo cannot send to accounts that begin with ${country} yet.` };
  const place = countries.of(country);
  if (plain.length < length)
    return { open: true, words: `${place}. ${length - plain.length} more to go.` };
  if (plain.length > length)
    return {
      words: `A number from ${place} has ${length} letters and digits. This has ${plain.length}.`,
    };
  const digits = (plain.slice(4) + plain.slice(0, 4)).replace(/[A-Z]/g, (letter) =>
    String(letter.charCodeAt(0) - 55),
  );
  let rest = 0;
  for (const digit of digits) rest = (rest * 10 + Number(digit)) % 97;
  return rest === 1
    ? { good: true, words: `${place}. This number is complete.` }
    : { words: 'Two digits may have changed places. Compare it with the original.' };
}

/* The questions. */
const said = {
  who: () => answers.name && `To ${answers.name}`,
  amount: () => answers.amount && money(answers.amount),
};
const back = (steps) =>
  html`<nav class="answers" aria-label="Your answers">
    ${steps.map((step) => html`<a href="#${step}" data-go="${step}">${said[step]()}</a>`)}
  </nav>`;

const views = {
  who: () => html`
    <h1 class="title" data-fui="heading" id="question">Who is it for?</h1>
    <form novalidate class="step-form">
      <div data-fui="field">
        <div data-fui="input-group" data-size="lg" data-clearable id="who-group">
          <span data-fui="icon" data-icon="search" aria-hidden="true"></span
          ><input
            data-fui="input"
            id="who"
            name="who"
            autocomplete="off"
            autocapitalize="words"
            spellcheck="false"
            aria-label="Name or account number"
            aria-describedby="who-hint"
            placeholder="Name or account number"
            value="${answers.iban ?? ''}"
          />
        </div>
        <small data-part="hint" id="who-hint" role="status"></small>
      </div>
      <div id="known"></div>
    </form>
  `,
  amount: () => html`
    ${back(['who'])}
    <h1 class="title" data-fui="heading" id="question">How much?</h1>
    <form novalidate class="step-form">
      <div class="much" data-fui="field">
        <div data-fui="input-group" data-appearance="underline">
          <span>€</span
          ><input
            data-fui="input"
            id="much"
            name="amount"
            inputmode="decimal"
            autocomplete="off"
            aria-labelledby="question"
            aria-describedby="stays"
            placeholder="0"
            value="${answers.amount ? (answers.amount / 100).toFixed(2).replace('.00', '') : ''}"
          />
        </div>
      </div>
      <p class="from">
        <span data-fui="dropdown" id="from">
          <button
            type="button"
            data-fui="button"
            data-appearance="frameless"
            popovertarget="from-menu"
            aria-haspopup="menu"
          ></button>
          <span
            id="from-menu"
            popover="auto"
            data-part="panel"
            role="menu"
            aria-label="From which account"
          ></span>
        </span>
        <span id="stays" data-fui="text" data-tone="muted" role="status"></span>
      </p>
      <div class="step-end">
        <button type="submit" data-fui="button" data-size="lg">Continue</button>
      </div>
    </form>
  `,
  when: () => html`
    ${back(['who', 'amount'])}
    <h1 class="title" data-fui="heading" id="question">When, and what for?</h1>
    <form novalidate class="step-form">
      <fieldset data-fui="segmented" data-full-width id="on">
        <legend data-part="sr-label">When</legend>
        <div data-part="track">
          ${Object.entries({ today: 'Today', tomorrow: 'Tomorrow', day: 'Another day' }).map(
            ([value, name]) =>
              html`<label
                ><input
                  type="radio"
                  name="on"
                  value="${value}"
                  ${value === answers.on && html`checked`}
                /><span>${name}</span></label
              >`,
          )}
        </div>
      </fieldset>
      <div
        data-fui="date-picker"
        data-layout="button"
        data-label="On"
        id="day-field"
        ${answers.on !== 'day' && html`hidden`}
      >
        <div data-part="fields">
          <div>
            <label for="day">Day</label
            ><input
              data-fui="input"
              type="date"
              id="day"
              name="day"
              required
              min="${iso(daysFrom(Date.now(), 1))}"
              max="${iso(daysFrom(Date.now(), 365))}"
              value="${answers.day ?? iso(daysFrom(Date.now(), 7))}"
            />
          </div>
        </div>
      </div>
      <div data-fui="field">
        <label for="note">A line for ${firstName(answers.name)}</label>
        <input
          data-fui="input"
          id="note"
          name="note"
          maxlength="80"
          autocomplete="off"
          placeholder="Concert tickets"
          value="${answers.note}"
        />
      </div>
      <div class="step-end">
        <button type="submit" data-fui="button" data-size="lg">Continue</button>
      </div>
    </form>
  `,
  review: () => {
    const change = (step, text) => html`<a href="#${step}" data-go="${step}">${text}</a>`;
    return html`
      <h1 class="quiet" id="question" tabindex="-1">Check before it goes</h1>
      <p class="sentence" data-fui="heading">
        ${change('amount', money(answers.amount))} goes to ${change('who', answers.name)}
        ${change('when', dayWords())}, from
        ${change('amount', accounts[answers.from].name)}${
          answers.note ? html`, for ${change('when', `“${answers.note}”`)}` : ''
        }.
      </p>
      ${
        answers.iban &&
        html`<p data-fui="text" data-tone="muted">Account ${answers.iban}. ${before()}</p>`
      }
      <form novalidate class="step-form">
        <div class="step-end">
          <button type="submit" data-fui="button" data-size="lg">
            ${goesOn() ? 'Plan' : 'Send'} ${money(answers.amount)}
          </button>
        </div>
      </form>
    `;
  },
  sent: () => html`
    <h1 class="sentence" data-fui="heading" id="question" tabindex="-1">
      ${money(answers.amount)}
      ${goesOn() ? `goes to ${answers.name} ${dayWords()}.` : `is on its way to ${answers.name}.`}
    </h1>
    <p data-fui="text" data-tone="muted" id="after">
      ${
        goesOn()
          ? `Until then it stays in ${accounts[answers.from].name}, and you can stop it under Coming up on the overview.`
          : `${accounts[answers.from].name} has ${money(balance(answers.from))} now.`
      }
    </p>
    <div class="step-end">
      <a data-fui="button" data-size="lg" href="${home}">Done</a>
      <button
        type="button"
        data-fui="button"
        data-size="lg"
        data-variant="secondary"
        data-take-back
      >
        Take it back
      </button>
    </div>
  `,
};

/** Whether anything went to this number, which says more than a name does. */
function before() {
  const last = payments().find(({ iban, amount }) => iban === answers.iban && amount < 0);
  return last
    ? `You last sent something there ${onDay(last.at)}.`
    : 'You have not sent anything there before.';
}

let stop;
let step;
const addressOf = (step) => (step === 'who' ? location.pathname : `#${step}`);
function show(wanted, { push = true, replace = false } = {}) {
  let next = wanted;
  // A step needs the answers before it.
  if (next !== 'who' && !answers.name) next = 'who';
  else if (order.indexOf(next) > 1 && !answers.amount) next = 'amount';
  const backwards = order.indexOf(next) < order.indexOf(step);
  const first = !step;
  step = next;
  stop?.();
  fill(root, html`<section class="step" aria-labelledby="question">${views[step]()}</section>`);
  root.firstElementChild.toggleAttribute('data-backwards', backwards);
  root.firstElementChild.toggleAttribute('data-still', first);
  if (!first) stop = enhance(root);
  ready[step]?.();
  const address = addressOf(step);
  if (push && !first && !replace) history.pushState(null, '', address);
  else if (replace || next !== wanted || (first && location.hash))
    history.replaceState(null, '', address);
  if (!first) {
    scrollTo({ top: 0 });
    // A step begins at its first answer, among several at the chosen one, or else at its words.
    const answer = find('input:not([type="radio"]), input:checked', root);
    (answer ?? find('#question', root)).focus();
  }
}
addEventListener('popstate', () => {
  const wanted = location.hash.slice(1) || 'who';
  // "Skip to content" writes its own address, which is not the one of a step.
  if (!Object.hasOwn(views, wanted)) return history.replaceState(null, '', addressOf(step));
  // What was sent is sent, so Back from there begins again.
  if (step === 'sent') answers = fresh();
  show(wanted, { push: false });
});
root.addEventListener('click', (event) => {
  const to = event.target.closest('[data-go]');
  if (!to) return;
  event.preventDefault();
  show(to.dataset.go);
});

const ready = {
  who() {
    const field = find('#who');
    const draw = () => {
      const text = field.value.trim();
      const group = find('#who-group');
      clearProblem(field);
      delete group.dataset.tone;
      if (looksLikeNumber(text)) return drawNumber(text, group);
      find('#who-hint').textContent = '';
      const words = text.toLowerCase();
      const list = lately().filter(({ name }) => name.toLowerCase().includes(words));
      fill(
        find('#known'),
        list.length
          ? html`<ul role="list" class="faces">
              ${list.map((person) => {
                const [first, ...rest] = person.name.split(' ');
                return html`<li>
                  <a href="?to=${person.id}" data-person="${person.id}"
                    >${tile({ ...person, person: person.id })} <span>${first}</span>
                    <small>${rest.join(' ')}</small></a
                  >
                </li>`;
              })}
            </ul>`
          : html`<p data-fui="text" data-tone="muted">
              Nobody you know has that name. For somebody new, type the account number.
            </p>`,
      );
    };
    // Four by four, as on paper, without moving the caret of somebody who corrects the middle.
    field.addEventListener('input', () => {
      if (looksLikeNumber(field.value) && field.selectionStart === field.value.length)
        field.value = inFours(field.value);
      draw();
    });
    draw();
  },
  amount() {
    const field = find('#much');
    const names = () => {
      fill(
        find('#from-menu'),
        Object.entries(accounts).map(
          ([id, { name }]) =>
            html`<button
              type="button"
              role="menuitemradio"
              aria-checked="${String(id === answers.from)}"
              data-value="${id}"
            >
              ${name} <span data-part="trailing">${money(balance(id))}</span>
            </button>`,
        ),
      );
      find('#from > button').textContent = `From ${accounts[answers.from].name}`;
      const [holds, most] = [balance(answers.from), free(answers.from)];
      const value = centsOf(field.value) || 0;
      find('#stays').textContent =
        value > most
          ? `has ${money(most)}${most < holds ? ' without a goal' : ''}`
          : value
            ? `${money(holds - value)} stays there`
            : `${money(holds)} there now`;
    };
    field.addEventListener('input', () => {
      field.value = field.value.replace(/[^\d.,\s]/g, '').slice(0, 10);
      clearProblem(field);
      names();
    });
    find('#from').addEventListener('fui:dropdown-select', ({ detail }) => {
      answers.from = detail.value;
      names();
    });
    names();
  },
  when() {
    find('#on').addEventListener('change', ({ target }) => {
      find('#day-field').hidden = target.value !== 'day';
    });
  },
  sent() {
    find('[data-take-back]').addEventListener('click', () => {
      answers.undo();
      drawSearch();
      const { amount, name } = answers;
      say(`${money(amount)} came back from ${firstName(name)}`);
      show('review', { replace: true });
    });
  },
};

/** Who was paid last comes first. */
function lately() {
  const last = new Map();
  for (const { person, amount } of payments())
    if (person && amount < 0 && !last.has(person)) last.set(person, last.size);
  const place = ({ id }) => last.get(id) ?? people.length;
  return [...people].sort((one, other) => place(one) - place(other));
}
function drawNumber(text, group) {
  const { good, open, words } = checkNumber(text);
  if (good) group.dataset.tone = 'success';
  find('#who-hint').textContent = words;
  const known = find('#new-name');
  if (good && !known) {
    fill(
      find('#known'),
      html`<div data-fui="field">
          <label for="new-name">Name on the account</label>
          <input
            data-fui="input"
            data-size="lg"
            id="new-name"
            name="name"
            autocomplete="off"
            autocapitalize="words"
            value="${answers.iban ? answers.name : ''}"
          />
        </div>
        <div class="step-end">
          <button type="submit" data-fui="button" data-size="lg">Continue</button>
        </div>`,
    );
  } else if (!good) fill(find('#known'), '');
  return { good, open, words };
}
root.addEventListener('click', (event) => {
  const link = event.target.closest('[data-person]');
  if (!link || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  choose(link.dataset.person);
});
function choose(id, options) {
  const { name } = personOf(id);
  answers = { ...answers, person: id, name, iban: undefined };
  show('amount', options);
}

/* What each step asks for before it lets go. */
const leave = {
  who() {
    const field = find('#who');
    const text = field.value.trim();
    if (!looksLikeNumber(text)) {
      // Enter takes the only one left.
      const left = root.querySelectorAll('[data-person]');
      if (text && left.length === 1) return choose(left[0].dataset.person);
      return showProblem(field, { message: 'Choose a person, or type an account number.' });
    }
    const { good, open, words } = checkNumber(text);
    if (!good)
      return showProblem(field, { message: open ? `This number is too short. ${words}` : words });
    const name = find('#new-name').value.trim();
    if (!name) return showProblem(find('#new-name'), { message: 'Write the name of the owner.' });
    answers = { ...answers, person: undefined, name, iban: inFours(text) };
    show('amount');
  },
  amount() {
    const field = find('#much');
    const value = centsOf(field.value);
    const most = free(answers.from);
    const message = !value
      ? 'Write an amount, such as 25 or 12.50.'
      : value > most &&
        `That is ${money(value - most)} more than there is${answers.from === 'savings' ? ' without a goal' : ''}.`;
    if (message) return showProblem(field, { message });
    answers.amount = value;
    show('when');
  },
  when() {
    const { on, day, note } = find('form', root).elements;
    if (on.value === 'day' && !(day.value > today()))
      return showProblem(day, { message: `Choose a day after ${date(Date.now())}.` });
    answers = { ...answers, on: on.value, day: day.value, note: note.value.trim() };
    show('review');
  },
  review() {
    const { amount, person, name, iban, from, note } = answers;
    answers.undo = send({
      ...(person ? { person } : { name, iban }),
      note: note || byYou,
      amount: -amount,
      account: from,
      on: goesOn(),
    });
    drawSearch();
    // It takes the place of the review, so nobody goes back to a payment that has left.
    show('sent', { replace: true });
  },
};
root.addEventListener('submit', (event) => {
  event.preventDefault();
  leave[step]?.();
});

const asked = new URLSearchParams(location.search).get('to');
if (personOf(asked)) {
  answers = { ...answers, person: asked, name: personOf(asked).name };
  show('amount', { push: false });
} else show('who', { push: false });
