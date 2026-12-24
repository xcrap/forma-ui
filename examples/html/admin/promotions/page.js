import { change, daysAgo, phaseOf, promotions } from '../data.js';
import {
  about,
  badge,
  count,
  day,
  fill,
  find,
  html,
  icon,
  isoDay,
  number,
  redraw,
  say,
} from '../admin.js';

const phases = {
  active: ['Active', 'success'],
  planned: ['Planned', 'info'],
  ended: ['Ended'],
  'used up': ['Used up', 'warning'],
  off: ['Off'],
};
const worth = ({ kind, value }) =>
  kind === 'percent'
    ? value + '% off'
    : kind === 'amount'
      ? about(value) + ' off'
      : 'Free shipping';
const back = (value) =>
  Math.round((new Date().setHours(0, 0, 0, 0) - new Date(value + 'T00:00').getTime()) / 864e5);

function show() {
  const active = promotions.filter((promotion) => phaseOf(promotion) === 'active').length;
  find('#summary').textContent = `${count(promotions.length, 'code')}, ${number(active)} active`;
  redraw(find('#promotions table'), () =>
    fill(
      find('#promotions tbody'),
      promotions.map((promotion) => {
        const { code, name, minimum, uses, limit, once, starts, ends, on } = promotion;
        const terms = [minimum > 0 && 'from ' + about(minimum), once && 'once per customer'];
        const phase = phaseOf(promotion);
        return html`<tr data-id="${code}" ${['ended', 'off'].includes(phase) && 'data-muted'}>
          <th scope="row">
            <button
              type="button"
              data-ui="button"
              data-appearance="frameless"
              data-part="row-link"
              data-edit
            >
              ${code}</button
            ><small>${name}</small>
          </th>
          <td>
            ${worth(promotion)}${terms.some(Boolean) && html`<small>${terms.filter(Boolean).join(', ')}</small>`}
          </td>
          <td>
            ${day(daysAgo(starts))}<small
              >${ends === null ? 'with no end' : 'to ' + day(daysAgo(ends))}</small
            >
          </td>
          <td>
            ${
              limit
                ? html`<div data-ui="meter" data-size="sm">
                      <meter
                        min="0"
                        max="${limit}"
                        value="${uses}"
                        aria-label="Used ${uses} of ${limit} times"
                      ></meter>
                    </div>
                    <small>${number(uses)} of ${number(limit)}</small>`
                : count(uses, 'time')
            }
          </td>
          <td>${badge(...phases[phase])}</td>
          <td>
            <input
              type="checkbox"
              switch
              role="switch"
              data-ui="switch"
              aria-label="${code} is on"
              ${on && 'checked'}
            />
          </td>
          <td data-part="actions">
            <div data-ui="dropdown">
              <button
                type="button"
                data-ui="button"
                data-variant="ghost"
                data-size="sm"
                data-icon-only
                data-indicator="none"
                popovertarget="menu-${code}"
                aria-haspopup="menu"
                aria-label="Actions for ${code}"
              >
                ${icon('ellipsis')}
              </button>
              <div
                id="menu-${code}"
                popover="auto"
                data-part="panel"
                role="menu"
                aria-label="Actions for ${code}"
              >
                <button type="button" role="menuitem" data-edit>${icon('pencil')} Edit</button>
                <button type="button" role="menuitem" data-copy>
                  ${icon('copy')} Copy the code
                </button>
                <a role="menuitem" href="../orders/?q=${code}">${icon('package')} Orders with it</a>
                <div role="separator"></div>
                <button type="button" role="menuitem" data-tone="danger" data-remove>
                  ${icon('trash-2')} Delete
                </button>
              </div>
            </div>
          </td>
        </tr>`;
      }),
    ),
  );
}
show();
function update(code, patch, message) {
  const undo = change('promotions', [code], patch);
  show();
  say(message, {
    undo() {
      undo();
      show();
    },
  });
}

const form = find('#promotion');
const { elements } = form;
let editing;
function kind() {
  const now = elements.kind.value;
  find('#value-field').hidden = now === 'shipping';
  elements.value.disabled = now === 'shipping';
  elements.value.max = now === 'percent' ? 100 : '';
  find('#value-unit').textContent = now === 'percent' ? '%' : '€';
}
function edit(promotion) {
  editing = promotion;
  form.reset();
  find('#editor-title').textContent = promotion ? promotion.code : 'New code';
  if (promotion) {
    for (const name of ['code', 'name', 'kind']) elements[name].value = promotion[name];
    for (const name of ['value', 'minimum', 'limit']) elements[name].value = promotion[name] || '';
  }
  elements.once.checked = !!promotion?.once;
  elements.code.readOnly = !!promotion;
  find('#draw').hidden = !!promotion;
  elements.first.value = isoDay(promotion ? daysAgo(promotion.starts) : Date.now());
  elements.last.value = promotion && promotion.ends !== null ? isoDay(daysAgo(promotion.ends)) : '';
  find('#when').dispatchEvent(new Event('ui:refresh'));
  kind();
  find('#editor').showModal();
}
form.addEventListener('change', kind);
elements.code.addEventListener(
  'input',
  () => (elements.code.value = elements.code.value.toUpperCase()),
);
find('#draw').addEventListener('click', () => {
  // Without the letters and digits that look like each other.
  const signs = 'ACDEFHJKMNPRTUVWXY3479';
  elements.code.value = Array.from(
    crypto.getRandomValues(new Uint8Array(8)),
    (n) => signs[n % signs.length],
  ).join('');
  elements.code.dispatchEvent(new Event('input', { bubbles: true }));
});
form.addEventListener('submit', (event) => {
  const data = Object.fromEntries(new FormData(form));
  if (!editing && promotions.some(({ code }) => code === data.code)) {
    event.preventDefault();
    elements.code.setCustomValidity('There is a code with this name already.');
    elements.code.reportValidity();
    elements.code.addEventListener('input', () => elements.code.setCustomValidity(''), {
      once: true,
    });
    return;
  }
  const next = {
    code: data.code,
    name: data.name,
    kind: data.kind,
    value: Number(data.value ?? 0),
    minimum: Number(data.minimum),
    limit: Number(data.limit),
    once: 'once' in data,
    starts: back(data.first),
    ends: data.last ? back(data.last) : null,
    uses: editing?.uses ?? 0,
    on: editing?.on ?? true,
  };
  update(data.code, next, data.code + (editing ? ' saved' : ' created'));
});
find('#new').addEventListener('click', () => edit());
find('#promotions').addEventListener('click', async ({ target }) => {
  const { edit: wants, copy, remove } = target.closest('button')?.dataset ?? {};
  const code = target.closest('tr')?.dataset.id;
  if (wants !== undefined) edit(promotions.find((promotion) => promotion.code === code));
  if (copy !== undefined) {
    await navigator.clipboard?.writeText(code);
    say('Copied ' + code);
  }
  if (remove !== undefined) update(code, null, code + ' deleted');
});
find('#promotions').addEventListener('change', ({ target }) => {
  if (!target.matches('[role="switch"]')) return;
  const { id: code } = target.closest('tr').dataset;
  update(code, { on: target.checked }, code + (target.checked ? ' is on' : ' is off'));
});
