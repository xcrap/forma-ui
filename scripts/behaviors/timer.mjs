/*
  A clock that the check holds in its hand: it stands still until it is told to go on, and
  `fastForward` is a page that has slept.
*/

import { inChromium } from '../engine.mjs';
import { only } from '../catalog-browser.mjs';
import { runScene } from '../behavior-fixture.mjs';
import { mount } from './react.mjs';
import { plain, silent } from './standards.mjs';

const timer = (more = 'data-duration="10:00"', time = '10:00', id = 'timer') =>
  `<div data-fui="timer" id="${id}" role="timer" aria-label="Focus" ${more}>` +
  `<span data-part="label">Focus</span><time data-part="time">${time}</time>` +
  `<span data-part="note">of 10:00</span></div>`;
const buttons = ['toggle', 'start', 'pause', 'restart', 'reset', 'add']
  .map((name) => `<button type="button" commandfor="timer" command="--${name}">${name}</button>`)
  .join('');

/** The timer has started, and from now on the time stands still. */
async function hold(page) {
  await page.locator('[data-fui="timer"][data-state]').last().waitFor();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
}
/** Writes down what is said, what the timer tells, and how often it waits or draws. */
async function open(page, html, options) {
  await page.clock.resume();
  await plain(page, html, options);
  await hold(page);
  await page.evaluate(() => {
    window.heard = [];
    window.told = [];
    window.waits = 0;
    Element.prototype.ariaNotify = (words) => window.heard.push(words);
    for (const type of ['fui:timer-change', 'fui:timer-done'])
      document.addEventListener(type, ({ detail }) =>
        window.told.push(detail ? `${detail.state} ${detail.left} of ${detail.duration}` : 'over'),
      );
    for (const name of ['setTimeout', 'setInterval', 'requestAnimationFrame']) {
      const own = window[name];
      window[name] = (...all) => {
        window.waits++;
        return own(...all);
      };
    }
  });
}
const taken = (page, name) => page.evaluate((from) => window[from].splice(0), name);
const waits = (page) => page.evaluate(() => [window.waits, (window.waits = 0)][0]);
const look = (page, selector = '#timer') =>
  page.locator(selector).evaluate((root) => ({
    state: root.dataset.state,
    time: root.querySelector('time').textContent,
    machine: root.querySelector('time').dateTime,
    edge: Number(root.querySelector('[data-part="ring"]').style.getPropertyValue('--_timer-edge')),
  }));
/** What has changed reaches the script a moment later. */
const change = (page, run) =>
  page.locator('#timer').evaluate(async (root, code) => {
    new Function('root', code)(root);
    await null;
  }, run);

const checks = {
  'it counts from a point in time': async ({ page, expect }) => {
    await open(page, timer() + buttons);
    const press = (name) => page.getByRole('button', { name, exact: true }).click();
    expect(await look(page)).toEqual({
      state: 'ready',
      time: '10:00',
      machine: 'PT600S',
      edge: 60,
    });
    expect(await waits(page), 'nothing to wait for').toBe(0);
    await press('start');
    await page.clock.runFor(4_900);
    expect(await look(page)).toMatchObject({ state: 'running', time: '9:56' });
    expect(await waits(page), 'once a second, and no frames').toBeLessThan(7);
    // The laptop was closed, and all that it missed comes as one tick.
    await page.clock.fastForward(200_100);
    expect(await look(page)).toMatchObject({ time: '6:35', machine: 'PT395S', edge: 40 });
    await page.clock.runFor(300);
    await press('pause');
    await waits(page);
    await page.clock.runFor(60_000);
    expect(await look(page)).toMatchObject({ state: 'paused', time: '6:35' });
    await expect(page.locator('[data-part="status"]')).toHaveText('Paused');
    expect(await waits(page), 'nothing while it waits').toBe(0);
    // The part of a second that was left is still there.
    await press('toggle');
    await page.clock.runFor(690);
    expect((await look(page)).time).toBe('6:35');
    await page.clock.runFor(30);
    expect((await look(page)).time).toBe('6:34');
    expect(await taken(page, 'told')).toEqual([
      'running 600 of 600',
      'paused 395 of 600',
      'running 395 of 600',
    ]);
    // Out of the page it does not wait for anything, and in the page again it has gone on.
    await page.evaluate(() => {
      window.away = document.querySelector('#timer');
      window.away.remove();
    });
    await expect.poll(() => page.evaluate(() => window.away.children.length)).toBe(3);
    await waits(page);
    await page.clock.runFor(10_000);
    expect(await waits(page), 'nothing out of the page').toBe(0);
    await page.evaluate(() => document.body.prepend(window.away));
    await expect.poll(async () => (await look(page)).time).toBe('6:24');
  },

  'a hidden page waits once, for the end': async ({ page, expect }) => {
    await open(page, timer('data-duration="600" data-left="1:00"', '1:00'));
    await change(page, 'root.dataset.running = ""');
    const hide = (hidden) =>
      page.evaluate((next) => {
        Object.defineProperty(document, 'hidden', { value: next, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await page.clock.runFor(2_500);
    await hide(true);
    await waits(page);
    await page.clock.runFor(30_000);
    expect(await waits(page)).toBe(0);
    await hide(false);
    expect(await look(page)).toMatchObject({ state: 'running', time: '0:28' });
    await hide(true);
    await page.clock.runFor(27_600);
    expect(await taken(page, 'told')).toEqual(['running 60 of 600', 'done 0 of 600', 'over']);
    expect(await taken(page, 'heard')).toEqual(['Focus: Done']);
  },

  'the last ten seconds, and the end': async ({ page, expect }) => {
    await open(page, timer('data-duration="600" data-left="12"', '0:12') + buttons);
    await change(page, 'root.dataset.running = ""');
    await taken(page, 'told');
    await page.clock.runFor(1_100);
    expect(await look(page)).toMatchObject({ time: '0:11', edge: 2 });
    expect(await taken(page, 'heard')).toEqual([]);
    await page.clock.runFor(1_000);
    expect(await look(page), 'the whole ring once more').toMatchObject({ time: '10', edge: 60 });
    await page.clock.runFor(3_000);
    expect(await look(page)).toMatchObject({ time: '7', edge: 42 });
    expect(await taken(page, 'heard'), 'once, and not every second').toEqual([
      'Focus: 10 seconds left',
    ]);
    await expect(page.locator('#timer')).toHaveAttribute('data-last', '');
    await page.clock.runFor(8_000);
    expect(await look(page)).toMatchObject({ state: 'done', machine: 'PT0S', edge: 0 });
    expect(await taken(page, 'heard')).toEqual(['Focus: Done']);
    expect(await taken(page, 'told')).toEqual(['done 0 of 600', 'over']);
    await expect(page.locator('[data-part="done"]')).toBeVisible();
    await expect(page.locator('[data-part="status"]')).toHaveText(/^10 min|^10:00$/);
    await expect(page.locator('[data-part="note"]')).toBeHidden();
    await expect(page.locator('[data-part="time"]')).toBeHidden();
    await waits(page);
    await page.clock.runFor(5_000);
    expect(await waits(page), 'nothing after the end').toBe(0);
    // Started again it starts over, and more time goes on from the end.
    await page.getByRole('button', { name: 'toggle' }).click();
    expect(await look(page)).toMatchObject({ state: 'running', time: '10:00', edge: 60 });
    await change(page, 'root.dataset.left = 0');
    expect((await look(page)).state).toBe('done');
    await page.getByRole('button', { name: 'add' }).click();
    expect(await look(page)).toMatchObject({ state: 'running', time: '1:00' });
    await expect(page.locator('[data-part="note"]')).toHaveText('of 11:00');
  },

  'what the page writes, and what a button does': async ({ page, expect }) => {
    await open(page, timer('data-duration="10:00" data-left="6:40"', '6:40') + buttons);
    const press = (name) => page.getByRole('button', { name, exact: true }).click();
    const seen = async () => {
      const { state, time, edge } = await look(page);
      return `${state} ${time} ${edge}`;
    };
    expect(await seen()).toBe('ready 6:40 40');
    await press('add');
    expect(await seen()).toBe('ready 7:40 42');
    await page.getByRole('button', { name: 'add' }).evaluate((node) => (node.value = '-1:00'));
    await press('add');
    expect(await seen()).toBe('ready 6:40 40');
    await change(page, 'root.dataset.duration = 660');
    expect(await seen(), 'what is over stays over').toBe('ready 7:40 42');
    await change(page, 'root.dataset.running = ""');
    // A tick comes a few milliseconds after its second.
    await page.clock.runFor(10_010);
    expect(await seen()).toBe('running 7:30 41');
    await change(page, 'root.dataset.left = "6:40"');
    expect(await seen(), 'the same time once more').toBe('running 6:40 37');
    await change(page, 'delete root.dataset.running; root.dataset.count = "up"');
    expect(await seen()).toBe('paused 4:20 24');
    await press('reset');
    expect(await seen()).toBe('ready 0:00 0');
    await press('restart');
    await page.clock.runFor(655_010);
    expect(await seen(), 'no second ring on the way up').toBe('running 10:55 60');
    await change(page, 'root.dataset.duration = "1:30:00"; root.dataset.count = "down"');
    expect(await seen()).toBe('running 1:19:05 53');
    await expect(page.locator('#timer')).toHaveAttribute('data-long', '');
    await change(page, 'root.dataset.face = "line"');
    expect((await look(page)).edge).toBeCloseTo((4745 / 5400) * 60, 1);
    // Before a script of ours, without one, and where the browser does not know commands.
    await silent(page, timer(), async (tab) => {
      await expect(tab.getByRole('timer', { name: 'Focus' })).toHaveText('Focus10:00of 10:00');
    });
    const old = await page.addInitScript(() => {
      delete HTMLButtonElement.prototype.commandForElement;
      addEventListener('command', (event) => event.stopImmediatePropagation(), true);
    });
    await open(page, timer() + buttons);
    await press('toggle');
    expect(await seen()).toBe('running 10:00 60');
    await press('toggle');
    expect(await seen()).toBe('paused 10:00 60');
    await old.dispose();
  },

  'a key, less motion, own colors and the other direction': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const moves = () =>
      page.locator('#timer').evaluate((root) =>
        root
          .getAnimations({ subtree: true })
          .filter(({ effect }) => effect.getComputedTiming().duration)
          .flatMap(({ transitionProperty, effect }) =>
            transitionProperty
              ? [transitionProperty]
              : effect.getKeyframes().flatMap((frame) => Object.keys(frame)),
          )
          .filter((name) => /timer|scale|rotate|transform|clip/.test(name)),
      );
    const act = async (run) => {
      await open(page, timer('data-duration="10:00" data-left="6:40"', '6:40') + buttons);
      await run(page.getByRole('button', { name: 'add' }));
      expect((await look(page)).time).toBe('7:40');
      return moves();
    };
    expect(await act((button) => button.click())).toEqual(
      expect.arrayContaining(['--_timer-edge', 'rotate', 'transform']),
    );
    expect(await act((button) => button.press('Enter')), 'a key').toEqual([]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await act((button) => button.click()), 'less motion').toEqual([]);
    if (inChromium) {
      await page.emulateMedia({ forcedColors: 'active' });
      const colors = await page.locator('#timer').evaluate((root) => {
        const ink = (part) => getComputedStyle(root.querySelector(`[data-part="${part}"]`)).stroke;
        return ink('hand') !== ink('marks');
      });
      expect(colors, 'the hand has its own color').toBe(true);
      await page.emulateMedia({ forcedColors: 'none' });
    }
    // A clock turns the same way in every language.
    await open(
      page,
      `<div dir="rtl" lang="ar">${timer('data-duration="90" data-left="45"')}</div>`,
    );
    const places = await page.locator('#timer').evaluate((root) => {
      const time = root.querySelector('time');
      const range = document.createRange();
      range.setStart(time.firstChild, 0);
      range.setEnd(time.firstChild, 1);
      return [
        time.textContent,
        range.getBoundingClientRect().x < time.getBoundingClientRect().x + 5,
        getComputedStyle(root.querySelector('[data-part="hand"]')).rotate,
      ];
    });
    expect(places).toEqual(['0:45', true, '180deg']);
  },

  'in a line, with large letters and on a small screen': async ({ page, expect }) => {
    const inline = (more) =>
      `<p>Undo in <span data-fui="timer" id="timer" data-layout="inline" ${more}>` +
      '<time data-part="time">0:08</time></span> or not</p><p>Undo in 0:08 or not</p>';
    await open(page, inline('data-duration="10" data-left="8"'));
    const [own, other] = await page
      .locator('p')
      .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height));
    expect(Math.abs(own - other), 'the line is as high as any other').toBeLessThan(0.6);
    expect((await look(page)).edge).toBe(48);
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, timer('data-duration="10:00" data-size="lg"'), {
      style: 'html{font-size:200%}',
    });
    const fits = await page.locator('#timer').evaluate((root) => {
      const { width } = root.getBoundingClientRect();
      return [
        width < 320,
        document.documentElement.scrollWidth <= 320,
        root.querySelector('time').getBoundingClientRect().width < width * 0.8,
      ];
    });
    expect(fits).toEqual([true, true, true]);
  },
};

const inReact = {
  'the props decide, or the component does': async (tools) => {
    const { page, expect } = tools;
    await mount(
      tools,
      `const [running, setRunning] = useState(false);
       const [duration, setDuration] = useState(600);
       const [locked, lock] = useState(false);
       const ref = (node) => { if (node) window.node = node; };
       return <>
         <Timer ref={ref} id="timer" className="own" data-more="1" label="Focus" duration={duration}
           left={400} running={running} parts={{ note: { className: 'soft' } }}
           onRunningChange={(next) => { said.push(next); if (!locked) setRunning(next); }}
           onDone={() => said.push('done')} />
         <Timer id="own" layout="inline" aria-label="Undo" duration={10} defaultRunning
           onRunningChange={(next) => said.push('own ' + next)} />
         <button type="button" onClick={() => setRunning(!running)}>Toggle</button>
         <button type="button" onClick={() => setDuration(duration + 60)}>Add</button>
         <button type="button" onClick={() => lock(!locked)}>Lock</button>
       </>;`,
    );
    const press = (name) => page.getByRole('button', { name, exact: true }).click();
    const root = page.getByRole('timer', { name: 'Focus' });
    await hold(page);
    expect(await look(page)).toMatchObject({ state: 'ready', time: '6:40', edge: 40 });
    expect(
      await root.evaluate((node) => [node === window.node, node.className, node.dataset.more]),
    ).toEqual([true, 'own', '1']);
    await expect(root.locator('.soft')).toHaveText('of 10:00');
    await press('Toggle');
    await page.clock.runFor(1_200);
    expect(await look(page)).toMatchObject({ state: 'running', time: '6:39' });
    expect(await look(page, '#own')).toMatchObject({ state: 'running' });
    await press('Add');
    expect(await look(page)).toMatchObject({ state: 'running', time: '7:39' });
    await expect(root.locator('.soft')).toHaveText('of 11:00');
    // A command asks, as a key or a script would, and the page can say no.
    const ask = (command) =>
      root.evaluate(
        (node, name) => node.dispatchEvent(Object.assign(new Event('command'), { command: name })),
        command,
      );
    await press('Lock');
    await ask('--pause');
    await expect.poll(async () => (await look(page)).state).toBe('running');
    await press('Lock');
    await ask('--pause');
    await expect(root).toHaveAttribute('data-state', 'paused');
    await expect(root).not.toHaveAttribute('data-running');
    await press('Toggle');
    await page.clock.fastForward(480_000);
    await expect(root).toHaveAttribute('data-state', 'done');
    await expect
      .poll(() => page.evaluate(() => window.said))
      .toEqual([false, false, 'own false', false, 'done']);
  },

  'the server writes the first look': async ({ page, expect }) => {
    await page.clock.resume();
    await runScene(
      page,
      'React',
      `import { StrictMode } from 'react';
       import { renderToString } from 'react-dom/server.browser';
       import { hydrateRoot } from 'react-dom/client';
       import { Timer, Words } from 'formafui/react';
       const Scene = () => <StrictMode>
         <Timer id="timer" label="Focus" duration={600} left={400} />
         <Words lang="pt" words={{ timer: { ofLabel: 'de {time}', pausedLabel: 'Em pausa' } }}>
           <div lang="pt"><Timer id="long" face="line" count="up" duration={5400} left={1800} /></div>
         </Words>
         <Timer id="last" duration={60} left={8} defaultRunning note={null} />
       </StrictMode>;
       const host = document.createElement('div');
       host.innerHTML = renderToString(<Scene />);
       document.body.replaceChildren(host);
       window.said = [];
       console.error = (...words) => window.said.push(words.join(' '));
       window.start = () => {
         window.root = hydrateRoot(host, <Scene />, {
           onRecoverableError: (fault) => window.said.push(String(fault)),
         });
       };`,
    );
    const shape = () =>
      page.locator('[data-fui="timer"]').evaluateAll((all) =>
        all.map((root) => ({
          text: root.innerText.replace(/\s+/g, ' ').trim(),
          ring: root.querySelector('[data-part="ring"]').innerHTML,
          edge: root
            .querySelector('[data-part="ring"]')
            .style.getPropertyValue('--_timer-edge')
            .trim(),
          looks: ['last', 'long'].map((name) => name in root.dataset),
        })),
      );
    const before = await shape();
    expect(before.map(({ text, edge, looks }) => [text, edge, ...looks])).toEqual([
      ['Focus 6:40 of 10:00', '40', false, false],
      ['1:00:00 de 1:30:00', '40', false, true],
      ['8', '48', true, false],
    ]);
    await page.evaluate(() => window.start());
    await expect(page.locator('[data-part="status"]')).toHaveCount(3);
    expect(await shape(), 'the script draws the same').toEqual(before);
    // It draws the same ring by itself where React has not.
    const drawn = await page.evaluate(async () => {
      const { enhance } = await import('/forma/src/index.js');
      const root = document.createElement('div');
      root.innerHTML =
        '<div data-fui="timer" data-duration="5"><time data-part="time"></time></div>';
      document.body.append(root);
      enhance(root);
      while (!root.querySelector('[data-part="ring"]')) await new Promise((r) => setTimeout(r, 10));
      return root.querySelector('[data-part="ring"]').innerHTML;
    });
    expect(drawn).toBe(before[0].ring);
    await page.locator('#long').evaluate((node) => {
      node.dataset.running = '';
      return Promise.resolve().then(() => node.removeAttribute('data-running'));
    });
    await expect(page.locator('#long [data-part="status"]')).toHaveText('Em pausa');
    await page.evaluate(() => window.root.unmount());
    expect(await page.evaluate(() => window.said)).toEqual([]);
  },
};

export const fixture = true;

const all = (mode, cases) =>
  only(mode, async (tools) => {
    await tools.page.clock.install();
    for (const [name, run] of Object.entries(cases))
      await run(tools).catch((error) => {
        throw new Error(name + ': ' + error.message);
      });
  });
export default {
  timer: Object.assign(
    (tools) => (tools.mode === 'HTML' ? all('HTML', checks) : all('React', inReact))(tools),
    { modes: ['HTML', 'React'] },
  ),
};
