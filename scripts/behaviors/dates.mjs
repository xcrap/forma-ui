import { engine } from '../engine.mjs';
import { periods, today } from '../period-cases.mjs';
import { box, native, scene, sent, write } from './date-text.mjs';
import { mount } from './pickers.mjs';
import { inWebKit, plain } from './standards.mjs';

/*
  What happens around the text and the parts of a date: undo, a script that writes, a move to another
  place, the ways to write a period, and the way through the field with the Tab key.
*/

const trigger = (page) => page.locator('[data-part="calendar-trigger"]');
const undo = 'ControlOrMeta+z';
const redo = 'ControlOrMeta+Shift+z';

/** Takes back all that was typed. Each step shows something that was there on the way. */
async function takesBack({ page, expect }, text, seen) {
  const last = await text.inputValue();
  for (let steps = 0; (await text.inputValue()) && steps < 30; steps++) {
    await text.press(undo);
    expect(seen(await text.inputValue()), 'undo gave ' + (await text.inputValue())).toBe(true);
  }
  await expect(text).toHaveValue('');
  expect(Object.values(await sent(page)).join('')).toBe('');
  for (let steps = 0; (await text.inputValue()) !== last && steps < 30; steps++)
    await text.press(redo);
  await expect(text).toHaveValue(last);
}

async function undoesTyping(tools) {
  const { page, expect } = tools;
  for (const [kind, keys, shown] of [
    ['date-picker', '20260830', '2026-08-30'],
    ['time-picker', '1715', '17:15'],
    ['datetime-picker', '202608301715', '2026-08-30 17:15'],
  ]) {
    const ends = [['When', 'when']];
    await mount(tools, ...scene(kind, { root: 'data-format="iso"', props: 'format="iso"', ends }));
    const text = box(page, 'When');
    await text.pressSequentially(keys);
    await expect(text).toHaveValue(shown);
    await takesBack(tools, text, (value) => shown.startsWith(value));
  }
  // What the field tidies up is a step as well, wherever somebody goes next.
  for (const [root, props, keys, tidy] of [
    ['data-format="iso"', 'format="iso"', '2026/8/3', '2026-08-03'],
    ['data-typed', 'typed', '3 jun 2026', '3 Jun 2026'],
  ])
    for (const leave of [
      () => page.keyboard.press('Tab'),
      () => page.locator('body').click({ position: { x: 2, y: 2 } }),
    ]) {
      await mount(tools, ...scene('date-picker', { root, props, ends: [['When', 'when']] }));
      const text = box(page, 'When');
      await text.pressSequentially(keys);
      await leave();
      await expect(text).toHaveValue(tidy);
      await text.focus();
      await takesBack(tools, text, (value) => value === tidy || keys.startsWith(value));
    }
}

/** A script has more ways to change a date than `value`, and none of them sends an event. */
async function followsScripts(tools) {
  const { page, expect } = tools;
  const steps = [
    ['2026-06-08', (input) => (input.value = '2026-06-08')],
    ['2026-06-12', (input) => (input.valueAsDate = new Date('2026-06-12T00:00Z'))],
    ['2026-06-20', (input) => (input.valueAsNumber = Date.UTC(2026, 5, 20))],
    ['2026-06-21', (input) => input.stepUp()],
    ['2026-06-18', (input) => input.stepDown(3)],
  ];
  const day = ['Day', 'day', '2026-06-03'];
  const looks = {
    native: ['', ''],
    iso: ['data-format="iso"', 'format="iso"'],
    typed: ['data-typed', 'typed'],
    button: ['data-layout="button"', 'layout="button"'],
  };
  for (const [look, [root, props]] of Object.entries(looks)) {
    await mount(tools, ...scene('date-picker', { root, props, ends: [day] }));
    await page.locator('[aria-haspopup="dialog"]').click();
    const chosen = page.locator('[data-date][aria-pressed="true"]');
    await expect(chosen).toHaveAttribute('data-date', '2026-06-03');
    for (const [value, change] of steps) {
      await native(page, 'day').evaluate(change);
      await expect(chosen, look + ' after ' + change).toHaveAttribute('data-date', value);
      const written = Number(value.slice(-2)) + ' Jun 2026';
      if (look === 'iso') await expect(box(page, 'Day')).toHaveValue(value);
      if (look === 'typed') await expect(box(page, 'Day')).toHaveValue(written);
      if (look === 'button')
        await expect(page.locator('[data-part="trigger"] [data-part="value"]')).toHaveText(written);
    }
  }
}

/** A picker writes as the place does where it is, and not as the one that it came from. */
async function movesAlong({ page, expect }) {
  await page.evaluate(() => {
    document.body.innerHTML = `<main>
      <div id="from" data-format="iso"><div data-fui="date-picker" data-typed>
        <div data-part="fields"><div><label for="moves">Day</label>
          <input data-fui="input" type="date" id="moves" value="2026-06-03" /></div></div>
      </div></div>
      <div id="to" lang="pt-BR"></div><div id="last" lang="de"></div></main>`;
  });
  const text = page.locator('[data-part="date-text"]');
  const move = (id) =>
    page.evaluate(
      (id) =>
        document.getElementById(id).append(document.querySelector('[data-fui="date-picker"]')),
      id,
    );
  const wrote = (lang) =>
    page.evaluate(async (lang) => {
      const { daysText } = await import('/forma/src/advanced-forms/day-text.js');
      return daysText(['2026-06-03'], lang);
    }, lang);
  await expect(text).toHaveValue('2026-06-03');
  await move('to');
  await expect(text).toHaveValue(await wrote('pt-BR'));
  await move('last');
  await expect(text).toHaveValue(await wrote('de'));
  await move('from');
  await expect(text).toHaveValue('2026-06-03');
  await expect(trigger(page)).toHaveCount(1);
}

/** The usual ways to write a period in five languages, and what could mean two of them. */
async function readsPeriods({ page, expect }) {
  await page.clock.setFixedTime(today);
  const found = await page.evaluate(
    async (languages) => {
      const { readDays } = await import('/forma/src/advanced-forms/read-days.js');
      const root = document.body.appendChild(document.createElement('div'));
      root.dataset.fui = 'date-picker';
      root.innerHTML = '<input><input>';
      const read = (text) => readDays(root, [...root.children], text).days?.join(' ') ?? 'none';
      const answers = {};
      for (const [lang, texts] of languages) {
        root.lang = lang;
        answers[lang] = Object.fromEntries(texts.map((text) => [text, read(text)]));
      }
      // A page that wants "and" to stand for a period can still say so.
      root.lang = 'en-GB';
      root.dataset.joinWords = 'to, and';
      answers.own = read('3 and 10 June');
      root.remove();
      return answers;
    },
    Object.entries(periods).map(([lang, texts]) => [lang, Object.keys(texts)]),
  );
  expect(found).toEqual({ ...periods, own: '2026-06-03 2026-06-10' });
}

/** Firefox has a button inside the field that nobody sees. The Tab key passes it both ways. */
async function passesHiddenButton(tools) {
  const { page, expect } = tools;
  const ends = [
    ['From', 'from', '2026-06-03'],
    ['To', 'to', '2026-06-10'],
  ];
  await mount(tools, ...scene('date-picker', { ends }));
  const [from, to] = ['from', 'to'].map((id) => native(page, id));
  const tab = async (times) => {
    for (let time = 0; time < times; time++) {
      await page.keyboard.press('Tab');
      // The focus goes on after the key.
      await page.evaluate(() => new Promise((done) => setTimeout(done)));
    }
  };
  await from.focus();
  await tab(2);
  await expect(from).toBeFocused();
  await tab(1);
  await expect(to).toBeFocused();
  await tab(3);
  await expect(trigger(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-part="date-surface"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger(page)).toBeFocused();
  // Back in the field a key changes a part of the date, which it does not on the button.
  await page.keyboard.press('Shift+Tab');
  await expect(to).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(to).not.toHaveValue('2026-06-10');
  await expect(to).not.toHaveAttribute('style');
}

/** Safari tells of a typed date when its field is left: that is when a key goes on to the days. */
async function opensAfterTyping({ page, expect }) {
  const field = `<div data-part="fields"><div><label for="day">Day</label>
    <input data-fui="input" id="day" type="date" value="2026-11-25"></div></div>`;
  const run = async (tab, origin) => {
    for (const html of [
      `<div data-fui="date-picker">${field}</div>`,
      `<div data-fui="calendar">${field}<div data-part="month"></div></div>`,
    ]) {
      await plain(tab, html, { origin });
      const day = tab.locator('#day');
      await day.focus();
      // Not on the field, because that would focus it again, and Safari then tells of the date.
      await tab.keyboard.press('ArrowUp');
      await expect(day).not.toHaveValue('2026-11-25');
      await tab.keyboard.press('Space');
      await expect(tab.locator(`[data-date="${await day.inputValue()}"]`)).toBeFocused();
    }
  };
  await run(page);
  await inWebKit(page, run);
}

async function dates(tools) {
  const { page, mode } = tools;
  await page.evaluate(() => (document.documentElement.lang = 'en-GB'));
  await undoesTyping(tools);
  await followsScripts(tools);
  // Safari has a way of its own through the parts.
  if (engine !== 'webkit') await passesHiddenButton(tools);
  if (mode === 'React') return;
  await movesAlong(tools);
  await readsPeriods(tools);
  await opensAfterTyping(tools);
}

export const fixture = true;
export default { 'date-picker': dates };
