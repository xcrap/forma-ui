import { openForm } from './details.mjs';
import { checkWhole } from './finish.mjs';
import { mount } from './pickers.mjs';

/*
  Lists with a thousand rows. What takes the time is the look of the rows, so these checks count how
  many are made and how many are drawn, which is the same on a busy computer.
*/

const COUNT = 1000;
const chosen = 'v700';
const places = Array.from({ length: COUNT }, (_, index) => ({
  value: 'v' + index,
  label: `${index % 25 === 3 ? 'Grove' : 'Place'} ${index + 1}`,
  description: index % 5 ? undefined : 'By the sea',
  group: 'Coast ' + Math.floor(index / 100),
}));
const plain = places.map(({ value, label }) => ({ value, label }));
const few = places.slice(0, 20);

const rowsOf = '[role="option"], [data-part="choices"] label';
/** What the open list holds and draws, and where its active row stands. */
const look = (page) =>
  page.evaluate((rowsOf) => {
    const rows = [...document.querySelectorAll(rowsOf)].filter((row) => row.checkVisibility());
    const list = rows[0].closest(
      '[data-part="list"], [data-part="choices"], [data-part="actions"]',
    );
    const frame = list.getBoundingClientRect();
    const sees = (row) => {
      const box = row?.getBoundingClientRect();
      return Boolean(box?.height) && box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1;
    };
    const drawn = rows.filter((row) => row.checkVisibility({ contentVisibilityAuto: true }));
    const id = document.activeElement.getAttribute('aria-activedescendant');
    const active = id ? document.getElementById(id) : document.activeElement.closest('label');
    return {
      rows: rows.length,
      drawn: drawn.length,
      active: rows.indexOf(active) + 1,
      activeInView: sees(active),
      place: active && [active.ariaPosInSet, active.ariaSetSize].map(Number),
      inBoxes: Boolean(list.shadowRoot),
    };
  }, rowsOf);
/** Counts the rows that come into the page from now on. */
const countRows = (page) =>
  page.evaluate((rowsOf) => {
    window.madeRows = 0;
    window.rowCounter?.disconnect();
    window.rowCounter = new MutationObserver((records) => {
      for (const node of records.flatMap(({ addedNodes }) => [...addedNodes]))
        if (node.localName)
          window.madeRows += node.matches(rowsOf) ? 1 : node.querySelectorAll(rowsOf).length;
    });
    window.rowCounter.observe(document, { childList: true, subtree: true });
  }, rowsOf);
const madeRows = (page) => page.evaluate(() => window.madeRows);

/** A match in a name moves ahead of a match in a description, even with the same two options. */
async function checkSuggestions(tools) {
  const { page, mode, expect } = tools;
  await openForm(tools, {
    html: `<form><div data-fui="autocomplete" data-create><label for="island">Island</label>
      <input data-fui="input" id="island" list="islands"><datalist id="islands">
        <option value="P" label="Pico" data-group="Central" data-description="São Roque"></option>
        <option value="S" label="São Miguel" data-group="East" data-flag="PT" disabled></option>
      </datalist></div></form>`,
    jsx: `const [value, setValue] = useState('');
      const [other, change] = useState({ label: 'São Miguel', group: 'East', disabled: true });
      window.change = change;
      return <form><Forma.Autocomplete label="Island" value={value} onValueChange={setValue}
        onCreate={() => {}} suggestions={[
          { value: 'P', label: 'Pico', group: 'Central', description: 'São Roque' },
          { value: 'S', flag: 'PT', ...other }
        ]} /></form>;`,
  });
  const input = page.getByRole('combobox');
  const rows = page.getByRole('option');
  await input.click();
  await expect(rows.first()).toContainText('Pico');
  await input.fill('sa');
  await expect(rows.first()).toHaveAttribute('aria-disabled', 'true');
  await expect(rows.first().locator('mark')).toHaveText('Sã');
  await input.press('ArrowDown');
  await expect(rows.nth(1)).toHaveAttribute('aria-selected', 'true');
  await countRows(page);
  await input.press('o');
  expect(await madeRows(page)).toBe(0);
  await expect(input).not.toHaveAttribute('aria-activedescendant');
  await expect(rows.nth(1)).toHaveAttribute('aria-selected', 'false');
  await expect(rows.locator('mark')).toHaveText(['São']);
  await expect(rows.nth(1).locator('small')).toHaveText('São Roque');
  await expect(rows.last()).toHaveText('Add “sao”');
  const next = { label: 'São Jorge', group: 'Central', disabled: false };
  if (mode === 'React') await page.evaluate((next) => window.change(next), next);
  else
    await page.locator('option[value="S"]').evaluate((option, next) => {
      option.label = next.label;
      option.dataset.group = next.group;
      option.disabled = next.disabled;
    }, next);
  await expect(page.getByRole('group', { name: 'Central' }).getByRole('option')).toHaveCount(2);
  await expect(rows.first()).toContainText('São Jorge');
  await expect(rows.first().locator('[data-fui="flag"]')).toHaveCount(1);
  await input.press('ArrowDown');
  await input.press('Enter');
  await expect(input).toHaveValue('S');
  await input.click();
  await expect(page.locator('[role="option"][data-current]')).toContainText('São Jorge');
  await expect(rows.locator('mark')).toHaveCount(0);
  await expect(rows).toHaveCount(2);
}

/** Goes through the list in steps: the rows move by just as much, and the scroll bar stays. */
async function checkScrolls({ page, expect }) {
  const { jump, grows } = await page.evaluate(async (rowsOf) => {
    const rows = [...document.querySelectorAll(rowsOf)].filter((row) => row.checkVisibility());
    const list = rows[0].closest(
      '[data-part="list"], [data-part="choices"], [data-part="actions"]',
    );
    const drawn = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    list.scrollTop = 0;
    await drawn();
    const before = list.scrollHeight;
    let jump = 0;
    for (let step = 0; step < 40; step++) {
      const middle = list.getBoundingClientRect().top + list.clientHeight / 2;
      const row = rows.find((one) => one.getBoundingClientRect().bottom > middle);
      const from = row.getBoundingClientRect().top;
      list.scrollBy({ top: 190, behavior: 'instant' });
      await drawn();
      jump = Math.max(jump, Math.abs(from - row.getBoundingClientRect().top - 190));
    }
    return { jump, grows: Math.abs(list.scrollHeight - before) / before };
  }, rowsOf);
  expect(jump, 'the rows jump under the pointer').toBeLessThan(2);
  expect(grows, 'the scroll bar changes its size').toBeLessThan(0.005);
}

/** The few rows around the visible ones, and none of the others. */
const checkDrawn = async ({ page, expect }, rows = COUNT) => {
  await expect.poll(async () => (await look(page)).rows).toBe(rows);
  await expect.poll(async () => (await look(page)).drawn, 'rows that are drawn').toBeLessThan(150);
};
const checkActive = async ({ page, expect }, active, size = COUNT) =>
  expect
    .poll(async () => {
      const { active, activeInView, place } = await look(page);
      return { active, activeInView, place };
    })
    .toEqual({ active, activeInView: true, place: [active, size] });

const optionsOf = (options) => {
  const one = ({ value, label, description }) =>
    `<option value="${value}"${description ? ` data-description="${description}"` : ''}>${label}</option>`;
  return [...Map.groupBy(options, ({ group }) => group)]
    .map(([group, all]) => `<optgroup label="${group}">${all.map(one).join('')}</optgroup>`)
    .join('');
};
const mountSelect = (tools, options, value = options.at(-1).value) =>
  mount(
    tools,
    `<div data-fui="select-menu"><label for="place">Place</label>
      <select data-fui="select" id="place">${optionsOf(options).replace(
        `"${value}"`,
        `"${value}" selected`,
      )}</select></div>`,
    `<Forma.SelectMenu label="Place" defaultValue="${value}" options={${JSON.stringify(options)}} />`,
  );

export const fixture = true;
export default {
  async select(tools) {
    const { page, expect } = tools;
    await mountSelect(tools, places, chosen);
    const button = page.locator('[data-part="trigger"]');
    await button.waitFor();
    await countRows(page);
    await button.click();
    await checkDrawn(tools);
    expect(await madeRows(page)).toBe(COUNT);
    await checkActive(tools, 701);
    await checkScrolls(tools);
    await page.keyboard.press('Escape');
    await button.click();
    await checkActive(tools, 701);
    expect(await madeRows(page), 'the same rows again').toBe(COUNT);

    await page.keyboard.type('grove');
    await checkActive(tools, 1, COUNT / 25);
    await page.keyboard.press('ArrowUp');
    await checkActive(tools, COUNT / 25, COUNT / 25);
    await page.keyboard.press('Enter');
    await expect(button).toContainText('Grove 979');

    await mountSelect(tools, few);
    await button.click();
    await expect.poll(async () => (await look(page)).drawn).toBe(few.length);
    const { inBoxes, place } = await look(page);
    expect({ inBoxes, place }, 'a short list is as plain as it was').toEqual({
      inBoxes: false,
      place: [0, 0],
    });
  },
  async autocomplete(tools) {
    const { page, expect } = tools;
    await mount(
      tools,
      `<div data-fui="autocomplete"><label for="place">Place</label>
        <input data-fui="input" id="place" type="text" list="places" />
        <datalist id="places">${plain.map(({ label }) => `<option value="${label}"></option>`).join('')}</datalist></div>`,
      `<Forma.Autocomplete label="Place" suggestions={${JSON.stringify(plain.map(({ label }) => label))}} />`,
    );
    const input = page.getByRole('combobox');
    await input.waitFor();
    await countRows(page);
    await input.click();
    await checkDrawn(tools);
    expect(await madeRows(page), 'one press makes the rows once').toBe(COUNT);
    await checkScrolls(tools);
    await page.keyboard.press('ArrowUp');
    await checkActive(tools, COUNT);
    await input.fill('e');
    await expect(page.locator('[role="option"] mark')).toHaveCount(COUNT);
    await input.fill('');
    await expect(page.locator('[role="option"] mark')).toHaveCount(0);
    expect(await madeRows(page), 'only the marks changed').toBe(COUNT);
    await page.keyboard.press('ArrowUp');
    await checkActive(tools, COUNT);
    // The list stands at its end, and another search starts at its first match.
    await page.keyboard.type('grove');
    expect(await madeRows(page), 'the remaining letters keep the same matches').toBe(
      COUNT + COUNT / 25,
    );
    await expect(page.getByRole('option').first()).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('ArrowDown');
    await checkActive(tools, 1, COUNT / 25);
    await page.keyboard.press('Enter');
    await expect(input).toHaveValue('Grove 4');
    await checkSuggestions(tools);
  },
  async pillbox(tools) {
    const { page, expect } = tools;
    await mount(
      tools,
      `<fieldset data-fui="pillbox"><legend>Places</legend><details><summary>Choose places</summary>
        <div data-part="choices">${plain
          .map(
            ({ value, label }) =>
              `<label><input data-fui="checkbox" type="checkbox" value="${value}" />${label}</label>`,
          )
          .join('')}</div></details><div data-part="pills"></div></fieldset>`,
      `<Forma.Pillbox label="Places" summary="Choose places" options={${JSON.stringify(plain)}} />`,
    );
    await page.locator('summary').click();
    await checkDrawn(tools);
    await checkScrolls(tools);
    await page.getByRole('searchbox').focus();
    await page.keyboard.type('grove');
    await expect(page.locator('[data-part="choices"] label:visible').first()).toBeInViewport();
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await look(page)).activeInView).toBe(true);
    await page.keyboard.press('Space');
    await expect(page.locator('[data-part="pills"]')).toContainText('Grove 4');
    // The few that are left are not faded, as the long list was.
    await page.getByRole('searchbox').fill(plain.at(-1).label);
    await checkWhole(tools, page.locator('[data-part="choices"]'));
    // Rows that come later show as well.
    await page.keyboard.press('Escape');
    await page.locator('summary').click();
    await page
      .locator('[data-part="choices"]')
      .evaluate((list) =>
        list.insertAdjacentHTML(
          'afterbegin',
          '<label><input data-fui="checkbox" type="checkbox" value="new" />New place</label>',
        ),
      );
    await expect(page.getByText('New place')).toBeInViewport({ ratio: 1 });
  },
  async command(tools) {
    const { page, expect } = tools;
    await mount(
      tools,
      `<div data-fui="command"><div data-part="search">
        <input type="search" data-fui="input" aria-label="Find" /></div>
        <div data-part="actions"><div data-command-group>${plain
          .map(
            ({ value, label }) => `<button type="button" data-command="${value}">${label}</button>`,
          )
          .join('')}</div></div><p data-part="empty" hidden>Nothing found</p></div>`,
      `<Forma.CommandPalette inline label="Find" items={${JSON.stringify(plain)}} />`,
    );
    await page.getByLabel('Find').first().waitFor();
    await page.locator('[data-fui="command"] input').focus();
    await checkDrawn(tools);
    await checkScrolls(tools);
    await page.keyboard.press('ArrowUp');
    await checkActive(tools, COUNT);
    await page.keyboard.type('grove');
    await checkActive(tools, 1, COUNT / 25);
    const live = await page.evaluate(
      () => [...CSS.highlights.get('fui-command-match')].filter((it) => it instanceof Range).length,
    );
    expect(live, 'ranges that are checked with every node that leaves').toBe(0);
  },
};
