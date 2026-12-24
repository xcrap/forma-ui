import { accounts, balance, cardPayments, cards, dayOf, editCard, me, payments } from '../data.js';
import { day, fill, find, home, html, money, row, say, shortDate } from '../saldo.js';

let shown =
  new URLSearchParams(location.search).get('card') === 'household' ? 'household' : 'everyday';
const cardOf = (id) => cards().find((card) => card.id === id);

/*
  The wallet. Both cards are always there: the one in use in front, the other behind it with its
  name in sight. The number is only in the page while it is shown.
*/
const secret = (number) => `•••• •••• •••• ${number.slice(-4)}`;
fill(
  find('#wallet'),
  cards().map(
    ({ id }) =>
      html`<article class="card" data-card="${id}" aria-label="${accounts[id].name} card">
        <p><span>Saldo</span> <span data-name></span></p>
        <p class="card-number"><bdi dir="ltr" data-number></bdi></p>
        <p>
          <span>${me.name}</span>
          <bdi dir="ltr" data-more></bdi>
        </p>
      </article>`,
  ),
);
let open = false;
function drawWallet() {
  for (const card of cards()) {
    const face = find(`[data-card="${card.id}"]`);
    const seen = open && card.id === shown;
    face.toggleAttribute('data-front', card.id === shown);
    face.toggleAttribute('data-frozen', Boolean(card.frozen));
    find('[data-name]', face).textContent = card.frozen
      ? `${accounts[card.id].name}, frozen`
      : accounts[card.id].name;
    find('[data-number]', face).textContent = seen ? card.number : secret(card.number);
    find('[data-more]', face).textContent = seen ? `${card.until}   Code ${card.code}` : card.until;
  }
}

/* What the card may do. Every change is kept at once and can be taken back. */
const limits = {
  shops: { name: 'In shops, a day', most: 3000, step: 50, use: 'shops' },
  online: { name: 'Online, a month', most: 3000, step: 50, use: 'online' },
  cash: { name: 'Cash, a day', most: 1000, step: 20, use: 'cash' },
};
const uses = {
  online: ['Online', 'Shops and subscriptions on the web'],
  abroad: ['Outside Europe', 'Payments and cash in other countries'],
  contactless: ['Without a code', 'Hold it near the reader, up to €50.00'],
  cash: ['Cash machines', 'Everywhere, without a fee'],
};
const whole = (euros) => money(euros * 100).replace('.00', '');
/** What was paid today with the card, and what it paid online since the first of the month. */
const webShops = new Set(['Regional Rail', 'Cinema Aurora', 'Studio Tavel', 'Casa Marea']);
function used(id) {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const total = (list) => list.reduce((all, { amount }) => all - amount, 0);
  const list = cardPayments(id);
  const onWeb = ({ name }) => webShops.has(name);
  return {
    shops: total(list.filter((one) => one.at >= dayOf(now) && !onWeb(one))),
    online: total(list.filter((one) => one.at >= first && onWeb(one))),
    cash: 0,
  };
}
function drawLimits(card) {
  const spent = used(card.id);
  fill(
    find('#limits'),
    Object.entries(limits).map(
      ([id, { name, most, step }]) =>
        html`<div>
          <div data-fui="slider">
            <label for="limit-${id}">${name}</label>
            <output for="limit-${id}" aria-live="off">${whole(card.limits[id])}</output>
            <input
              type="range"
              id="limit-${id}"
              name="${id}"
              min="0"
              max="${most}"
              step="${step}"
              value="${card.limits[id]}"
              aria-describedby="spent-${id}"
              ${id in card.uses && !card.uses[id] && html`disabled`}
            />
          </div>
          <small id="spent-${id}"
            >${
              id in card.uses && !card.uses[id]
                ? 'Turned off below'
                : `${money(spent[id])} used ${id === 'online' ? 'this month' : 'today'}`
            }</small
          >
        </div>`,
    ),
  );
}
function drawUses(card) {
  fill(
    find('#uses'),
    Object.entries(uses).map(
      ([id, [name, words]]) =>
        html`<label data-fui="settings-row">
          <span><strong>${name}</strong><small>${words}</small></span>
          <input
            switch
            type="checkbox"
            role="switch"
            data-fui="switch"
            name="${id}"
            ${card.uses[id] && html`checked`}
          />
        </label>`,
    ),
  );
}
function drawPaid(card) {
  const list = cardPayments(card.id).slice(0, 10);
  fill(
    find('#paid'),
    list.length
      ? html`<ul role="list">
          ${list.map((payment) => row({ ...payment, note: `${near(payment.at)}, ${lower(payment.note)}` }))}
        </ul>`
      : html`<p data-fui="text" data-tone="muted">Nothing was paid with this card yet.</p>`,
  );
  find('#all-paid').href = `${home}payments/?account=${card.id}`;
}
/** Today and yesterday by name, and the rest short: the note is what tells them apart. */
const near = (at) => (dayOf(Date.now()) - dayOf(at) < 1.5 * 864e5 ? day(at) : shortDate(at));
/** The note goes on after the day, unless it begins with a name. */
const lower = (note) =>
  /^(Ghent|Vitamin D)/.test(note) ? note : note[0].toLowerCase() + note.slice(1);

function drawWords(card) {
  find('#card-name').textContent = `${accounts[card.id].name} card`;
  find('#freeze').checked = Boolean(card.frozen);
  find('#card-pays').textContent =
    `Pays from ${accounts[card.id].name}, which has ${money(balance(card.id))}.`;
  find('#freeze-words').textContent = card.frozen
    ? 'Nobody can pay with it. Direct debits go on'
    : 'For when you cannot find it';
}
function draw({ slowly = true } = {}) {
  const card = cardOf(shown);
  drawWallet();
  drawWords(card);
  if (!slowly) return;
  drawLimits(card);
  drawUses(card);
  drawPaid(card);
}
draw();

/** Keep a change of this card, say it, and offer the way back. */
function change(fields, message) {
  const id = shown;
  const undo = editCard(id, fields);
  say(message, {
    undo: () => {
      undo();
      if (id === shown) draw();
      else drawWallet();
    },
  });
}

/* The other card comes to the front from the control, or from a press on the card itself. */
function turn(id) {
  if (id === shown) return;
  hide();
  shown = id;
  find(`#which [value="${id}"]`).checked = true;
  history.replaceState(null, '', id === 'everyday' ? location.pathname : `?card=${id}`);
  draw();
}
find('#which').addEventListener('change', ({ target }) => turn(target.value));
find('#wallet').addEventListener('click', ({ target }) => {
  const card = target.closest('[data-card]');
  if (card) turn(card.dataset.card);
});

find('#freeze').addEventListener('change', ({ target }) => {
  hide();
  const { name } = accounts[shown];
  change({ frozen: target.checked }, target.checked ? `${name} is frozen` : `${name} works again`);
  draw({ slowly: false });
});

/* The number, for ten seconds. */
let clock;
function hide() {
  clearInterval(clock);
  if (!open) return;
  open = false;
  find('#show').textContent = 'Show the number';
  find('#show').setAttribute('aria-pressed', 'false');
  find('#copy').hidden = true;
  find('#left').hidden = true;
  drawWallet();
}
find('#show').addEventListener('click', () => {
  if (open) return hide();
  open = true;
  const until = Date.now() + 10_000;
  const count = () => {
    const left = Math.ceil((until - Date.now()) / 1000);
    if (left <= 0) return hide();
    find('#left').textContent = `Hidden again in ${left} s`;
  };
  find('#show').textContent = 'Hide the number';
  find('#show').setAttribute('aria-pressed', 'true');
  find('#copy').hidden = false;
  find('#left').hidden = false;
  drawWallet();
  count();
  clearInterval(clock);
  clock = setInterval(count, 250);
});
find('#copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(cardOf(shown).number.replaceAll(' ', ''));
    say('Card number copied');
  } catch {
    say('This browser does not let the page copy. The number is on the card.');
  }
});
// Somebody else may be looking when the window comes back.
document.addEventListener('visibilitychange', () => document.hidden && hide());

find('#limits').addEventListener('fui:format', ({ detail }) => {
  detail.text = whole(detail.value);
});
find('#limits').addEventListener('change', ({ target }) => {
  const { name } = limits[target.name];
  change(
    { limits: { ...cardOf(shown).limits, [target.name]: target.valueAsNumber } },
    `${name}: ${whole(target.valueAsNumber)}`,
  );
});
find('#uses').addEventListener('change', ({ target }) => {
  const card = cardOf(shown);
  change(
    { uses: { ...card.uses, [target.name]: target.checked } },
    `${uses[target.name][0]} is ${target.checked ? 'on' : 'off'}`,
  );
  drawLimits(cardOf(shown));
});
