import { enhance } from '../../../../packages/core/src/index.js';
import {
  readAppearance,
  saveAppearance,
  watchAppearance,
} from '../../../../packages/core/src/theme.js';

const root = document.documentElement;
const find = (selector, scope = document) => scope.querySelector(selector);
const findAll = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const form = find('#order-form');
const fields = form.elements;
const euro = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' });
const money = (value) => euro.format(value).replace(/\.00$/, '');

/* Light or dark ------------------------------------------------------------------------------ */

const toggle = find('[data-theme-toggle]');
const prefersDark = matchMedia('(prefers-color-scheme: dark)');
function paintBrowser() {
  find('meta[name="theme-color"]').content = getComputedStyle(root).backgroundColor;
}
function applyAppearance(value) {
  root.dataset.theme = value;
  const dark = value === 'dark' || (value === 'system' && prefersDark.matches);
  toggle.dataset.showing = dark ? 'dark' : 'light';
  toggle.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
  paintBrowser();
}
applyAppearance(readAppearance());
watchAppearance(applyAppearance);
prefersDark.addEventListener('change', () => applyAppearance(readAppearance()));
toggle.addEventListener('click', () =>
  saveAppearance(toggle.dataset.showing === 'dark' ? 'light' : 'dark'),
);

/* The sheet: one paper and two inks for the page, the proof and the order --------------------- */

const parts = ['paper', 'ink', 'second'];
const sheet = {};
const radios = (part) => findAll(`[name="${part}"], [name="order-${part}"]`);

function showSheet() {
  for (const part of parts) {
    root.dataset[part] = sheet[part];
    for (const radio of radios(part)) {
      radio.checked = radio.value === sheet[part];
      if (radio.checked)
        for (const name of findAll(`[data-name="${part}"]`))
          name.textContent = radio.getAttribute('aria-label');
    }
  }
  paintBrowser();
}
/** The colors run into the new sheet. Arrow keys repeat, so for them it is just there. */
function useSheet(change, { roll = true } = {}) {
  Object.assign(sheet, change);
  root.toggleAttribute('data-rolling', roll);
  showSheet();
}
root.addEventListener('transitionend', (event) => event.target === root && paintBrowser());
for (const part of parts) {
  // A reload keeps the radios as they were, and they are the only record of the choice.
  sheet[part] = find(`[name="${part}"]:checked`).value;
  for (const radio of radios(part))
    radio.addEventListener('change', () =>
      useSheet({ [part]: radio.value }, { roll: !radio.matches(':focus-visible') }),
    );
}
showSheet();

/* Prints on the line -------------------------------------------------------------------------- */

const prints = find('.line');
for (const radio of findAll('[name="stock"]'))
  radio.addEventListener('change', () =>
    prints.toggleAttribute('data-yours', radio.value === 'yours'),
  );
prints.toggleAttribute('data-yours', find('[name="stock"]:checked').value === 'yours');

const catalog = new Map(
  findAll('[data-print]').map((link) => {
    const item = link.closest('li');
    const [paper, ink, second] = link.dataset.look.split(' ');
    return [
      link.dataset.print,
      {
        title: find('h3', item).textContent,
        price: Number(find('.price', item).textContent.slice(1)),
        look: { paper, ink, second },
        inks: /one ink/.test(find('.fine', item).textContent) ? 1 : 2,
        drawing: find('.sheet', item).getAttribute('aria-label'),
      },
    ];
  }),
);
for (const link of findAll('[data-print]'))
  link.addEventListener('click', () => {
    fields.what.value = link.dataset.print;
    fields.sheets.value = 1;
    if (!prints.hasAttribute('data-yours'))
      useSheet(catalog.get(link.dataset.print).look, { roll: false });
    update();
  });

/* Setting type -------------------------------------------------------------------------------- */

const letters = new Map(
  findAll('.type-case [data-letter]').map((path) => [
    path.dataset.letter,
    { id: path.id, width: Number(path.dataset.width) },
  ]),
);
const gap = 26;
const space = 230;
const margin = 30;
const measure = (line) =>
  [...line].reduce(
    (sum, letter) => sum + (letter === ' ' ? space : letters.get(letter).width + gap),
    -gap,
  );
/** Accents come apart from their letters on some keyboards, and quotes curl by themselves. */
const clean = (text) =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .split('\n')
    .map((line) => line.trim().replace(/\s+/g, ' '))
    .filter(Boolean);

/** Each line fills the width of the sheet, and the lines share its height. */
function compose(lines) {
  const set = lines.map((line) => {
    const tall = /[^acemnopqrsuvwxyzı.,\s-]/.test(line);
    const low = /[gjpqyç,]/.test(line);
    return { line, scale: 440 / measure(line), up: tall ? 770 : 508, down: low ? 240 : 6 };
  });
  const between = 22;
  const room = 640 - between * (set.length - 1);
  const wanted = set.reduce((sum, row) => sum + Math.min(row.scale, 0.62) * (row.up + row.down), 0);
  const stretch = Math.min(room / wanted, 1.9);
  let y = 700 - margin;
  for (const row of [...set].reverse()) {
    row.tall = Math.min(row.scale, 0.62) * stretch;
    row.base = y - row.down * row.tall;
    y = row.base - row.up * row.tall - between;
  }
  // What is left over goes above the words.
  return set;
}
/** The circle prints behind the words: high on a full sheet, on their middle when they are few. */
const radius = 168;
function placeSun(rows) {
  const top = rows[0].base - rows[0].up * rows[0].tall;
  const half = (700 - margin - top) / 2;
  // A short line is lower than the circle, so it is lifted until the circle keeps the margin.
  const lift = Math.max(0, radius - half);
  for (const row of rows) row.base -= lift;
  return `<circle cx="322" cy="${number(top - lift + Math.min(half, 196))}" r="${radius}"/>`;
}
const number = (value) => Number(value.toFixed(4));
function drawLine(row, sorts) {
  let x = 0;
  let marks = '';
  for (const letter of row.line) {
    if (letter === ' ') {
      x += space;
      continue;
    }
    const { id, width } = letters.get(letter);
    if (sorts)
      marks += `<rect class="sort" x="${x - gap / 2}" y="${-row.up - 20}" width="${width + gap}" height="${row.up + row.down + 40}" vector-effect="non-scaling-stroke"/>`;
    marks += `<use href="#${id}" x="${x}" class="face"/>`;
    x += width + gap;
  }
  return `<g transform="translate(${margin} ${number(row.base)}) scale(${number(row.scale)} ${number(row.tall)})">${marks}</g>`;
}

const proof = find('[data-proof]');
const forme = find('[data-forme]');
function drawProof(lines, what) {
  if (what !== 'own') {
    const art = `<use href="#poster-${what}"/>`;
    proof.innerHTML = art;
    forme.innerHTML = `<rect class="sort" width="500" height="700"/><g transform="translate(500) scale(-1 1)">${art}</g>`;
    proof.setAttribute('aria-label', catalog.get(what).drawing);
    return;
  }
  const rows = compose(lines);
  const extra = fields.extra.value;
  const second = extra === 'last' && rows.length > 1 ? rows.at(-1) : undefined;
  const sun = extra === 'sun' ? placeSun(rows) : '';
  const first = rows.filter((row) => row !== second);
  proof.innerHTML =
    `<g class="inks"><g class="k2">${sun}${second ? drawLine(second) : ''}</g>` +
    `<g class="k1">${first.map((row) => drawLine(row)).join('')}</g></g>`;
  forme.innerHTML = `<g transform="translate(500) scale(-1 1)">${rows
    .map((row) => `<g${row === second ? ' class="other"' : ''}>${drawLine(row, true)}</g>`)
    .join('')}</g>`;
  proof.setAttribute('aria-label', `The printed sheet reads: ${lines.join(', ')}`);
}

/* The order ----------------------------------------------------------------------------------- */

const make = 85;
const run = 60;
const steps = (id) =>
  findAll(`#${id} [data-from]`).map((row) => ({
    row,
    from: Number(row.dataset.from),
    label: row.cells[0].textContent,
    value: Number(row.dataset.each.match(/[\d.]+/)?.[0] ?? 0),
  }));
const ladders = { own: steps('own-prices'), print: steps('print-prices') };
const stepFor = (list, count) => list.findLast((step) => count >= step.from) ?? list[0];

/** What a count of sheets costs, before anything that is paid once. */
function sheetsCost(what, count) {
  if (what === 'own') return count * stepFor(ladders.own, count).value;
  return count * catalog.get(what).price * (1 - stepFor(ladders.print, count).value / 100);
}

function wordProblem(lines) {
  const text = lines.join('');
  if (!text) return '';
  if (/\d/.test(text)) return 'We have no figures. Write numbers in words.';
  const missing = [...text].find((letter) => letter !== ' ' && !letters.has(letter));
  if (missing) return `We have no ${missing} in the case. Leave it out.`;
  if (lines.length > 4) return 'The sheet holds four lines. Join two of them.';
  if (lines.some((line) => line.length > 18)) return 'A line holds 18 letters. Break it in two.';
  return '';
}

let shown;
function update() {
  const what = fields.what.value;
  const own = what === 'own';
  for (const part of findAll('[data-own]')) part.hidden = !own;
  fields.words.disabled = !own;
  const least = own ? 25 : 1;
  if (shown !== undefined && shown !== own && Number(fields.sheets.value) < least)
    fields.sheets.value = least;
  shown = own;
  fields.sheets.min = least;

  const lines = clean(fields.words.value);
  fields.words.setCustomValidity(own ? wordProblem(lines) : '');
  // The last good proof stays up while a word is being typed.
  if (!own || (lines.length && fields.words.validity.valid)) drawProof(lines, what);

  const count = Math.max(least, Math.min(500, Math.round(fields.sheets.valueAsNumber) || least));
  const list = own ? ladders.own : ladders.print;
  const step = stepFor(list, count);
  for (const [name, ladder] of Object.entries(ladders)) {
    const table = ladder[0].row.closest('table');
    table.toggleAttribute('data-current', (name === 'own') === own);
    for (const { row } of ladder) row.toggleAttribute('data-active', row === step.row);
  }

  const cost = sheetsCost(what, count);
  const next = list[list.indexOf(step) + 1];
  const better = next && sheetsCost(what, next.from) <= cost ? next : undefined;
  const advice = find('#sheets-advice');
  const words = better
    ? `${better.from} sheets cost ${money(sheetsCost(what, better.from))}. These ${count} cost ${money(cost)}.`
    : next
      ? `The price drops at ${next.from} sheets.`
      : 'This is our best price.';
  if (advice.dataset.words !== words) {
    advice.dataset.words = words;
    const line = document.createElement('span');
    line.textContent = words;
    advice.replaceChildren(line);
    if (better) {
      const take = document.createElement('button');
      take.type = 'button';
      take.dataset.ui = 'button';
      take.dataset.variant = 'secondary';
      take.dataset.size = 'sm';
      take.textContent = `Print ${better.from}`;
      take.addEventListener('click', () => {
        fields.sheets.value = better.from;
        fields.sheets.dispatchEvent(new Event('input', { bubbles: true }));
        fields.sheets.focus();
      });
      advice.append(take);
    }
  }

  const inks =
    own && fields.extra.value !== 'none' && !(fields.extra.value === 'last' && lines.length < 2);
  // A sheet with one ink leaves the second one on the shelf.
  const oneInk = own ? !inks : catalog.get(what).inks === 1;
  find('[name="order-second"]').closest('fieldset').disabled = oneInk;
  const bill = own
    ? [
        ['Setting the type', make],
        ...(inks ? [['Second ink, one more run', run]] : []),
        [`${count} sheets at ${money(step.value)}`, cost],
      ]
    : [[`${count} × ${catalog.get(what).title}${step.value ? `, ${step.value}% less` : ''}`, cost]];
  find('.bill tbody').replaceChildren(
    ...bill.map(([label, value]) => {
      const row = document.createElement('tr');
      const head = document.createElement('th');
      head.scope = 'row';
      head.textContent = label;
      const cell = document.createElement('td');
      cell.textContent = money(value);
      row.append(head, cell);
      return row;
    }),
  );
  fields.total.value = money(bill.reduce((sum, [, value]) => sum + value, 0));
  find('#noted').hidden = true;
}
form.addEventListener('input', update);
form.addEventListener('change', update);
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const noted = find('#noted');
  const what = fields.what.value;
  find('[data-part="body"]', noted).textContent =
    `${what === 'own' ? `“${clean(fields.words.value).join(' ')}”` : catalog.get(what).title}, ${fields.total.value}. ` +
    `A real workshop would now write to ${fields.mail.value}. This one is an example, so nothing was sent.`;
  noted.hidden = false;
  noted.focus();
});

update();
for (const part of findAll('[data-needs-js]')) part.hidden = false;
root.dataset.ready = '';
enhance();
