import { engine } from '../engine.mjs';
import { mount } from './pickers.mjs';
import { mount as mountReact, said } from './react.mjs';
import { plain } from './standards.mjs';

/*
  A filter bar over a list that comes from a server, and controls of the page's own in it. What the
  bar asks for is the test, each time it asks.
*/

const select = (tag, close = '') =>
  `<${tag} data-fui="select" name="status" aria-label="Status"><option value="">All</option><option value="live">Live</option></${close || tag}>`;

/** Every request of the bar, as its count and its parameters. */
async function listen(page) {
  await page.evaluate(() => {
    window.asked = [];
    window.onlyThis?.abort();
    window.onlyThis = new AbortController();
    const { signal } = window.onlyThis;
    const note = (event) => {
      event.preventDefault();
      window.asked.push(event.detail.count + ' ' + event.detail.params);
    };
    window.addEventListener('fui:filter-change', note, { signal });
  });
  return () => page.evaluate(() => window.asked);
}
/** Longer than the pause after which a bar without "choices" asks. */
const pause = (page) => page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 600)));

/** With "choices" a page that loads anew does so only for a choice, and for a text with Enter. */
async function checkChoices(tools) {
  const { page, expect } = tools;
  await mount(
    tools,
    `<form method="get" data-fui="filter-bar" data-auto-submit="choices">
      <span data-fui="input-group" data-clearable><input data-fui="input" type="search" name="q" aria-label="Title"></span>
      <input data-fui="input" type="search" name="by" aria-label="Author">
      ${select('select')}
    </form>`,
    `<Forma.FilterBar autoSubmit="choices">
      <Forma.Input clearable type="search" name="q" aria-label="Title" />
      <Forma.Input type="search" name="by" aria-label="Author" />
      ${select('Forma.Select')}
    </Forma.FilterBar>`,
  );
  const asked = await listen(page);
  const title = page.getByRole('searchbox', { name: 'Title' });
  const author = page.getByRole('searchbox', { name: 'Author' });
  const status = page.getByRole('combobox', { name: 'Status' });
  await title.focus();
  await page.keyboard.type('map');
  await pause(page);
  expect(await asked(), 'nothing is asked while somebody types').toEqual([]);
  await author.focus();
  await pause(page);
  expect(await asked(), 'nor when they go on to the next field').toEqual([]);
  // The browser sends a form with two texts only when it has a button for that.
  await title.press('Enter');
  await expect.poll(asked).toEqual(['1 q=map']);
  await status.selectOption('live');
  await expect.poll(asked).toEqual(['1 q=map', '2 q=map&status=live']);
  // Its own button empties the field, and only that one.
  await page.getByRole('button', { name: /Clear/ }).click();
  await expect.poll(async () => (await asked()).slice(2)).toEqual(['1 status=live']);
  await expect(status).toHaveValue('live');
  await expect(title).toBeFocused();
  // So does the button that the browser draws. Firefox has none.
  if (engine === 'firefox') return;
  await author.fill('ana');
  await author.press('Enter');
  await expect.poll(async () => (await asked()).slice(3)).toEqual(['2 by=ana&status=live']);
  const { width, height } = await author.boundingBox();
  await author.evaluate((input) => (input.style.paddingInlineEnd = '0'));
  await author.click({ position: { x: width - 8, y: height / 2 } });
  await expect(author).toHaveValue('');
  await expect.poll(async () => (await asked()).slice(4)).toEqual(['1 status=live']);
}

/** A control of the page keeps its value in a hidden input. A token looks the same and stays. */
async function checkHidden(tools) {
  const { page, expect } = tools;
  const own = (name, value) =>
    `<input type="hidden" data-part="value" name="${name}" value="${value}" />`;
  const others = `<input type="hidden" name="token" value="t1" />
    <div data-fui="field"><input type="hidden" name="page" value="3" /></div>
    <label><input type="hidden" name="cover" value="0" /><input type="checkbox" name="cover" value="1" /> Cover</label>`;
  const clear = 'data-part="clear" hidden';
  const jsx = (html) => html.replaceAll(' value=', ' defaultValue=');
  await mount(
    tools,
    `<form method="get" data-fui="filter-bar" data-auto-submit>
      ${others}<span>Team ${own('team', 'north')}</span>
      <div data-fui="popover" data-part="more">
        <button type="button" popovertarget="more" data-fui="button">More <span data-part="count" hidden></span></button>
        <div id="more" popover="auto" role="group" aria-label="More" data-part="surface">
          ${own('desk', '')}<button data-fui="button">Apply</button>
        </div>
      </div>
      <button type="button" data-fui="button" ${clear}>Clear filters</button>
    </form>`,
    `<Forma.FilterBar autoSubmit>
      ${jsx(others)}<span>Team ${jsx(own('team', 'north'))}</span>
      <Forma.MoreFilters trigger="More">${jsx(own('desk', ''))}</Forma.MoreFilters>
      <Forma.Button ${clear}>Clear filters</Forma.Button>
    </Forma.FilterBar>`,
  );
  const asked = await listen(page);
  const field = (name) => page.locator(`input[type="hidden"][name="${name}"]`);
  const write = (name, value) =>
    field(name).evaluate((input, value) => (input.value = value), value);
  const button = page.getByRole('button', { name: 'Clear filters' });
  await page.evaluate(() => {
    window.told = [];
    for (const input of document.querySelectorAll('input[type="hidden"]'))
      input.addEventListener('fui:refresh', () => window.told.push(input.name));
  });
  const told = () => page.evaluate(() => window.told);
  await expect(button, 'the team is a filter in use').toBeVisible();
  await write('team', 'south');
  await expect.poll(asked).toEqual(['1 token=t1&page=3&cover=0&team=south']);

  // In the panel it waits for the button like all others, and goes back without it.
  const more = page.getByRole('button', { name: /^More/ });
  await more.click();
  await write('desk', 'photo');
  await expect(more.locator('[data-part="count"]')).toHaveText('1');
  await page.keyboard.press('Escape');
  await expect(field('desk')).toHaveValue('');
  await expect(more.locator('[data-part="count"]')).toBeHidden();
  expect(await told()).toEqual(['desk']);
  expect((await asked()).length).toBe(1);

  await button.click();
  await expect.poll(asked).toHaveLength(2);
  expect((await asked())[1]).toBe('0 token=t1&page=3&cover=0');
  await expect(field('team')).toHaveValue('');
  for (const [name, value] of [
    ['token', 't1'],
    ['page', '3'],
    ['cover', '0'],
  ])
    await expect(field(name), name + ' is not a filter').toHaveValue(value);
  expect(await told(), 'each control draws what the bar has written').toEqual([
    'desk',
    'team',
    'desk',
  ]);
  await expect(button).toBeHidden();
}

/** In React the value comes from a state, which hears of the empty bar from its params. */
async function checkState({ page, expect }) {
  const scene = await mountReact(
    { page },
    `const [team, setTeam] = useState('');
     return (
       <FilterBar autoSubmit="choices" onFilterChange={(event) => {
         event.preventDefault();
         said.push(String(event.detail.params));
         setTeam(event.detail.params.get('team') ?? '');
       }}>
         <Button type="button" onClick={() => setTeam('north')}>Team: {team || 'all'}</Button>
         <input type="hidden" data-part="value" name="team" value={team} />
         <Button data-part="clear" hidden>Clear filters</Button>
       </FilterBar>
     );`,
  );
  const team = scene.getByRole('button', { name: /^Team/ });
  await team.click();
  await expect.poll(() => said(page)).toEqual(['team=north']);
  await scene.getByRole('button', { name: 'Clear filters' }).click();
  await expect.poll(() => said(page)).toEqual(['team=north', '']);
  await expect(team).toHaveText('Team: all');
}

/** A typed period stands in the row like the other filters, and is as wide as its days. */
async function checkPeriod({ page, expect }) {
  const menu = (name) => `<div data-fui="select-menu" data-layout="inline" data-size="sm">
    <label for="${name}">${name}</label>
    <select id="${name}" name="${name}"><option value="">All</option><option>One</option></select></div>`;
  const day = (name) => `<div><label for="${name}">${name}</label>
    <input data-fui="input" type="date" id="${name}" name="${name}"></div>`;
  await plain(
    page,
    `<form data-fui="filter-bar" data-layout="toolbar">${menu('Status')}
     <div data-fui="date-picker" data-size="sm" data-typed data-label="Taken" data-format="iso">
     <div data-part="fields">${day('From')}${day('To')}</div></div>${menu('Album')}</form>`,
  );
  const field = page.getByRole('textbox', { name: 'Taken', exact: true });
  await expect(field).toHaveAttribute('placeholder', 'Taken');
  const middle = ({ y, height }) => y + height / 2;
  const beside = await page.locator('[data-part="trigger"]').first().boundingBox();
  expect(middle(await field.boundingBox())).toBeCloseTo(middle(beside), 0);
  await field.fill('2026-06-03 - 2026-07-10');
  await field.press('Tab');
  await expect(field).toHaveValue('2026-06-03 – 2026-07-10');
  for (const family of ['system-ui', 'monospace']) {
    await field.evaluate((input, face) => (input.closest('form').style.fontFamily = face), family);
    await expect(field).toHaveCSS('font-family', family);
    const room = await field.evaluate((element) => {
      const own = getComputedStyle(element);
      const pen = document.createElement('span');
      pen.style.cssText = 'position:absolute;white-space:pre';
      for (const name of ['fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric'])
        pen.style[name] = own[name];
      pen.textContent = element.value;
      document.body.append(pen);
      const [text, whole] = [pen, element].map((one) => one.getBoundingClientRect().width);
      pen.remove();
      return whole - text - parseFloat(own.paddingLeft) - parseFloat(own.paddingRight);
    });
    expect(room, 'the days fit').toBeGreaterThanOrEqual(0);
    expect(room, 'and there is not much more').toBeLessThan(40);
  }
}

export const fixture = true;
export default {
  async 'filter-bar'(tools) {
    await checkChoices(tools);
    await checkHidden(tools);
    if (tools.mode === 'React') await checkState(tools);
    // The last one: it opens a page of its own.
    else await checkPeriod(tools);
  },
};
