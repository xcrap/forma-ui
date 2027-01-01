import assert from 'node:assert/strict';
import { openDocument, runScene } from '../behavior-fixture.mjs';
import { inChromium } from '../engine.mjs';
import { patience } from '../patience.mjs';
import {
  clockOf,
  dayAfter,
  daysAround,
  lanesOf,
  minutesOf,
  opensWeek,
  seen,
  weekOf,
  weekText,
} from '../../packages/core/src/rich/week-layout.js';
import { silent } from './standards.mjs';

/*
  A week of events. In both modes `app.log` has what the page was asked and told, and with
  `app.refuse` it says no to everything. An hour is 48 pixels tall, from eight to six.
*/
const week = {
  '2027-03-08': [['start', '09:00', '10:00', 2, 'Week start']],
  '2027-03-09': [
    ['call', '10:00', '11:00', 2, 'Printer call'],
    ['pictures', '14:00', '16:30', 1, 'Choose pictures'],
    ['post', '15:00', '16:00', 3, 'Post office'],
  ],
  '2027-03-10': [
    ['ines', '14:00', '14:15', 2, 'Call Ines'],
    ['lunch', '12:30', '13:30', 3, 'Lunch', 'locked'],
  ],
  '2027-03-11': [],
  '2027-03-12': [['odd', '09:20', '10:05', 1, 'Odd times']],
  '2027-03-13': [],
  '2027-03-14': [],
};
const kinds = ['On my own', 'Together', 'Private'];
const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const control = (part, name, text = '') =>
  `<button type="button" data-fui="button" data-part="${part}" aria-label="${name}">${text}</button>`;
const markup = ({ more = '', box = 'button', days = week } = {}) => `
  <section id="week" data-fui="week-planner" aria-label="Week" data-week-start="monday"
    data-from="08:00" data-to="18:00" data-now="2027-03-10T11:20" ${more}>
    <header data-part="header"><h2 data-part="title">March 8 – 14</h2><div data-part="controls">
      ${control('today', 'Today', 'Today')}${control('previous', 'Earlier')}${control('next', 'Later')}${control('add', 'New event')}</div></header>
    <div data-part="columns">${Object.entries(days)
      .map(
        ([date, list], at) =>
          `<section data-date="${date}"><h3>${names[(at + 1) % 7]} <b>${Number(date.slice(8))}</b></h3><ul role="list">${list
            .map(
              ([id, start, end, kind, name, locked]) =>
                `<li data-event="${id}" data-start="${start}" data-end="${end}" data-kind="${kind}"${locked ? ' data-locked' : ''}><${box}${box === 'button' ? ' type="button"' : ''}>${name}</${box}></li>`,
            )
            .join('')}</ul></section>`,
      )
      .join('')}</div>
    <ul role="list" data-part="kinds" aria-label="Kind">${kinds.map((name, at) => `<li data-kind="${at + 1}">${name}</li>`).join('')}</ul>
  </section>`;
const eventsOf = (days) =>
  Object.entries(days).flatMap(([day, list]) =>
    list.map(([id, start, end, kind, name, locked]) => ({
      id,
      day,
      start,
      end,
      kind,
      name,
      locked: Boolean(locked),
      own: id + '!',
    })),
  );
const events = eventsOf(week);

const listen = () => {
  window.app = { log: [], refuse: false };
  for (const name of ['before-events-change', 'events-change', 'event-open', 'days-change'])
    document.addEventListener('fui:' + name, (event) => {
      const { type, id, day, column, start, end, first, last } = event.detail;
      // React answers in place of the page, so there is no second answer to what it has refused.
      if (name === 'before-events-change' && app.refuse) event.preventDefault();
      app.log.push(
        [name, type, id?.replace(/^event-\w+/, 'new'), day ?? column, start, end, first, last]
          .filter(Boolean)
          .join(' '),
      );
    });
};

async function open(
  { page, mode, origin, expect },
  { motion = 'reduce', width = '52rem', dir = 'ltr', size = '100%', props = '', ...rest } = {},
) {
  await page.emulateMedia({ reducedMotion: motion });
  await openDocument(
    page,
    `<!doctype html><html lang="en" dir="${dir}" data-fui="page" style="font-size: ${size}"><title>Scene</title>
      <meta name="viewport" content="width=device-width" /><link rel="icon" href="data:," />
      <link rel="stylesheet" href="/forma/styles/index.css" />
      <main style="box-sizing: border-box; inline-size: min(100%, ${width}); padding: 1rem">${mode === 'HTML' ? markup(rest) : ''}</main>
      ${mode === 'HTML' ? '<div data-fui="toast-region"></div>' : ''}`,
    { origin: page.url() === 'about:blank' ? origin : undefined },
  );
  await page.evaluate(listen);
  await runScene(
    page,
    mode,
    mode === 'HTML'
      ? `import { enhance } from 'formafui'; window.stopAll = enhance();`
      : `import { StrictMode, useEffect, useState } from 'react';
         import { createRoot } from 'react-dom/client';
         import { ToastRegion, WeekPlanner } from 'formafui/react';
         function Scene() {
           const [events, setEvents] = useState(${JSON.stringify(rest.days ? eventsOf(rest.days) : events)});
           useEffect(() => void (app.set = setEvents, app.events = events));
           return <WeekPlanner id="week" label="Week" day="2027-03-10" now="2027-03-10T11:20"
             weekStartsOn="monday" kinds={${JSON.stringify(kinds)}} events={events}
             onEventsChange={(next, change) => {
               app.last = change;
               if (!app.refuse) setEvents(next);
             }} ${props} />;
         }
         createRoot(document.querySelector('main')).render(<StrictMode><Scene /><ToastRegion /></StrictMode>);`,
  );
  const root = page.locator('#week');
  await expect(root).toHaveAttribute('data-ready', '');
  const event = (id) => root.locator(`li[data-event="${id}"]:not([data-gone])`);
  const box = (id) =>
    event(id).evaluate((li) => {
      const { x, y, width, height } = li.getBoundingClientRect();
      return { x, y, width, height };
    });
  /** What was heard since the last time. */
  const heard = async (...expected) => {
    await expect.poll(() => page.evaluate(() => app.log), { timeout: patience }).toEqual(expected);
    await page.evaluate(() => (app.log = []));
  };
  await page.evaluate(() => (app.log = []));
  return { root, event, box, heard, button: (id) => event(id).locator('> button') };
}
const both = (words) => ['before-events-change ' + words, 'events-change ' + words];

/** The days and the places, without a page. */
function checkTimes() {
  const at = (...times) => times.map(([start, end]) => ({ start, end }));
  const places = (...times) => lanesOf(at(...times)).map(({ lane, wide }) => [lane, wide]);
  assert.deepEqual(places([0, 60], [60, 120]), [
    [0, 1],
    [0, 1],
  ]);
  assert.deepEqual(places([0, 60], [30, 90]), [
    [0, 0.5],
    [0.5, 0.5],
  ]);
  // The third one begins when the first one ends, and the last one has the day for itself.
  assert.deepEqual(places([0, 60], [30, 90], [60, 120], [200, 230]), [
    [0, 0.5],
    [0.5, 0.5],
    [0, 0.5],
    [0, 1],
  ]);
  // One with nobody beside it for its whole time takes what is left.
  const [, , , wide] = places([0, 300], [0, 60], [0, 60], [60, 120]);
  assert.deepEqual(
    wide.map((share) => Math.round(share * 3)),
    [1, 2],
  );
  // The order on the page makes no difference to where they stand.
  assert.deepEqual(places([30, 90], [0, 60]), [
    [0.5, 0.5],
    [0, 0.5],
  ]);
  const hours = { from: 480, to: 1080 };
  assert.deepEqual(seen({ start: 840, end: 855 }, hours), { start: 840, end: 870 });
  assert.deepEqual(seen({ start: 300, end: 400 }, hours), { start: 480, end: 510 });
  assert.deepEqual(seen({ start: 1200, end: 1300 }, hours), { start: 1050, end: 1080 });
  // The clocks change on 28 March and on 31 October, and a day is a day.
  for (const day of ['2027-03-27', '2027-10-30', '2027-12-31', '2028-02-28']) {
    const next = dayAfter(day, 1);
    assert.equal(dayAfter(next, -1), day);
    assert.equal(daysAround(next, 7, { firstDay: 1, weekend: [6, 0] }).length, 7);
  }
  assert.equal(dayAfter('2027-03-27', 1), '2027-03-28');
  assert.equal(dayAfter('2028-02-28', 1), '2028-02-29');
  assert.deepEqual(daysAround('2027-03-28', 5, { firstDay: 1, weekend: [6, 0] }), [
    '2027-03-22',
    '2027-03-23',
    '2027-03-24',
    '2027-03-25',
    '2027-03-26',
  ]);
  // Five days without a day of rest, which is also the day that opens the week in America.
  const weeks = { 'en-US': ['08', 1], 'en-IN': ['08', 1], 'ar-EG': ['07', 0], de: ['08', 1] };
  for (const [locale, [first, weekday]] of Object.entries(weeks)) {
    const days = daysAround('2027-03-10', 5, weekOf(locale));
    assert.equal(days.length, 5, locale);
    assert.equal(days[0], '2027-03-' + first);
    assert.deepEqual(
      days.filter((day) => opensWeek(day, 5, weekOf(locale))),
      [days[0]],
    );
    assert.equal(opensWeek(days[0], 7, { firstDay: weekday, weekend: [6, 0] }), true);
  }
  for (const time of ['00:00', '09:05', '23:59', '24:00'])
    assert.equal(clockOf(minutesOf(time)), time);
  // One that goes past midnight keeps its length on the clock.
  assert.equal(clockOf(minutesOf('10:00') + minutesOf('02:00') - minutesOf('22:00')), '14:00');
  const write = (...about) => {
    const text = weekText(...about);
    return [text.time(540), text.time(1110), text.span({ start: 540, end: 630 }).join(' ')].map(
      (words) => words.replaceAll('\u00a0', ' '),
    );
  };
  assert.deepEqual(write('en-US'), ['9 AM', '6:30 PM', '9 – 10:30 AM']);
  assert.deepEqual(write('en-US', 24), ['9:00', '18:30', '9:00 – 10:30']);
  assert.deepEqual(write('de'), ['9:00', '18:30', '9:00 – 10:30']);
  const span = (start, end, ...about) =>
    weekText(...about)
      .span({ start: minutesOf(start), end: minutesOf(end) })
      .join(' ')
      .replaceAll('\u00a0', ' ');
  // Midnight is not the evening, and some languages say the half of the day first.
  assert.equal(span('23:00', '24:00', 'en-US'), '11 PM – 12 AM');
  assert.equal(span('13:00', '24:00', 'en-US'), '1 PM – 12 AM');
  assert.equal(span('13:00', '14:30', 'en-US'), '1 – 2:30 PM');
  assert.equal(span('09:00', '10:30', 'ko'), '오전 9 – 10:30');
  assert.equal(weekText('ja').range('2027-03-08', '2027-03-14'), '3月8日 – 3月14日');
  assert.equal(weekText('en-US').range('2027-03-08', '2027-03-14'), 'March 8 – 14');
  assert.equal(weekText('en-US').range('2027-02-27', '2027-03-01', true), 'Feb 27 – Mar 1');
  assert.equal(weekText('en-US').range('2026-12-31', '2027-01-02', true), 'Dec 31 – Jan 2');
  assert.equal(weekOf('en-US').firstDay, 0);
  assert.equal(weekOf('pt-PT').firstDay === 0 || weekOf('pt-PT').firstDay === 1, true);
}

/** An event stands where its hours are, and its words are there for everybody. */
async function checkPlaces(tools) {
  const { page, expect } = tools;
  const { root, event, box, button } = await open(tools);
  const hour = (name) =>
    root
      .locator('[data-part="hours"] > li')
      .filter({ hasText: new RegExp('^' + name + '$') })
      .evaluate((li) => li.getBoundingClientRect().y);
  const start = await box('start');
  expect(Math.abs(start.y - 1 - (await hour('9 AM')))).toBeLessThan(0.6);
  expect(Math.abs(start.height - 47)).toBeLessThan(0.6);
  // Two at the same time share the day, and a quarter of an hour is tall enough for its name.
  const [pictures, post] = [await box('pictures'), await box('post')];
  expect(Math.abs(pictures.width - post.width)).toBeLessThan(0.6);
  expect(post.x - pictures.x - pictures.width).toBeLessThan(3);
  expect(pictures.width * 2).toBeLessThan(start.width + 1);
  expect((await box('ines')).height).toBeGreaterThan(22);
  await expect(button('start')).toHaveAccessibleName('Week start 9 – 10 AM Together');
  await expect(button('ines')).toHaveAccessibleName('Call Ines 2 – 2:15 PM Together');
  await expect(button('ines')).toHaveAccessibleDescription(/arrow/i);
  // One that stays as it is says nothing of keys. In React it is no button either.
  if (tools.mode === 'HTML') await expect(button('lunch')).toHaveAccessibleDescription('');
  else await expect(button('lunch')).toHaveCount(0);
  await expect(root.locator('section[data-today]')).toHaveAttribute('data-date', '2027-03-10');
  await expect(root.locator('[data-part="clock"]')).toHaveText('11:20');
  // A narrow one tells the rest on focus.
  await page.keyboard.press('Tab');
  await button('post').focus();
  await expect(page.locator('[data-part="tip"]:popover-open')).toHaveText('Post office, 3 – 4 PM');
  // The page is the truth, whoever changes it.
  if (tools.mode === 'HTML') {
    await event('start').evaluate((li) => (li.dataset.start = '08:00'));
    await expect(button('start')).toHaveAccessibleName('Week start 8 – 10 AM Together');
  }
}

/** The keys do all that a hand can, at once and without a movement. */
async function checkKeys(tools) {
  const { page, expect, mode } = tools;
  const { event, button, heard, root } = await open(tools, { motion: 'no-preference' });
  const still = () =>
    root.evaluate(
      (node) =>
        node
          .getAnimations({ subtree: true })
          .filter((move) => !('transitionProperty' in move) && move.playState === 'running').length,
    );
  await button('start').focus();
  // Days that React adds before these move nothing either.
  expect(await still()).toBe(0);
  await page.keyboard.press('ArrowDown');
  expect(await still()).toBe(0);
  await heard(...both('move start 2027-03-08 09:15 10:15'));
  await page.keyboard.press('ArrowRight');
  expect(await still()).toBe(0);
  await heard(...both('move start 2027-03-09 09:15 10:15'));
  await expect(button('start')).toBeFocused();
  await page.keyboard.press('Shift+ArrowUp');
  await heard(...both('resize start 2027-03-09 09:15 10:00'));
  for (let press = 0; press < 5; press++) await page.keyboard.press('Shift+ArrowUp');
  // The shortest is one step.
  await expect(event('start')).toHaveAttribute('data-end', '09:30');
  await page.evaluate(() => (app.log = []));
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  // There is no day before the first one in HTML. React has more weeks, and the view goes there.
  if (mode === 'HTML') await heard(...both('move start 2027-03-08 09:15 09:30'));
  else {
    await expect(root.locator('[data-part="title"]')).toHaveText('March 1 – 7');
    await page.keyboard.press('ArrowRight');
    await expect(root.locator('[data-part="title"]')).toHaveText('March 8 – 14');
  }
  await page.evaluate(() => (app.log = []));
  // One between two steps goes to the next step.
  await button('odd').focus();
  await page.keyboard.press('ArrowDown');
  await heard(...both('move odd 2027-03-12 09:30 10:15'));

  // Its name.
  await page.keyboard.press('Enter');
  const field = root.getByRole('textbox', { name: 'Name' });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('Odd times');
  await field.fill('Even times');
  await page.keyboard.press('Enter');
  await expect(field).toHaveCount(0);
  await expect(button('odd')).toBeFocused();
  await heard(
    'event-open odd 2027-03-12 09:30 10:15',
    ...both('rename odd 2027-03-12 09:30 10:15'),
  );
  await expect(button('odd')).toHaveAccessibleName(/^Even times /);
  await page.keyboard.press('F2');
  await field.fill('Nothing');
  await page.keyboard.press('Escape');
  await expect(button('odd')).toBeFocused();
  await expect(button('odd')).toHaveAccessibleName(/^Even times /);
  await heard('event-open odd 2027-03-12 09:30 10:15');

  // Away and back, from the message and with a key.
  await page.keyboard.press('Delete');
  await expect(event('odd')).toHaveCount(0);
  await heard(...both('remove odd 2027-03-12 09:30 10:15'));
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(event('odd')).toHaveCount(1);
  await heard(...both('add odd 2027-03-12 09:30 10:15'));
  await button('odd').focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(event('odd')).toHaveAttribute('data-start', '09:30');
  if (mode === 'React')
    // What the app has added to an event is still with it.
    expect(await page.evaluate(() => app.events.find(({ id }) => id === 'odd'))).toMatchObject({
      own: 'odd!',
      name: 'Even times',
      start: '09:30',
    });

  // A locked one and a no of the page leave everything as it is.
  await page.evaluate(() => (app.log = []));
  if (mode === 'HTML') await button('lunch').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Delete');
  if (mode === 'HTML') await heard();
  await page.evaluate(() => (app.log = []));
  await page.evaluate(() => (app.refuse = true));
  await button('call').focus();
  await page.keyboard.press('ArrowDown');
  await heard('before-events-change move call 2027-03-09 10:15 11:15');
  await expect(event('call')).toHaveAttribute('data-start', '10:00');
  await page.keyboard.press('Delete');
  await heard('before-events-change remove call 2027-03-09 10:00 11:00');
  await expect(button('call')).toBeFocused();
}

/** The event follows the mouse, and goes back when somebody changes their mind. */
async function checkMouse(tools) {
  const { page, expect } = tools;
  const { root, event, box, button, heard } = await open(tools);
  const from = await box('start');
  const next = await box('call');
  const day = next.x - from.x;
  const grab = async (x, y) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
  };
  await grab(from.x + 20, from.y + 10);
  await page.mouse.move(from.x + 20 + day * 3, from.y + 10 + 48 * 2, { steps: 6 });
  await expect(root.locator('[data-part="slot"]')).toHaveAttribute('data-start', '11:00');
  const held = await box('start');
  expect(Math.abs(held.x - from.x - day * 3)).toBeLessThan(1.5);
  await page.keyboard.press('Escape');
  await expect(root.locator('[data-part="slot"]')).toHaveCount(0);
  await page.mouse.up();
  await heard();
  expect(Math.abs((await box('start')).x - from.x)).toBeLessThan(1);
  await grab(from.x + 20, from.y + 10);
  await page.mouse.move(from.x + 20 + day * 3, from.y + 10 + 48 * 2, { steps: 6 });
  await page.mouse.up();
  await heard(...both('move start 2027-03-11 11:00 12:00'));
  await expect(button('start')).toBeFocused();

  // Its lower edge, and a new one in an empty place.
  const call = await box('call');
  await grab(call.x + 30, call.y + call.height - 3);
  await page.mouse.move(call.x + 30, call.y + call.height - 3 + 24, { steps: 4 });
  await page.mouse.up();
  await heard(...both('resize call 2027-03-09 10:00 11:30'));
  await grab(from.x + 30, from.y + 48 * 4);
  await page.mouse.move(from.x + 30, from.y + 48 * 5.5, { steps: 4 });
  await page.mouse.up();
  const field = root.getByRole('textbox', { name: 'Name' });
  await expect(field).toBeFocused();
  await heard();
  // Its kind is beside it.
  await page.getByRole('radio', { name: 'Private' }).evaluate((radio) => radio.click());
  await field.pressSequentially('Walk');
  await page.keyboard.press('Enter');
  await heard(...both('add new 2027-03-08 13:00 14:30'));
  const made = root.getByRole('button', { name: 'Walk 1 – 2:30 PM Private' });
  await expect(made).toBeFocused();
  // A no puts it back.
  await page.evaluate(() => (app.refuse = true));
  const post = await box('call');
  await grab(post.x + 20, post.y + 10);
  await page.mouse.move(post.x + 20, post.y + 10 + 48 * 2, { steps: 4 });
  await page.mouse.up();
  await heard('before-events-change move call 2027-03-09 12:00 13:30');
  await expect(event('call')).toHaveAttribute('data-start', '10:00');
  await expect.poll(async () => Math.abs((await box('call')).y - post.y)).toBeLessThan(1);
  // A new one that the page does not want goes away.
  await page.evaluate(() => (app.log = []));
  const count = await root.locator('li[data-event]').count();
  await page.getByRole('button', { name: 'New event' }).click();
  await expect(field).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(root.locator('li[data-event]')).toHaveCount(count);
  await expect(root.locator('[data-part="add"]')).toBeFocused();
}

/** The menu does what a hand does, and what the page says is what its fields show. */
async function checkMenu(tools) {
  const { page, expect } = tools;
  const { root, event, button, heard } = await open(tools);
  await button('call').click({ button: 'right' });
  const row = (name) => page.getByRole('menuitem', { name });
  await expect(row('Rename')).toBeVisible();
  await row('Day and time').click();
  const panel = page.getByRole('dialog', { name: 'Printer call, Day and time' });
  const pick = async (name, option) => {
    await panel
      .getByRole('combobox', { name })
      .or(panel.getByRole('button', { name }))
      .first()
      .click();
    await page
      .getByRole('listbox', { name })
      .getByRole('option', { name: option, exact: true })
      .click();
  };
  await pick('Day', 'Thursday, March 11');
  await heard(...both('move call 2027-03-11 10:00 11:00'));
  await pick('Starts', '1:30 PM');
  await heard(...both('move call 2027-03-11 13:30 14:30'));
  await pick('Ends', '3 PM');
  await heard(...both('resize call 2027-03-11 13:30 15:00'));
  await page.evaluate(() => (app.refuse = true));
  await pick('Starts', '9 AM');
  await heard('before-events-change move call 2027-03-11 09:00 10:30');
  await expect(panel).toContainText('1:30 PM');
  await page.evaluate(() => (app.refuse = false));
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(button('call')).toBeFocused();
  // A key opens the menu too.
  await page.keyboard.press('Shift+F10');
  await expect(row('Delete')).toBeVisible();
  await row('Delete').press('Enter');
  await expect(event('call')).toHaveCount(0);
  await heard(...both('remove call 2027-03-11 13:30 15:00'));
  await expect(root).toBeVisible();
}

/** As many days as fit, and the others with the buttons. */
async function checkDays(tools) {
  const { page, expect, mode } = tools;
  const more = { more: 'data-endless data-day="2027-03-10"' };
  const { root, heard } = await open(tools, more);
  const title = root.locator('[data-part="title"]');
  const press = (name) => root.getByRole('button', { name, exact: true }).click();
  await expect(title).toHaveText('March 8 – 14');
  await press('Later');
  await heard('days-change 2027-03-15 2027-03-21');
  await expect(title).toHaveText('March 15 – 21');
  await press('Later');
  // The night in which the clocks change is between these two.
  await press('Later');
  await expect(title).toHaveText('March 29 – April 4');
  await press('Today');
  await expect(title).toHaveText('March 8 – 14');
  const reachable = () =>
    root
      .locator('section[data-date]')
      .evaluateAll((all) =>
        all.filter((day) => !day.inert).map((day) => day.dataset.date.slice(8)),
      );
  await expect.poll(reachable).toEqual(['08', '09', '10', '11', '12', '13', '14']);
  // On a phone it is three days, and in a narrow place one.
  for (const [width, days] of [
    ['24rem', 3],
    ['17rem', 1],
  ]) {
    const small = await open(tools, { ...more, width });
    await expect(small.root.locator('section[data-date]:not([inert])')).toHaveCount(days);
    await expect(small.root.locator('section[data-today]:not([inert])')).toHaveCount(1);
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    expect(fits).toBe(true);
    // A key that moves an event out of view goes there.
    if (days !== 1) continue;
    await small.button('ines').focus();
    await page.keyboard.press('ArrowRight');
    await expect(small.button('ines')).toBeFocused();
    await expect(small.root.locator('section[data-date]:not([inert])')).toHaveAttribute(
      'data-date',
      '2027-03-11',
    );
  }
  if (inChromium) {
    // Paper is wider than a phone, and nobody goes to other days by printing.
    const phone = await open(tools, { ...more, width: '30vw' });
    await expect(phone.root.locator('[data-part="title"]')).toHaveText('Mar 10 – 12');
    await page.pdf({ width: '3000px', height: '800px' });
    await page.evaluate(() => new Promise((done) => setTimeout(done, 500)));
    await expect(phone.root.locator('[data-part="title"]')).toHaveText('Mar 10 – 12');
    await expect.poll(reachable).toEqual(['10', '11', '12']);
  }
  if (mode === 'React') {
    const five = await open(tools, { props: 'days={5} last="2027-03-12"' });
    await expect(five.root.locator('section[data-date]:not([inert])')).toHaveCount(5);
    await expect(five.root.getByRole('button', { name: 'Later' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  }
}

/** Another day alone leaves the time as it is, also one that the hours on show cut off. */
async function checkSameTime(tools) {
  const { page, expect } = tools;
  const days = {
    ...Object.fromEntries(Object.keys(week).map((day) => [day, []])),
    '2027-03-08': [
      ['early', '07:00', '09:00', 1, 'Early'],
      ['odd', '09:20', '10:05', 1, 'Odd times'],
      ['long', '15:00', '20:00', 2, 'Long'],
    ],
    '2027-03-09': [['last', '17:45', '18:00', 2, 'Last quarter']],
  };
  const times = {
    early: '07:00 09:00',
    odd: '09:20 10:05',
    long: '15:00 20:00',
    last: '17:45 18:00',
  };
  const { box, button, heard } = await open(tools, { days });
  const day = (await box('last')).x - (await box('early')).x;
  for (const [id, time] of Object.entries(times)) {
    const { x, y } = await box(id);
    await page.mouse.move(x + 20, y + 9);
    await page.mouse.down();
    await page.mouse.move(x + 20 + day * 2, y + 10, { steps: 4 });
    await page.mouse.up();
    await heard(...both(`move ${id} 2027-03-${id === 'last' ? 11 : 10} ${time}`));
    await button(id).focus();
    await page.keyboard.press('ArrowLeft');
    await heard(...both(`move ${id} 2027-03-${id === 'last' ? 10 : '09'} ${time}`));
  }
  // An edge that is out of sight is pulled from where the event is seen to end.
  const { x, y, height } = await box('long');
  await page.mouse.move(x + 20, y + height - 3);
  await page.mouse.down();
  await page.mouse.move(x + 20, y + height - 3 - 48, { steps: 4 });
  await page.mouse.up();
  await heard(...both('resize long 2027-03-09 15:00 17:00'));
}

/** Five days, many rooms, and the weeks before these while an event is in the hand. */
async function checkWeeks(tools) {
  const { page, expect, mode } = tools;
  const inView = (root) =>
    root.locator('[data-part="columns"]').evaluate((frame) => {
      const { left, right } = frame.getBoundingClientRect();
      return Array.from(frame.children)
        .filter((one) => {
          const box = one.getBoundingClientRect();
          return box.left > left - 5 && box.right < right + 5;
        })
        .map(({ dataset }) => dataset.column ?? dataset.date.slice(5));
    });
  const press = (root, part) =>
    root.locator(`[data-part="${part}"]`).evaluate((button) => button.click());
  const sees = async (root, ...days) =>
    expect.poll(() => inView(root), { timeout: patience }).toEqual(days);
  const side = async ({ root, box }, way) => {
    const { x, y } = await box('call');
    const frame = await root.locator('[data-part="columns"]').boundingBox();
    await page.mouse.move(x + 20, y + 10);
    await page.mouse.down();
    await page.mouse.move(way < 0 ? frame.x + 5 : frame.x + frame.width - 5, y + 10, { steps: 4 });
  };
  const more = 'data-endless data-day="2027-03-10"';
  // One week after another, and what is seen is what the title says.
  const wide = await open(tools, { more });
  const title = wide.root.locator('[data-part="title"]');
  await side(wide, -1);
  await expect(title).toHaveText('February 22 – 28', { timeout: patience });
  await sees(wide.root, '02-22', '02-23', '02-24', '02-25', '02-26', '02-27', '02-28');
  await page.mouse.up();
  await expect(wide.event('call')).toHaveAttribute('data-start', '10:00');
  await sees(wide.root, '02-22', '02-23', '02-24', '02-25', '02-26', '02-27', '02-28');
  expect(await wide.event('call').evaluate((li) => li.closest('section').dataset.date)).toBe(
    '2027-02-22',
  );
  if (mode === 'HTML') return;
  const rtl = await open(tools, { dir: 'rtl', motion: 'no-preference' });
  await press(rtl.root, 'next');
  await sees(rtl.root, '03-15', '03-16', '03-17', '03-18', '03-19', '03-20', '03-21');
  await expect(rtl.root.locator('[data-part="title"]')).toHaveText('March 15 – 21');
  const five = await open(tools, { props: 'days={5} weekStartsOn="sunday"' });
  await sees(five.root, '03-08', '03-09', '03-10', '03-11', '03-12');
  await press(five.root, 'next');
  await sees(five.root, '03-15', '03-16', '03-17', '03-18', '03-19');
  await press(five.root, 'next');
  await press(five.root, 'previous');
  await sees(five.root, '03-15', '03-16', '03-17', '03-18', '03-19');
  const rooms = `columns={Array.from({ length: 20 }, (_, at) => ({ id: 'r' + at, title: 'Room ' + at }))}`;
  for (const day of ['day={undefined}', 'day="2027-03-08"']) {
    const many = await open(tools, { props: rooms + ' ' + day });
    await press(many.root, 'next');
    await sees(many.root, 'r7', 'r8', 'r9', 'r10', 'r11', 'r12', 'r13');
  }
}

/** The page goes on while somebody is busy, and its changes are not lost. */
async function checkMeanwhile(tools) {
  const { page, expect, mode } = tools;
  const { root, event, box, button, heard } = await open(tools);
  const give = (id, next) =>
    page.evaluate(
      ([mode, id, next]) => {
        if (mode === 'React')
          return app.set((all) => all.map((one) => (one.id === id ? { ...one, ...next } : one)));
        const li = document.querySelector(`li[data-event="${id}"]`);
        const { name, ...times } = next;
        Object.assign(li.dataset, times);
        if (name) li.querySelector('button').firstChild.data = name;
      },
      [mode, id, next],
    );
  // Another time for the one whose edge is in the hand.
  const call = await box('call');
  await page.mouse.move(call.x + 30, call.y + call.height - 3);
  await page.mouse.down();
  await page.mouse.move(call.x + 30, call.y + call.height + 30, { steps: 3 });
  await expect(root).toHaveAttribute('data-busy', 'size');
  await give('call', { start: '12:00', end: '13:00' });
  await expect(event('call')).toHaveAttribute('data-start', '12:00');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(event('call')).toHaveAttribute('data-end', '13:00');
  await heard();
  // The other button does not open a menu on the way.
  const now = await box('call');
  await page.mouse.move(now.x + 30, now.y + 10);
  await page.mouse.down();
  await page.mouse.move(now.x + 30, now.y + 34, { steps: 3 });
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  await page.mouse.up();
  await heard(...both('move call 2027-03-09 12:30 13:30'));
  await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeHidden();

  // Another name for the one that is being named, and Escape goes back to that.
  const field = root.getByRole('textbox', { name: 'Name' });
  await button('call').press('Enter');
  await field.fill('Mine');
  await give('call', { name: 'Theirs' });
  await page.keyboard.press('Escape');
  await expect(button('call')).toHaveAccessibleName(/^Theirs /);
  await button('call').press('Enter');
  await give('call', { name: 'Theirs again' });
  await page.keyboard.press('Enter');
  await expect(field).toHaveCount(0);
  await expect(button('call')).toHaveAccessibleName(/^Theirs again /);
  await heard('event-open call 2027-03-09 12:30 13:30', 'event-open call 2027-03-09 12:30 13:30');

  // Undo takes back what was done, and not what the page has changed since.
  await page.keyboard.press('ControlOrMeta+z');
  await heard(...both('move call 2027-03-09 12:00 13:00'));
  await expect(button('call')).toHaveAccessibleName(/^Theirs again /);
  await give('odd', { kind: mode === 'React' ? undefined : '' });
  if (mode === 'HTML') await event('odd').evaluate((li) => delete li.dataset.kind);
  await expect(button('odd')).toHaveAccessibleName('Odd times 9:20 – 10:05 AM');
  await button('odd').press('Enter');
  await page.getByRole('radio', { name: 'Private' }).evaluate((radio) => radio.click());
  await expect(event('odd')).toHaveAttribute('data-kind', '3');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(event('odd')).not.toHaveAttribute('data-kind');
  await button('odd').press('ArrowDown');
  await page.evaluate((mode) => {
    if (mode === 'React') app.set((all) => all.filter(({ id }) => id !== 'odd'));
    else document.querySelector('li[data-event="odd"]').remove();
  }, mode);
  await expect(event('odd')).toHaveCount(0);
  await button('call').focus();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(event('odd')).toHaveCount(0);

  if (mode === 'HTML') {
    // A page can lock one, and give it back.
    await event('call').evaluate((li) => (li.dataset.locked = ''));
    await expect(event('call').locator('[data-part="edge"]')).toHaveCount(0);
    await expect(button('call')).toHaveAccessibleDescription('');
    await event('call').evaluate((li) => delete li.dataset.locked);
    await expect(event('call').locator('[data-part="edge"]')).toHaveCount(1);
    return;
  }
  // What the app takes away after a no was not deleted by anybody here.
  await page.evaluate(() => (app.refuse = true));
  await button('call').press('Delete');
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    app.log = [];
    app.set((all) => all.filter(({ id }) => id !== 'call'));
  });
  await expect(event('call')).toHaveCount(0);
  await heard();
  await expect(page.getByText('deleted')).toHaveCount(0);
}

/** From right to left the next day is on the left. */
async function checkRtl(tools) {
  const { page, expect } = tools;
  const { box, button, heard } = await open(tools, { dir: 'rtl' });
  const [first, second] = [await box('start'), await box('call')];
  expect(first.x).toBeGreaterThan(second.x);
  await button('start').focus();
  await page.keyboard.press('ArrowLeft');
  await heard(...both('move start 2027-03-09 09:00 10:00'));
  const now = await box('start');
  await page.mouse.move(now.x + 20, now.y + 10);
  await page.mouse.down();
  await page.mouse.move(now.x + 20 + first.x - second.x, now.y + 10, { steps: 5 });
  await page.mouse.up();
  await heard(...both('move start 2027-03-08 09:00 10:00'));
}

/** With motion it travels from where it was let go. */
async function checkMotion(tools) {
  const { page, expect } = tools;
  const { root, event, box } = await open(tools, { motion: 'no-preference' });
  const from = await box('start');
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 13 + 48 * 2, { steps: 5 });
  await expect(root.locator('[data-part="slot"]')).toHaveAttribute('data-start', '11:00');
  await page.evaluate(() => {
    const { animate } = Element.prototype;
    Element.prototype.animate = function (...given) {
      app.moved = true;
      return animate.apply(this, given);
    };
  });
  await page.mouse.up();
  await expect(event('start')).toHaveAttribute('data-start', '11:00');
  expect(await page.evaluate(() => app.moved)).toBe(true);
  await expect.poll(async () => Math.abs((await box('start')).x - from.x)).toBeLessThan(0.6);
  // Nothing goes on for ever.
  await expect
    .poll(() => root.evaluate((node) => node.getAnimations({ subtree: true }).length))
    .toBe(0);
}

/** A finger that rests picks it up, one that moves at once scrolls, and a tap shows what there is. */
async function checkTouch({ page: tab, mode, origin, expect }) {
  if (!inChromium) return;
  const context = await tab
    .context()
    .browser()
    .newContext({
      viewport: { width: 390, height: 800 },
      hasTouch: true,
      isMobile: true,
    });
  const page = await context.newPage();
  page.setDefaultTimeout(patience);
  try {
    const { root, event, box, button, heard } = await open({ page, mode, origin, expect });
    const client = await context.newCDPSession(page);
    const send = (type, ...points) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y]) => ({ x, y })),
      });
    // Just above a short event a finger that rests begins a new one, and a tap still opens that one.
    const ines = await box('ines');
    const field = root.getByRole('textbox', { name: 'Name' });
    const above = [ines.x + 20, ines.y - 8];
    await send('touchStart', above);
    await expect(root).toHaveAttribute('data-busy', 'size');
    await send('touchEnd');
    await expect(field).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(field).toHaveCount(0);
    await page.touchscreen.tap(...above);
    await expect(field).toHaveValue('Call Ines');
    await page.keyboard.press('Escape');
    await expect(field).toHaveCount(0);
    await heard('event-open ines 2027-03-10 14:00 14:15');
    const odd = await box('odd');
    const [x, y] = [odd.x + 20, odd.y + 15];
    await send('touchStart', [x, y]);
    await expect(root).toHaveAttribute('data-busy', 'move');
    for (let step = 1; step <= 6; step++) await send('touchMove', [x, y + step * 7]);
    await expect(root.locator('[data-part="slot"]')).toHaveAttribute('data-start', '10:15');
    await send('touchEnd');
    await heard(...both('move odd 2027-03-12 10:15 11:00'));
    // A tap opens its name with what else there is, each large enough for a finger.
    await button('odd').tap();
    await expect(root.getByRole('textbox', { name: 'Name' })).toBeFocused();
    const sizes = await root
      .locator('[data-part="bar"] > *')
      .evaluateAll((all) =>
        all.map((one) => one.getBoundingClientRect()).map((b) => [b.width, b.height]),
      );
    expect(sizes.flat().every((size) => size >= 44)).toBe(true);
    await root.getByRole('button', { name: 'Day and time' }).tap();
    await expect(page.getByRole('dialog', { name: 'Odd times, Day and time' })).toBeVisible();
    await expect(event('odd')).toHaveCount(1);
    await page.keyboard.press('Escape');

    // The edge of a short one that has the focus takes some of its room, and a tap there opens it too.
    const short = await box('odd');
    await button('odd').focus();
    await send('touchStart', [short.x + 20, short.y + short.height - 4]);
    await send('touchEnd');
    await expect(root.getByRole('textbox', { name: 'Name' })).toBeFocused();
    // At twice the text size all of it is still in reach.
    const large = await open({ page, mode, origin, expect }, { size: '200%' });
    await large.button('ines').tap();
    const beyond = () =>
      large.root.locator('[data-part="bar"] > *').evaluateAll((all) => {
        const boxes = all.map((one) => one.getBoundingClientRect());
        return boxes.length && boxes.filter(({ left, right }) => left < 0 || right > innerWidth);
      });
    await expect.poll(beyond, { timeout: patience }).toEqual([]);
  } finally {
    await context.close();
  }
}

/** A timetable and rooms: nothing can be changed, or only the rooms can. */
async function checkOthers(tools) {
  const { page, expect, mode } = tools;
  const fixed = await open(tools, {
    more: 'data-readonly',
    props: 'readOnly onEventOpen={() => {}}',
  });
  await fixed.button('start').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Delete');
  await fixed.heard();
  await page.keyboard.press('Enter');
  await fixed.heard('event-open start 2027-03-08 09:00 10:00');
  await expect(fixed.root.locator('textarea, [data-part="edge"]')).toHaveCount(0);
  if (mode === 'HTML') return;
  const rooms = await open(tools, {
    props: `columns={[{ id: 'a', title: 'Hall' }, { id: 'b', title: 'Attic' }]} day={undefined}
      title="Rooms" defaultEvents={[{ id: 'x', name: 'Choir', column: 'a', start: '09:00', end: '10:00' }]} events={undefined}`,
  });
  await rooms.button('x').focus();
  await page.keyboard.press('ArrowRight');
  await rooms.heard(...both('move x b 09:00 10:00'));
  await expect(rooms.root.locator('[data-column="b"] li[data-event="x"]')).toHaveCount(1);
  await expect(rooms.root.getByRole('button', { name: 'Later' })).toBeHidden();
}

/** HTML only: nothing stays behind, and without a script there is a list for each day. */
async function checkTidy(tools) {
  const { page, expect } = tools;
  const { button } = await open(tools);
  await button('call').press('Enter');
  await expect(page.getByRole('textbox', { name: 'Name' })).toBeFocused();
  const left = await page.evaluate(() => {
    stopAll();
    const root = document.querySelector('#week');
    return {
      made: root.querySelectorAll('[data-made], textarea, [data-part="marks"], [inert]').length,
      words: [...root.querySelectorAll('li[data-event] > button')].map(
        (node) => node.firstChild.data,
      ),
    };
  });
  expect(left.words).toEqual(events.map(({ name }) => name));
  expect(left.made).toBe(0);
  await page.keyboard.press('ArrowDown');
  await expect(button('call')).toBeVisible();

  await silent(page, markup(), async (tab) => {
    await expect(tab.getByRole('button', { name: 'New event' })).toBeHidden();
    await expect(tab.getByText('Choose pictures')).toBeVisible();
    const [one, two] = await tab
      .locator('li[data-event="pictures"], li[data-event="post"]')
      .evaluateAll((all) => all.map((li) => li.getBoundingClientRect().toJSON()));
    expect(two.top).toBeGreaterThanOrEqual(one.bottom);
  });
  await silent(page, markup({ more: 'data-readonly', box: 'span' }), async (tab) => {
    const boxes = await tab
      .locator('li[data-event="start"], li[data-event="call"]')
      .evaluateAll((all) => all.map((li) => li.getBoundingClientRect().toJSON()));
    expect(Math.abs(boxes[1].top - boxes[0].top - 48)).toBeLessThan(0.6);
  });
}

/** React only: what the server writes stays where it is. */
async function checkServer({ page, expect }) {
  await openDocument(
    page,
    '<!doctype html><html lang="en"><title>Server</title><link rel="stylesheet" href="/forma/styles/index.css" /><body></body></html>',
  );
  await runScene(
    page,
    'React',
    `import { StrictMode } from 'react';
     import { renderToString } from 'react-dom/server.browser';
     import { hydrateRoot } from 'react-dom/client';
     import { WeekPlanner } from 'formafui/react';
     const Scene = () => <StrictMode><WeekPlanner id="week" label="Week" day="2027-03-10" now="2027-03-10T11:20"
       weekStartsOn="monday" kinds={${JSON.stringify(kinds)}} defaultEvents={${JSON.stringify(events)}} /></StrictMode>;
     const host = document.createElement('div');
     host.innerHTML = renderToString(<Scene />);
     document.body.replaceChildren(host);
     window.said = [];
     console.error = (...words) => window.said.push(words.join(' '));
     window.start = () => hydrateRoot(host, <Scene />, {
       onRecoverableError: (fault) => window.said.push(String(fault)),
     });`,
  );
  const shape = () =>
    page.evaluate(() => {
      const root = document.querySelector('#week');
      const { left, top } = root.getBoundingClientRect();
      return [...root.querySelectorAll('li[data-event], h3, [data-part="title"]')]
        .filter((node) => !node.closest('[inert]'))
        .map((node) => {
          const box = node.getBoundingClientRect();
          return [node.textContent, box.left - left, box.top - top, box.width, box.height];
        });
    });
  await expect.poll(async () => (await shape()).length).toBe(events.length + 8);
  const before = await shape();
  await page.evaluate(() => window.start());
  await expect(page.locator('#week')).toHaveAttribute('data-ready', '');
  // Other days come before these, which the scroller rounds to whole pixels.
  const moved = async () => {
    const now = await shape();
    return before.filter(
      ([name, ...box], at) =>
        now[at]?.[0] !== name || box.some((side, i) => Math.abs(side - now[at][i + 1]) >= 1),
    );
  };
  await expect.poll(moved).toEqual([]);
  expect(await page.evaluate(() => window.said)).toEqual([]);
}

export const fixture = ['week-planner'];
export default {
  'week-planner': async (tools) => {
    checkTimes();
    const checks = {
      checkPlaces,
      checkKeys,
      checkMouse,
      checkMenu,
      checkDays,
      checkSameTime,
      checkWeeks,
      checkMeanwhile,
      checkRtl,
      checkMotion,
      checkTouch,
      checkOthers,
      ...(tools.mode === 'HTML' ? { checkTidy } : { checkServer }),
    };
    for (const [name, check] of Object.entries(checks)) {
      try {
        await check(tools);
      } catch (error) {
        error.message = name + ': ' + error.message;
        throw error;
      }
    }
  },
};
