/*
  The dial and its needle. The number is the next one from the start, whatever is drawn over it, and
  at rest nothing is left of what was drawn. The frames of a movement come when a check asks for them,
  so a busy machine changes nothing.
*/

import { inChromium } from '../engine.mjs';
import { only } from '../catalog-browser.mjs';
import { runScene } from '../behavior-fixture.mjs';
import { mount } from './react.mjs';
import { plain, silent } from './standards.mjs';

const byHand = (page) =>
  page.addInitScript(() => {
    const waiting = new Map();
    const ask = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    let id = 0;
    let now = 0;
    window.held = false;
    window.requestAnimationFrame = (run) => (window.held ? (waiting.set(--id, run), id) : ask(run));
    window.cancelAnimationFrame = (which) => (which < 0 ? waiting.delete(which) : cancel(which));
    const clock = performance.now.bind(performance);
    performance.now = () => (window.held ? now : clock());
    /** Lets time pass, and says how many asked for this frame. */
    window.pass = (time) => {
      now += time;
      const all = [...waiting.values()];
      waiting.clear();
      for (const run of all) run(now);
      return all.length;
    };
    /** What a browser knows about its elements comes with the next picture. */
    window.settled = () =>
      new Promise((done) => ask(() => ask(() => setTimeout(done)))).then(() => {
        window.held = true;
      });
  });

const dial = ({
  value = 64,
  min = 0,
  max = 100,
  unit = 'Mbps',
  look = '',
  meter = '',
  more = '',
} = {}) =>
  `<div data-fui="dial" ${look}><label for="speed${more}">Upload</label>
   <span data-part="value"><b>${value}</b> ${unit}</span>
   <meter id="speed${more}" min="${min}" max="${max}" value="${value}" ${meter}></meter></div>`;

/** Draws it, and waits until it is there and known to be in view. */
async function show(page, html) {
  await page.evaluate(() => {
    window.held = false;
  });
  await plain(page, html);
  await page.locator('[data-fui="dial"][data-mounted]').first().waitFor();
  await page.evaluate(() => window.settled());
}
/** Changes the meter as a page does, and lets the script see it. */
const set = (page, values) =>
  page.evaluate(async (all) => {
    for (const meter of document.querySelectorAll('meter')) Object.assign(meter, all);
    await new Promise((done) => setTimeout(done));
  }, values);
const pass = (page, time, times = 1) =>
  page.evaluate(
    ([step, count]) => {
      let asked = 0;
      for (let i = 0; i < count; i++) asked += window.pass(step);
      return asked;
    },
    [time, times],
  );
const seen = (page) =>
  page.evaluate(() => {
    const root = document.querySelector('[data-fui="dial"]');
    const number = root.querySelector('[data-part="value"] > b');
    const face = root.querySelector('[data-part="face"]');
    return {
      text: number.textContent,
      words: root.querySelector('meter').getAttribute('aria-valuetext'),
      level: root.dataset.level,
      drawn: number.dataset.count,
      needle: Math.round(parseFloat(getComputedStyle(face.querySelector('i')).rotate) * 10) / 10,
      moving: face.querySelectorAll('[style*="--_dial-"]').length,
      marks: Array.from(face.querySelectorAll('span'), (mark) => mark.textContent).join(' '),
    };
  });
const angle = (share) => Math.round((225 + share * 270) * 10) / 10;

const checks = {
  'the number is the next one at once, and the needle goes there': async ({ page, expect }) => {
    await show(page, dial());
    expect(await seen(page)).toMatchObject({ text: '64', words: '64 Mbps', needle: angle(0.64) });
    await set(page, { value: 14 });
    // Still where it was, to look at. To hear and to copy it is the next one.
    expect(await seen(page)).toMatchObject({
      text: '14',
      words: '14 Mbps',
      drawn: '64',
      needle: angle(0.64),
    });
    await pass(page, 16, 6);
    const half = await seen(page);
    expect(half.text).toBe('14');
    expect(Number(half.drawn)).toBeGreaterThan(20);
    expect(Number(half.drawn)).toBeLessThan(60);
    expect(half.needle).toBeLessThan(angle(0.6));
    // It turns round on the way, from where it is.
    await set(page, { value: 90 });
    expect(await seen(page)).toMatchObject({ text: '90', drawn: half.drawn, needle: half.needle });
    await pass(page, 16, 1);
    expect(Math.abs((await seen(page)).needle - half.needle), 'without a jump').toBeLessThan(20);
    let far = 0;
    let most = 0;
    for (let i = 0; i < 30; i++) {
      await pass(page, 16);
      const now = await seen(page);
      far = Math.max(far, now.needle);
      most = Math.max(most, Number(now.drawn ?? 0));
    }
    expect(far, 'a little past its value').toBeGreaterThan(angle(0.9));
    expect(far).toBeLessThan(angle(0.95));
    expect(most, 'the number does not').toBe(90);
    // And then there is nothing left to do.
    await pass(page, 16, 60);
    expect(await pass(page, 16)).toBe(0);
    expect(await seen(page)).toMatchObject({ drawn: undefined, moving: 0, needle: angle(0.9) });
  },

  'one frame for a value that is far away, and none while it stays': async ({ page, expect }) => {
    await show(page, dial());
    await set(page, { value: 64 });
    expect(await pass(page, 16), 'the same value').toBe(0);
    await set(page, { value: 80 });
    // As after a tab was in the background.
    await pass(page, 5000);
    await pass(page, 5000);
    expect(await pass(page, 16)).toBe(0);
    expect(await seen(page)).toMatchObject({ text: '80', drawn: undefined, needle: angle(0.8) });
  },

  'it is there at once after a key, out of view and with less motion': async ({ page, expect }) => {
    await show(page, '<button type="button">More</button>' + dial());
    await page.evaluate(() => {
      document.querySelector('button').onclick = () => (document.querySelector('meter').value += 9);
    });
    await page.locator('button').press('Enter');
    await expect(page.locator('b')).toHaveText('73');
    expect(await pass(page, 16), 'a key').toBe(0);
    expect(await seen(page)).toMatchObject({ needle: angle(0.73), moving: 0 });
    await page.locator('button').click();
    await expect(page.locator('b')).toHaveText('82');
    expect(await pass(page, 16), 'a mouse').toBe(1);

    // It leaves the view on its way.
    await page.evaluate(async () => {
      document.body.style.paddingBlockStart = '3000px';
      window.held = false;
      await window.settled();
    });
    await pass(page, 16);
    expect(await pass(page, 16), 'out of view').toBe(0);
    await set(page, { value: 20 });
    expect(await pass(page, 16), 'out of view').toBe(0);
    expect(await seen(page)).toMatchObject({ text: '20', needle: angle(0.2), moving: 0 });

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await show(page, dial());
    await set(page, { value: 20 });
    await pass(page, 16);
    expect(await seen(page)).toMatchObject({ needle: angle(0.2), moving: 0, drawn: undefined });
    const faded = await page
      .locator('[data-part="face"]')
      .evaluate((face) =>
        face.getAnimations().map(({ effect }) => effect.getKeyframes()[1].opacity),
      );
    expect(faded).toEqual(['1']);
    expect(await pass(page, 16)).toBe(0);
    // Many values are one fade and no flicker, and a time of the page moves nothing either.
    await page.locator('[data-fui="dial"]').evaluate((root) => {
      root.style.setProperty('--fui-dial-duration', '1s');
      window.fades = 0;
      const { animate } = Element.prototype;
      Element.prototype.animate = function (...all) {
        window.fades++;
        return animate.apply(this, all);
      };
    });
    await pass(page, 2000);
    for (const value of [30, 70, 40, 60]) {
      await set(page, { value });
      await pass(page, 100);
      expect(await seen(page)).toMatchObject({ needle: angle(value / 100), moving: 0 });
    }
    expect(await page.evaluate(() => window.fades)).toBe(1);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  },

  'the thresholds of the meter pick the level': async ({ page, expect }) => {
    const levels = async (meter) => {
      await show(page, dial({ meter }));
      const found = [];
      for (const value of [10, 50, 95]) {
        await set(page, { value });
        found.push((await seen(page)).level ?? 'fine');
      }
      return found.join(' ');
    };
    expect(await levels('low="20" high="90" optimum="0"')).toBe('fine warning danger');
    expect(await levels('low="20" high="90" optimum="100"')).toBe('danger warning fine');
    expect(await levels('low="20" high="90"')).toBe('warning fine warning');
    expect(await levels('')).toBe('fine fine fine');
    // They can move by themselves.
    await set(page, { high: 90, low: 50, optimum: 0 });
    expect((await seen(page)).level).toBe('danger');
    // A tone wins, and the ring takes the color that the needle has.
    const inks = async (look) => {
      await show(page, dial({ value: 95, look, meter: 'low="20" high="90" optimum="0"' }));
      return page.evaluate(() => [
        getComputedStyle(document.querySelector('[data-part="face"] > i')).backgroundColor,
        getComputedStyle(document.querySelector('svg + svg')).stroke,
      ]);
    };
    const danger = await inks('');
    const info = await inks('data-tone="info"');
    expect(danger[0]).toBe(danger[1]);
    expect(info[0]).toBe(info[1]);
    expect(info[0]).not.toBe(danger[0]);
  },

  'numbers in the language of the page, and a scale': async ({ page, expect }) => {
    const kinds = [
      ['en', 'data-scale="4"', '1,150', '0 375 750 1,125 1,500'],
      ['de', 'data-scale="2"', '1.150', '0 750 1.500'],
      ['ar-EG', 'data-scale="2"', '١٬١٥٠', '٠ ٧٥٠ ١٬٥٠٠'],
      ['en', 'data-digits="1" data-scale="2"', '1,150.0', '0 750 1,500'],
      ['en', 'data-notation="compact" data-scale="3"', '1.2K', '0 500 1K 1.5K'],
      ['en', '', '1,150', ''],
    ];
    for (const [lang, look, text, marks] of kinds) {
      await show(page, `<div lang="${lang}">${dial({ value: 0, unit: 'rpm', look })}</div>`);
      await set(page, { max: 1500, value: 1150 });
      expect(await seen(page), lang + ' ' + look).toMatchObject({
        text,
        words: text + ' rpm',
        marks,
      });
    }
    await page.locator('[data-fui="dial"]').evaluate((root) => (root.dataset.scale = '3'));
    await expect.poll(async () => (await seen(page)).marks).toBe('0 500 1,000 1,500');
    // Decimals stay the same on the way, so the number does not jump.
    await show(page, dial({ value: 2.5 }));
    await set(page, { value: 40.5 });
    await pass(page, 16, 5);
    expect((await seen(page)).drawn).toMatch(/^\d+\.\d$/);
    // The number gets smaller for its longest value, and not larger again for the next one.
    const size = () => page.locator('b').evaluate((b) => getComputedStyle(b).fontSize);
    const small = await size();
    await set(page, { value: 41 });
    expect(await size()).toBe(small);
    // The number keeps off the scale. Written short, the longest one is between the two ends: 482K.
    for (const size of ['md', 'lg'])
      for (const [min, max, value, notation = 'standard'] of [
        [0, 100, 100],
        [-50, 50, -38],
        [0, 8000, 6480],
        [0, 20_000, 12_500],
        [0, 1_000_000, 482_000, 'compact'],
      ]) {
        const look = `data-scale="4" data-size="${size}" data-notation="${notation}"`;
        await show(page, dial({ min, max, value, look }));
        const apart = await page.evaluate(() => {
          const number = document.querySelector('b').getBoundingClientRect();
          return Math.min(
            ...Array.from(document.querySelectorAll('[data-part="face"] > span'), (mark) => {
              const { left, right, top, bottom } = mark.getBoundingClientRect();
              return Math.max(
                left - number.right,
                number.left - right,
                top - number.bottom,
                number.top - bottom,
              );
            }),
          );
        });
        expect(apart, `${size}: ${value} keeps off the scale`).toBeGreaterThan(0);
      }
    // A third has no end, and there is no minus zero.
    for (const [min, max, marks] of [
      [0, 100, '0 33 67 100'],
      [-0.3, 0.6, '\u22120.3 0 0.3 0.6'],
    ]) {
      await show(page, dial({ value: 0, look: 'data-scale="3"' }));
      await set(page, { min, max });
      expect((await seen(page)).marks).toBe(marks);
    }
  },

  'a value that is over its range, and a range that is none': async ({ page, expect }) => {
    await show(page, dial());
    await page.locator('meter').evaluate((meter) => meter.setAttribute('value', '130'));
    await expect(page.locator('b')).toHaveText('130');
    await pass(page, 16, 90);
    expect(await seen(page)).toMatchObject({ words: '130 Mbps', needle: angle(1), moving: 0 });
    await set(page, { max: 0 });
    expect((await seen(page)).needle).toBe(angle(0));
    await set(page, { min: -20, max: 20, value: -10 });
    await pass(page, 16, 90);
    expect(await seen(page)).toMatchObject({ text: '\u221210', needle: angle(0.25) });
    // What is not a number is 0, as in the meter, and the next one is shown again.
    await show(page, dial());
    for (const value of ['NaN', 'Infinity', '']) {
      await page.locator('meter').evaluate((meter, bad) => meter.setAttribute('value', bad), value);
      await expect(page.locator('b')).toHaveText('0');
      await pass(page, 16, 90);
      expect(await pass(page, 16), value).toBe(0);
      expect(await seen(page), value).toMatchObject({ needle: angle(0), drawn: undefined });
      await set(page, { value: 50 });
      await pass(page, 16, 90);
      expect(await seen(page), value).toMatchObject({ needle: angle(0.5), drawn: undefined });
    }
  },

  'its box is as wide as its ring, also where there is little room': async ({ page, expect }) => {
    await show(
      page,
      `<div style="display: flex; width: 300px">${dial()}<p>${'word '.repeat(40)}</p></div>`,
    );
    const [box, face] = await page.evaluate(() =>
      ['[data-fui="dial"]', '[data-part="face"]'].map(
        (one) => document.querySelector(one).getBoundingClientRect().width,
      ),
    );
    expect(box).toBe(face);
  },

  'words of the page stay, and what came before the script counts': async ({ page, expect }) => {
    await show(page, dial({ meter: 'aria-valuetext="Rather fast"' }));
    await set(page, { value: 70 });
    expect(await seen(page)).toMatchObject({ text: '70', words: 'Rather fast' });
    // The server wrote another number than the meter has.
    await show(page, dial().replace('<b>64', '<b>12'));
    expect(await seen(page)).toMatchObject({ text: '64', words: '64 Mbps' });
    // A dial without a number is a ring.
    await show(page, dial().replace(/<span.*span>/, ''));
    await page.locator('meter').evaluate((meter) => (meter.value = 70));
    await expect(page.locator('meter')).toHaveAttribute('aria-valuetext', '70');
    // Without a meter there is nothing to show.
    await plain(page, '<div data-fui="dial"><label>Upload</label></div>');
    await expect(page.locator('[data-fui="dial"][data-mounted]')).toBeVisible();
    await expect(page.locator('[data-part="face"]')).toHaveCount(0);
  },

  'it goes clockwise in both directions of writing, and starts where it has to': async ({
    page,
    expect,
  }) => {
    for (const dir of ['ltr', 'rtl'])
      for (const [sweep, from, turn] of [
        ['', 225, 270],
        ['full', 0, 360],
        ['half', 270, 180],
      ]) {
        const look = `dir="${dir}" ${sweep && `data-sweep="${sweep}"`} data-scale="4" data-size="lg"`;
        await show(page, dial({ value: 25, look }));
        const places = await page.evaluate(() => {
          const face = document.querySelector('[data-part="face"]');
          const box = face.getBoundingClientRect();
          const middle = [box.x + box.width / 2, box.y + box.height / 2];
          return {
            needle: parseFloat(getComputedStyle(face.querySelector('i')).rotate),
            // Around the middle, from the top on, as on a clock.
            marks: Array.from(face.querySelectorAll('span'), (mark) => {
              const own = mark.getBoundingClientRect();
              const x = own.x + own.width / 2 - middle[0];
              const y = own.y + own.height / 2 - middle[1];
              return own.width ? (Math.atan2(x, -y) * 180) / Math.PI : null;
            }),
          };
        });
        expect(places.needle).toBeCloseTo(from + turn / 4, 1);
        for (const [i, mark] of places.marks.entries()) {
          if (sweep === 'full' && i === 4) expect(mark, 'one place, one number').toBeNull();
          else {
            const away = (((mark - (from + (turn * i) / 4)) % 360) + 540) % 360;
            expect(Math.abs(away - 180), `${dir} ${sweep} ${i}`).toBeLessThan(1);
          }
        }
      }
  },

  'without a script there is a bar, and nothing moves when the ring comes': async ({
    page,
    expect,
  }) => {
    const heights = [];
    for (const look of ['', 'data-sweep="half" data-size="lg"', 'data-sweep="full"'])
      await silent(page, dial({ look }), async (tab) => {
        await expect(tab.getByRole('meter', { name: 'Upload' })).toBeVisible();
        await expect(tab.getByText('64 Mbps')).toBeVisible();
        const bar = await tab.getByRole('meter').boundingBox();
        expect(bar.width).toBeGreaterThan(60);
        heights.push([look, await tab.locator('[data-fui="dial"]').boundingBox()]);
      });
    for (const [look, { width, height }] of heights) {
      await show(page, dial({ look }));
      const box = await page.locator('[data-fui="dial"]').boundingBox();
      expect([box.width, box.height], look).toEqual([width, height]);
      const bar = await page.getByRole('meter', { name: 'Upload' }).boundingBox();
      expect(bar.width).toBeLessThan(2);
    }
  },

  'it leaves nothing behind': async ({ page, expect }) => {
    await show(page, `<div id="a">${dial()}</div><div id="b"></div>`);
    await set(page, { value: 10 });
    await pass(page, 16, 3);
    expect((await seen(page)).drawn).toBeTruthy();
    // Saved on the way and shown again: it is drawn anew, once.
    await page.evaluate(() => {
      document.querySelector('#b').innerHTML = document.querySelector('#a').innerHTML;
    });
    await expect(page.locator('#b [data-mounted]')).toBeAttached();
    await expect(page.locator('#b [data-part="face"]')).toHaveCount(1);
    await expect(page.locator('#b [data-count]')).toHaveCount(0);
    await page.locator('#a meter').evaluate((meter) => {
      window.kept = meter.parentElement;
      window.kept.remove();
    });
    await expect
      .poll(() => page.evaluate(() => window.kept.querySelectorAll('[data-count], svg').length))
      .toBe(0);
    await page.evaluate(() => (window.kept.querySelector('meter').value = 90));
    await pass(page, 16, 3);
    expect(await page.evaluate(() => window.kept.querySelector('b').textContent)).toBe('10');
  },

  'the colors of the system': async ({ page, expect }) => {
    if (!inChromium) return;
    await page.emulateMedia({ forcedColors: 'active' });
    await show(page, dial({ meter: 'low="20" high="60" optimum="0"', look: 'data-scale="2"' }));
    const colors = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('p'));
      const system = (name) => {
        probe.style.cssText = 'forced-color-adjust: none; color: ' + name;
        return getComputedStyle(probe).color;
      };
      const [rest, lit] = document.querySelectorAll('[data-part="face"] > svg');
      const needle = document.querySelector('[data-part="face"] > i');
      const mark = document.querySelector('[data-part="face"] > span');
      return {
        needle: getComputedStyle(needle).backgroundColor === system('Highlight'),
        lit: getComputedStyle(lit).stroke === system('CanvasText'),
        rest: getComputedStyle(rest).stroke !== getComputedStyle(lit).stroke,
        mark: getComputedStyle(mark).color === system('CanvasText'),
      };
    });
    expect(colors).toEqual({ needle: true, lit: true, rest: true, mark: true });
    await page.emulateMedia({ forcedColors: 'none' });
  },
};

const inReact = {
  'the needle follows a value of React, and a key moves nothing': async (tools) => {
    const { page, expect } = tools;
    await page.reload();
    const scene = await mount(
      tools,
      `const [value, setValue] = useState(20);
       const [scale, setScale] = useState();
       const ref = (node) => { window.node = node; };
       return <>
         <button type="button" onClick={() => setValue(value + 30)}>More</button>
         <button type="button" onClick={() => setScale(scale ? undefined : 2)}>Scale</button>
         <Dial ref={ref} className="own" id="load" data-more="1" label="Load" unit="%" value={value}
           low={40} high={90} optimum={0} scale={scale} help="Of all four" style={{ marginBlock: 4 }}
           format={{ minimumFractionDigits: 1 }} parts={{ meter: { 'data-own': 'yes' } }} />
         <Dial label="Fixed" hideLabel valueText="Some" size="sm" value={value} locale="de" max={2000} />
       </>;`,
    );
    const load = scene.getByRole('meter', { name: 'Load' });
    await expect(load).toHaveAccessibleDescription('Of all four');
    await expect(load).toHaveAttribute('data-own', 'yes');
    await expect(scene.locator('#load[data-mounted]')).toBeVisible();
    await page.evaluate(() => window.settled());
    expect(
      await page.evaluate(() => [
        window.node.id,
        window.node.className,
        window.node.dataset.more,
        window.node.style.marginBlock,
      ]),
    ).toEqual(['load', 'own', '1', '4px']);
    const press = (name, how) => scene.getByRole('button', { name })[how]('Enter');
    await scene.getByRole('button', { name: 'More' }).click();
    await expect(load).toHaveAttribute('aria-valuetext', '50.0 %');
    expect(await seen(page)).toMatchObject({ text: '50.0', drawn: '20.0', level: 'warning' });
    expect(await pass(page, 16), 'both of them').toBe(2);
    await pass(page, 16, 90);
    expect(await seen(page)).toMatchObject({ drawn: undefined, moving: 0, needle: angle(0.5) });
    await press('More', 'press');
    await expect(load).toHaveAttribute('aria-valuetext', '80.0 %');
    expect(await pass(page, 16), 'a key').toBe(0);
    // The words of a prop stay as they are, and React keeps its scale.
    await expect(scene.getByRole('meter', { name: 'Fixed' })).toHaveAttribute(
      'aria-valuetext',
      'Some',
    );
    for (const marks of ['0 50 100', '', '0 50 100']) {
      await press('Scale', 'press');
      await expect.poll(async () => (await seen(page)).marks).toBe(marks);
    }
  },

  'the server draws all of it, and the page has the last word on the language': async (tools) => {
    const { page, expect } = tools;
    await page.reload();
    await runScene(
      page,
      'React',
      `import { renderToString } from 'react-dom/server.browser';
       import { hydrateRoot } from 'react-dom/client';
       import { Dial, Words } from 'formafui/react';
       const Scene = () => <>
         <Words lang="pt-PT"><div lang="pt-PT"><Dial label="A" value={1234.5} max={2469} scale={2} /></div></Words>
         <Dial label="B" value={1234.5} max={2000} unit="rpm" />
         <Dial label="C" value={1234.5} max={2000} locale="de" low={100} high={1000} optimum={0} />
         <Dial label="D" value={130} />
         <Dial label="E" value={0 / 0} />
       </>;
       const host = document.createElement('div');
       host.innerHTML = renderToString(<Scene />);
       document.body.replaceChildren(host);
       window.said = [];
       console.error = (...words) => window.said.push(words.join(' '));
       window.start = (lang) => {
         document.documentElement.lang = lang;
         window.root = hydrateRoot(host, <Scene />, {
           onRecoverableError: (fault) => window.said.push(String(fault)),
         });
       };`,
    );
    const texts = () =>
      page
        .locator('[data-part="value"] > b')
        .evaluateAll((all) => all.map((one) => one.textContent.replace(/\s/g, ' ')));
    expect(await texts()).toEqual(['1234,5', '1,234.5', '1.234,5', '130', '0']);
    // Over a range without thresholds, which has no level for the browser either.
    await expect(page.locator('[data-level]')).toHaveCount(1);
    const third = page.locator('[data-fui="dial"]').nth(2);
    await expect(third).toHaveAttribute('data-level', 'danger');
    await expect(page.locator('[data-part="face"] > i')).toHaveCount(5);
    expect(await seen(page)).toMatchObject({ needle: angle(0.5) });
    await page.evaluate(() => window.start('fr'));
    await expect.poll(texts).toEqual(['1234,5', '1 234,5', '1.234,5', '130', '0']);
    await expect(page.getByRole('meter', { name: 'B' })).toHaveAttribute(
      'aria-valuetext',
      /^1\s234,5 rpm$/,
    );
    await expect(third).toHaveAttribute('data-mounted', '');
    await expect(page.locator('[data-part="face"]')).toHaveCount(5);
    await page.evaluate(() => window.root.unmount());
    expect(await page.evaluate(() => window.said)).toEqual([]);
  },
};

export const fixture = true;

const all = (mode, cases) =>
  only(mode, async (tools) => {
    await byHand(tools.page);
    await tools.page.emulateMedia({ reducedMotion: 'no-preference' });
    for (const [name, run] of Object.entries(cases))
      await run(tools).catch((error) => {
        throw new Error(name + ': ' + error.message);
      });
  });
export default {
  dial: Object.assign(
    (tools) => (tools.mode === 'HTML' ? all('HTML', checks) : all('React', inReact))(tools),
    { modes: ['HTML', 'React'] },
  ),
};
