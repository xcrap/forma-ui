/*
  What moves, and what must not. Each case does the same step three times: with a mouse, with a key
  and with less motion. Only the first may move, and all three have to end the same way. The page
  writes down what the library starts, so a busy machine cannot miss it.
*/

import { openDocument, runScene } from '../behavior-fixture.mjs';
import { only } from '../catalog-browser.mjs';
import { mount } from './react.mjs';

const inHtml = (run) => only('HTML', run);

async function open({ page, origin }, html, script = '') {
  await openDocument(
    page,
    `<!doctype html><html lang="en" data-fui="page" data-theme="light"><title>Scene</title>
      <meta name="viewport" content="width=device-width" /><link rel="icon" href="data:," />
      <link rel="stylesheet" href="/forma/styles/index.css" />
      <style>body { margin: 0; padding: 24px } main { max-inline-size: 30rem }</style>
      <main>${html}</main>`,
    { origin: page.url() === 'about:blank' ? origin : undefined },
  );
  await page.evaluate(() => {
    window.moves = [];
    const { animate } = Element.prototype;
    Element.prototype.animate = function (frames, options) {
      const { fui, part, value } = this.dataset;
      const name = fui ?? part ?? value ?? this.localName;
      window.moves.push({ name, frames: JSON.stringify(frames), time: options.duration });
      return animate.call(this, frames, options);
    };
    // What the styles move by themselves. A color or a short fade is no movement.
    window.runs = [];
    const still = /color|opacity|shadow|outline|visibility|display|overlay|background/;
    document.addEventListener('transitionrun', ({ target, propertyName, pseudoElement }) => {
      if (still.test(propertyName)) return;
      const { fui, part } = target.dataset;
      window.runs.push((fui ?? part ?? target.localName) + pseudoElement + ' ' + propertyName);
    });
  });
  await runScene(
    page,
    'HTML',
    `import * as Forma from 'formafui';
     Forma.enhance();
     const find = (selector) => document.querySelector(selector);
     ${script}`,
  );
}

/** What has begun to move since the last question. */
const moved = (page) => page.evaluate(() => window.moves.splice(0));
const ran = (page) => page.evaluate(() => window.runs.splice(0));
/** Two frames, so everything that starts with the next one has started. */
const settle = (page) =>
  page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done))),
      ),
  );
/**
 * Everything has arrived. What follows a scrollbar never ends, and Safari does not tell the end of
 * what moves in a closed list, so this asks and does not wait to be told.
 */
const rest = (page) =>
  page.evaluate(async () => {
    const isMoving = ({ effect, playState, timeline }) =>
      timeline === document.timeline &&
      playState === 'running' &&
      Number.isFinite(effect.getComputedTiming().endTime);
    while (document.getAnimations().some(isMoving))
      await new Promise((next) => setTimeout(next, 10));
    // Those who wait for the end hear of it now.
    await new Promise((next) => requestAnimationFrame(() => setTimeout(next)));
  });

/**
 * Loads the scene anew for each way. `press` gets the control and does the step on it. Returns what
 * the mouse has moved.
 */
async function threeWays(
  tools,
  { html, script, control, key = 'Enter', keyed = control, before, same, styles },
) {
  const { page, expect } = tools;
  let shown;
  let found;
  for (const way of ['mouse', 'key', 'less']) {
    await page.emulateMedia({ reducedMotion: way === 'less' ? 'reduce' : 'no-preference' });
    await open(tools, html, script);
    await before?.();
    const target = page.locator(way === 'key' ? keyed : control);
    await expect(target).toBeVisible();
    // Its own answer to the pointer and to the focus is over before the step begins.
    if (way === 'key') await target.focus();
    else await target.hover();
    await settle(page);
    await rest(page);
    await moved(page);
    await ran(page);
    if (way === 'key') await target.press(key);
    else await target.click();
    await settle(page);
    const moves = styles ? [...(await moved(page)), ...(await ran(page))] : await moved(page);
    if (way === 'mouse') found = moves;
    else expect(moves, way + ' moves nothing').toEqual([]);
    await rest(page);
    const end = await page.evaluate(same);
    if (way === 'mouse') shown = end;
    else expect(end, way + ' ends where the mouse does').toEqual(shown);
  }
  return found;
}

const rows = (names) =>
  names
    .map(
      (name) =>
        `<li data-value="${name}"><div data-fui="item"><span data-part="content"><strong>${name}</strong></span>
          <span data-part="actions"><button type="button" data-fui="button" aria-label="Remove ${name}"></button></span></div></li>`,
    )
    .join('');

export const fixture = true;
export default {
  'tags-input': inHtml(async (tools) => {
    const { expect, page } = tools;
    const scene = {
      html: `<div data-fui="tags-input"><label for="words">Words</label>
        <input data-fui="input" id="words" value="harbor, ferry, whales" /></div>`,
      same: () => document.querySelector('#words').value,
    };
    const cross = '[data-part="pill"]:nth-child(2) > [data-part="remove"]';
    const found = await threeWays(tools, { ...scene, control: cross });
    expect(found.map(({ name }) => name)).toEqual(['pill']);
    expect(found[0].frames).toContain('translate');

    // A word becomes a tag with a press beside the field, and leaves no mark behind.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    for (const press of [() => page.mouse.click(400, 400), () => page.keyboard.press('Tab')]) {
      await open(tools, scene.html);
      const box = page.locator('[data-part="pills"]');
      await page.evaluate(() => {
        window.marks = 0;
        new MutationObserver((all) => (window.marks += all.length)).observe(document.body, {
          subtree: true,
          attributeFilter: ['data-new'],
        });
      });
      await box.locator('[data-part="draft"]').pressSequentially('gulls');
      await press();
      await expect(box.locator('[data-part="pill"]')).toHaveCount(4);
      await rest(page);
      await expect(box.locator('[data-new]')).toHaveCount(0);
      const marks = await page.evaluate(() => window.marks);
      if (press.toString().includes('Tab')) expect(marks).toBe(0);
      else expect(marks).toBe(2);
    }
  }),

  field: inHtml(async (tools) => {
    const { expect, page } = tools;
    const html = `<form data-fui="stack"><div data-fui="field"><label for="mail">Email</label>
        <input id="mail" type="email" required data-fui="input" /></div>
        <button data-fui="button">Send</button></form>`;
    const found = await threeWays(tools, {
      html,
      script: `find('form').addEventListener('submit', (event) => event.preventDefault());`,
      control: 'form button',
      same: () => document.querySelector('[data-part="error"]').getBoundingClientRect().height,
    });
    const room = found.find(({ name }) => name === 'field');
    const [from, to] = JSON.parse(room.frames).blockSize.map(parseFloat);
    expect(to).toBeGreaterThan(from);

    // The message goes with the reason for it, and gives its room back.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await open(tools, html);
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.locator('[data-part="error"]')).toBeVisible();
    await page.locator('#mail').fill('ana@example.com');
    await page.mouse.click(400, 400);
    await expect(page.locator('[data-part="error"]')).toHaveCount(0);
    await rest(page);
    await expect(page.locator('#mail')).not.toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('[data-leaving]')).toHaveCount(0);
  }),

  calendar: inHtml(async (tools) => {
    const { expect } = tools;
    const found = await threeWays(tools, {
      html: `<div data-fui="calendar"><div data-part="fields"><div><label for="day">Day</label>
        <input data-fui="input" id="day" type="date" value="2027-03-18" /></div></div><div data-part="month"></div></div>`,
      control: '[data-part="next"]',
      same: () => [
        document.querySelector('[data-part="month"]').innerText,
        document.querySelectorAll('[data-part="away"], [data-traveling]').length,
      ],
    });
    expect(found.length).toBeGreaterThan(0);
  }),

  navbar: inHtml(async (tools) => {
    const { expect, page } = tools;
    const menu = (name, links) => `<div data-fui="dropdown">
      <button type="button" data-fui="button" data-variant="ghost" popovertarget="${name}">${name}</button>
      <div id="${name}" data-part="panel" popover>${links.map((link) => `<a href="#">${link}</a>`).join('')}</div></div>`;
    const html = `<nav data-fui="navbar" aria-label="Site"><div data-part="links">
      ${menu('Product', ['Inbox', 'Planner', 'Reports'])}${menu('Learn', ['Guides', 'Lessons'])}</div></nav>`;
    const places = {};
    for (const way of ['mouse', 'key', 'less']) {
      await page.emulateMedia({ reducedMotion: way === 'less' ? 'reduce' : 'no-preference' });
      await open(tools, html);
      const next = page.getByRole('button', { name: 'Learn' });
      const panel = page.locator('[data-part="panel"]:popover-open');
      await page.getByRole('button', { name: 'Product' }).click();
      await expect(panel).toContainText('Inbox');
      await rest(page);
      await moved(page);
      if (way === 'key') await next.press('Enter');
      else await next.click();
      await expect(panel).toContainText('Guides');
      await expect(panel).toHaveCount(1);
      await settle(page);
      const moves = await moved(page);
      if (way === 'mouse') expect(moves[0]?.name).toBe('panel');
      else expect(moves, way + ' moves nothing').toEqual([]);
      await rest(page);
      await expect(page.locator('[data-moving]')).toHaveCount(0);
      places[way] = await panel.boundingBox();
    }
    expect(places.mouse, 'it lands where it opens by itself').toEqual(places.less);
    expect(places.key).toEqual(places.less);
  }),

  dialog: inHtml(async (tools) => {
    const { expect, page } = tools;
    const html = `<button type="button" data-fui="button" data-dialog-open="ask">Share</button>
      <dialog id="ask" data-fui="dialog" data-size="sm" aria-labelledby="ask-title">
        <h1 id="ask-title">Share</h1><p id="first">They get a link.</p>
        <div id="second" data-fui="stack" hidden><p>Read</p><p>Comment</p><p>Edit</p><p>Own</p></div>
        <div data-part="footer"><button type="button" id="on" data-fui="button">Continue</button></div>
      </dialog>`;
    for (const way of ['mouse', 'key', 'less']) {
      await page.emulateMedia({ reducedMotion: way === 'less' ? 'reduce' : 'no-preference' });
      await open(
        tools,
        html,
        `find('#on').onclick = () => {
           find('#first').hidden = true;
           find('#second').hidden = false;
         };`,
      );
      await page.getByRole('button', { name: 'Share' }).click();
      const on = page.getByRole('button', { name: 'Continue' });
      await expect(on).toBeVisible();
      await rest(page);
      await moved(page);
      if (way === 'key') await on.press('Enter');
      else await on.click();
      await settle(page);
      const moves = await moved(page);
      if (way === 'mouse') {
        expect(moves.map(({ name }) => name)).toContain('dialog');
        // The last line of what is new is out from behind the buttons before the end.
        const cut = moves.map(({ frames }) => JSON.parse(frames).clipPath?.at(-1)).find(Boolean);
        expect(parseFloat(cut.split(' ').at(-1))).toBeLessThanOrEqual(0);
      } else expect(moves, way + ' moves nothing').toEqual([]);
      await rest(page);
      await expect(page.getByText('Own')).toBeInViewport({ ratio: 1 });
      expect(await page.locator('#ask').getAttribute('style')).toBeFalsy();
    }
  }),

  'item-list': inHtml(async (tools) => {
    const { expect } = tools;
    const found = await threeWays(tools, {
      html: `<ul role="list" data-fui="item-list">${rows(['Ana', 'Bea', 'Carl', 'Dora'])}</ul>`,
      script: `find('ul').addEventListener('click', ({ target }) =>
        target.closest('[data-part="actions"]')?.closest('li').remove());`,
      control: '[aria-label="Remove Bea"]',
      same: () => document.querySelector('ul').innerText,
    });
    const names = found.map(({ name }) => name);
    expect(names).toEqual(expect.arrayContaining(['Carl', 'Dora']));
    expect(names).not.toContain('Ana');
  }),

  table: inHtml(async (tools) => {
    const { expect } = tools;
    const order = (name) => `<tr data-value="${name}"><td><button type="button" data-part="expand"
        aria-expanded="false" aria-controls="more-${name}" aria-label="More about ${name}"></button></td><td>${name}</td></tr>
      <tr data-part="detail" id="more-${name}" hidden><td></td><td>The driver has a key.</td></tr>`;
    const found = await threeWays(tools, {
      html: `<div data-fui="table-scroll"><table data-fui="table"><thead><tr><th></th><th>Order</th></tr></thead>
        <tbody>${['Pia', 'Lume', 'Norte'].map(order).join('')}</tbody></table></div>`,
      script: `find('tbody').addEventListener('click', ({ target }) => {
        const button = target.closest('[data-part="expand"]');
        if (!button) return;
        const open = button.getAttribute('aria-expanded') !== 'true';
        button.setAttribute('aria-expanded', open);
        document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
      });`,
      control: '[aria-label="More about Pia"]',
      same: () => document.querySelector('table').getBoundingClientRect().height,
    });
    expect(found.map(({ name }) => name)).toEqual(expect.arrayContaining(['Lume', 'Norte']));
  }),

  stepper: inHtml(async (tools) => {
    const { expect, page } = tools;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const step = (state) => `<li data-state="${state}"><div data-part="step">
      <span data-part="marker" aria-hidden="true"></span><span data-part="text"><span data-part="label">Step</span></span></div></li>`;
    await open(
      tools,
      `<ol role="list" data-fui="stepper" aria-label="Steps">${step('current')}${step('upcoming')}</ol>
       <button type="button" data-fui="button">Continue</button>`,
      `find('button').onclick = () => {
         const [first, second] = document.querySelectorAll('li');
         const on = first.dataset.state === 'complete';
         first.dataset.state = on ? 'current' : 'complete';
         second.dataset.state = on ? 'upcoming' : 'current';
       };`,
    );
    const button = page.getByRole('button', { name: 'Continue' });
    // The line and the tick are transitions, so what counts is what runs one frame later.
    const running = () =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(({ effect }) => effect.target.closest('[data-fui="stepper"]')).length,
      );
    await page.evaluate(() => {
      window.ran = 0;
      document.addEventListener('transitionrun', ({ target }) => {
        if (target.closest('[data-fui="stepper"]')) window.ran++;
      });
    });
    await button.press('Enter');
    await settle(page);
    expect(await running()).toBe(0);
    expect(await page.evaluate(() => window.ran)).toBe(0);
    await expect(page.locator('[data-instant]')).toHaveCount(0);
    await button.click();
    await expect.poll(() => page.evaluate(() => window.ran)).toBeGreaterThan(0);
  }),

  accordion: inHtml(async (tools) => {
    const { expect } = tools;
    const part = (name) =>
      `<details name="parts"><summary>${name}</summary><div>What it says about ${name}.</div></details>`;
    const found = await threeWays(tools, {
      html: `<div data-fui="accordion">${part('Print')}${part('Web')}</div><p>Below</p>`,
      control: 'details:nth-child(2) > summary',
      same: () => document.querySelector('p').getBoundingClientRect().top,
      styles: true,
    });
    expect(found).toEqual(expect.arrayContaining([expect.stringMatching(/::after rotate/)]));
  }),

  sidebar: inHtml(async (tools) => {
    const { expect } = tools;
    const found = await threeWays(tools, {
      html: `<div data-fui="sidebar" id="desk" data-collapsed><div data-part="panel" id="desk-panel">
          <nav aria-label="Desk"><div data-part="groups"><div data-part="group"><ul>
            <li><a href="#a"><span data-fui="icon" data-icon="calendar"></span><span data-part="label">Plan</span></a></li>
          </ul></div></div></nav></div>
        <div data-part="content"><button type="button" data-fui="button" data-sidebar-toggle
          aria-controls="desk-panel">Menu</button><p>Words</p></div></div>`,
      control: '[data-part="content"] > [data-sidebar-toggle]',
      same: () => document.querySelector('#desk-panel').getBoundingClientRect().width,
      styles: true,
    });
    expect(found).toEqual(expect.arrayContaining([expect.stringMatching(/^panel /)]));
  }),

  tree: inHtml(async (tools) => {
    const { expect, page } = tools;
    const found = await threeWays(tools, {
      html: `<ul data-fui="tree" aria-label="Files"><li data-value="pages"><div data-part="item">
          <span data-part="chevron" aria-hidden="true"></span><span data-part="label">pages</span></div>
          <ul><li data-value="home"><div data-part="item"><span data-part="label">home</span></div></li></ul></li>
          <li data-value="read"><div data-part="item"><span data-part="label">read me</span></div></li></ul>`,
      control: '[data-value="pages"] > [data-part="item"] > [data-part="chevron"]',
      // The code of a tree comes after the page.
      before: () =>
        expect(page.locator('[data-value="pages"] > [data-part="item"]')).toHaveAttribute(
          'tabindex',
          '0',
        ),
      same: () => document.querySelector('[data-fui="tree"]').getBoundingClientRect().height,
      styles: true,
      // The key belongs to the row, not to its arrow.
      keyed: '[data-value="pages"] > [data-part="item"]',
      key: 'ArrowRight',
    });
    expect(found.length).toBeGreaterThan(0);
  }),

  callout: inHtml(async (tools) => {
    const { expect } = tools;
    const found = await threeWays(tools, {
      html: `<aside data-fui="callout"><div><strong data-part="heading">Three pictures</strong>
          <div data-part="body">They have no words.</div></div>
          <button type="button" data-part="dismiss" aria-label="Dismiss"></button></aside><p>Below</p>`,
      control: '[data-part="dismiss"]',
      same: () => document.querySelector('p').getBoundingClientRect().top,
    });
    expect(found.map(({ name }) => name)).toEqual(['p', 'callout']);
  }),

  toast: inHtml(async (tools) => {
    const { expect, page } = tools;
    const found = await threeWays(tools, {
      html: `<div data-fui="toast-region" id="notices" aria-label="Notices"></div>`,
      script: `for (const words of ['First', 'Second', 'Third'])
        Forma.notify(find('#notices'), words, { duration: 0 });`,
      before: () => rest(page),
      control: '[data-fui="toast"]:has-text("Third") [data-part="dismiss"]',
      same: () =>
        [...document.querySelectorAll('[data-fui="toast"]')].map((node) => node.innerText.trim()),
      styles: true,
    });
    expect(found.length).toBeGreaterThan(0);
  }),

  ...Object.fromEntries(
    ['checkbox', 'radio', 'switch'].map((id) => [
      id,
      inHtml(async (tools) => {
        const { expect } = tools;
        const type = id === 'radio' ? 'radio' : 'checkbox';
        const found = await threeWays(tools, {
          html: `<label><input type="${type}" data-fui="${id}" ${id === 'switch' ? 'role="switch"' : ''}> Print</label>`,
          control: 'input',
          key: ' ',
          same: () => document.querySelector('input').checked,
          styles: true,
        });
        expect(found).toEqual(expect.arrayContaining([expect.stringContaining('::before')]));
      }),
    ]),
  ),

  tabs: inHtml(async (tools) => {
    const { expect } = tools;
    const tab = (name, on) => `<button role="tab" id="${name}" aria-controls="${name}-panel"
      aria-selected="${on}">${name}</button>`;
    const panel = (name) =>
      `<div role="tabpanel" id="${name}-panel" aria-labelledby="${name}">${name}</div>`;
    const found = await threeWays(tools, {
      html: `<div data-fui="tabs"><div role="tablist" aria-label="Views">${tab('All', true)}${tab('Open', false)}</div>
        ${panel('All')}${panel('Open')}</div>`,
      control: '#Open',
      same: () => document.querySelector('[role="tabpanel"]:not([hidden])').id,
      styles: true,
    });
    expect(found.length).toBeGreaterThan(0);
  }),

  pillbox: inHtml(async (tools) => {
    const { expect } = tools;
    const box = (name) =>
      `<label><input data-fui="checkbox" type="checkbox" value="${name}" checked> ${name}</label>`;
    const found = await threeWays(tools, {
      html: `<fieldset data-fui="pillbox"><legend>Teams</legend><details><summary>Assign</summary>
        <div data-part="choices">${['Copy', 'Photo', 'Audio'].map(box).join('')}</div></details>
        <div data-part="pills"></div></fieldset>`,
      control: '[data-part="pills"] > button:nth-child(1)',
      same: () => document.querySelector('[data-part="pills"]').innerText,
    });
    expect(found.length).toBeGreaterThan(0);
  }),

  carousel: inHtml(async (tools) => {
    const { expect } = tools;
    const found = await threeWays(tools, {
      html: `<section data-fui="carousel" aria-label="Photos"><div data-part="track" tabindex="0">
          ${[1, 2, 3].map((n) => `<div style="flex: 0 0 100%; block-size: 6rem">${n}</div>`).join('')}</div>
          <div data-part="markers" data-kind="dots">${[0, 1, 2]
            .map(
              (n) => `<button type="button" data-slide-to="${n}" aria-label="Photo ${n}"></button>`,
            )
            .join('')}</div></section>`,
      control: '[data-slide-to="1"]',
      same: () => document.querySelector('[data-slide-to][aria-current]').dataset.slideTo,
      styles: true,
    });
    expect(found.length).toBeGreaterThan(0);
  }),

  'file-upload': inHtml(async (tools) => {
    const { expect, page } = tools;
    const files = ['one', 'two', 'three'].map((name) => ({
      name: name + '.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(name),
    }));
    const found = await threeWays(tools, {
      html: `<div data-fui="file-upload"><label for="files">Files</label><div data-part="dropzone">
        <strong>Add files</strong><input multiple type="file" id="files"></div><ul data-part="files"></ul>
        <p data-part="status" role="status"></p></div>`,
      before: () => page.locator('#files').setInputFiles(files),
      control: '[data-part="files"] > li:nth-child(1) button',
      same: () => document.querySelector('[data-part="files"]').innerText,
    });
    expect(found.length).toBeGreaterThan(0);
  }),

  async button(tools) {
    const { expect, page, mode } = tools;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // A page that catches the error itself has asked for no tick, so none may say that it worked.
    for (const [works, ticks] of [
      [true, true],
      [false, true],
      [true, false],
    ]) {
      // It ends when the test says so, however busy the machine is.
      const work = `new Promise((done, fail) => (window.finish = () => ${works ? 'done()' : "fail('refused')"}))`;
      if (mode === 'HTML')
        await open(
          tools,
          `<button type="button" data-fui="button" data-busy="auto" ${ticks ? 'data-done-tick' : ''}>Publish</button>`,
          `find('button').addEventListener('fui:action', (event) => event.detail.waitUntil(${work}));`,
        );
      else {
        await open(tools, '');
        await mount(
          tools,
          `return <Button doneTick={${ticks}} onClick={() => ${work}}>Publish</Button>;`,
        );
      }
      const button = page.getByRole('button');
      await button.evaluate((node) => {
        // What nobody has caught belongs to the page.
        for (const type of ['error', 'unhandledrejection'])
          window.addEventListener(type, (event) => event.preventDefault());
        window.ticks = [];
        new MutationObserver(() => window.ticks.push(node.dataset.tick)).observe(node, {
          attributes: true,
        });
      });
      // The code of the tick has come before the first press.
      await page.waitForLoadState('networkidle');
      await button.click();
      await expect(button).toHaveAttribute('aria-busy', 'true');
      await page.evaluate(() => window.finish());
      await expect(button).not.toHaveAttribute('aria-busy', 'true');
      await settle(page);
      expect(await page.evaluate(() => window.ticks.includes('on'))).toBe(works && ticks);
      await expect(button).toHaveText('Publish');
      await expect(button).not.toHaveAttribute('data-tick');
    }
  },
};
