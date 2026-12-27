import { inChromium } from '../engine.mjs';
import { openForm } from './details.mjs';
import { silent } from './standards.mjs';

/*
  A dial around a native range. The value is there at once, whatever moves, so most of this asks for
  the value and for the one at which the needle stands. To turn it, 0 is the top, and the ring goes
  from -135 to 135.
*/

const words = {
  above: 'Heating to {value}',
  same: 'Holding {value}',
  below: 'Cooling to {value}',
  off: 'Off, {now} inside',
};
const goal = {
  html: `<form><fieldset style="border: 0; min-inline-size: 0"><div data-fui="knob" data-size="lg" data-unit="°" data-now="20">
    <label for="goal">Goal</label><output for="goal" aria-live="off">22.0°</output>
    <input id="goal" type="range" name="goal" min="15" max="27" step="0.5" value="22" aria-describedby="more">
    <p data-part="line" ${Object.entries(words)
      .map(([state, text]) => `data-${state}="${text}"`)
      .join(' ')}>Heating to 22°</p></div></fieldset><p id="more">In the hall</p></form>`,
  jsx: `const [now, setNow] = useState(20);
    window.setNow = setNow;
    return <form><fieldset style={{ border: 0, minInlineSize: 0 }}><Forma.Knob label="Goal" id="goal" name="goal" size="lg" unit="°"
      min={15} max={27} step={0.5} defaultValue={22} now={now} line={${JSON.stringify(words)}}
      aria-describedby="more" /></fieldset><p id="more">In the hall</p></form>;`,
};
const plain = (html, jsx) => ({
  html: `<form><div data-fui="knob" ${html}</div></form>`,
  jsx: `return <form><Forma.Knob ${jsx} /></form>;`,
});

const listen = () => {
  window.root = document.querySelector('[data-fui="knob"]');
  window.input = root.querySelector('input');
  window.heard = [];
  for (const type of ['input', 'change'])
    root.addEventListener(type, () => heard.push(type + ' ' + input.value));
  const box = (name) => root.querySelector(`[data-part="${name}"]`).getBoundingClientRect();
  /** The value at which the needle stands. */
  window.needle = (sweep = 270) => {
    const [ring, grip] = [box('ring'), box('grip')];
    const x = grip.x + grip.width / 2 - ring.x - ring.width / 2;
    const y = grip.y + grip.height / 2 - ring.y - ring.width / 2;
    const part = ((Math.atan2(x, -y) * 180) / Math.PI + sweep / 2) / sweep;
    return Math.round((+input.min + part * (input.max - input.min)) * 10) / 10;
  };
  /** How many marks are lit. */
  window.lit = () => {
    const way = root.querySelector('[data-part="way"]');
    return Math.round(parseFloat(getComputedStyle(way).strokeDasharray));
  };
  window.moves = () =>
    root.getAnimations({ subtree: true }).filter((one) => one.playState === 'running').length;
  window.pause = (time) => new Promise((done) => setTimeout(done, time));
};
/** What it says to the eye and to a screen reader. */
const said = (page) =>
  page.evaluate(() => {
    const text = (name) => root.querySelector(name)?.textContent.trim();
    // While digits roll, a stage with marks for the eye lies in it, and the text is the first node.
    const first = (name) => root.querySelector(name)?.firstChild?.data?.trim();
    return {
      state: root.dataset.state,
      number: first('output'),
      line: first('[data-part="line"]'),
      now: text('[data-part="now"]'),
      value: input.getAttribute('aria-valuetext'),
    };
  });

async function open(tools, scene, motion = 'reduce') {
  await tools.page.emulateMedia({ reducedMotion: motion });
  await openForm(tools, scene, listen);
  const root = tools.page.locator('[data-fui="knob"]');
  await tools.expect(root).toHaveAttribute('data-ready', '');
  return { root, input: root.locator('input') };
}
/** A place on the ring, or as far from its middle as `far` says. */
async function placeAt(root, turn, far = 0.88) {
  const { x, y, width } = await root.boundingBox();
  const at = (turn * Math.PI) / 180;
  return [
    x + width / 2 + (Math.sin(at) * width * far) / 2,
    y + width / 2 - (Math.cos(at) * width * far) / 2,
  ];
}

async function checkHand(tools) {
  const { page, expect } = tools;
  const { root } = await open(tools, goal, 'no-preference');
  expect(await page.evaluate(() => needle()), 'where the value is').toBe(22);
  expect(await page.evaluate(() => root.querySelectorAll('[data-part="mark"]').length)).toBe(73);
  expect(await page.evaluate(() => lit()), 'from how it is now to the needle').toBe(12);

  // The needle follows the hand at once, whatever the step.
  await page.mouse.move(...(await placeAt(root, 22)));
  await page.mouse.down();
  await expect(root).toHaveAttribute('data-held', '');
  for (const turn of [30, 38, 47, 56]) await page.mouse.move(...(await placeAt(root, turn)));
  expect(await page.evaluate(() => needle())).toBeGreaterThan(23.2);
  expect(await said(page)).toEqual({
    state: 'above',
    number: '23.5°',
    line: 'Heating to 23.5°',
    now: '20°',
    value: '23.5°',
  });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => needle()), 'and falls into its place').toBe(23.5);
  const all = await page.evaluate(() => heard.splice(0));
  expect(all.at(-1), 'one change, when it is let go').toBe('change 23.5');
  expect(all.filter((one) => one.startsWith('change'))).toHaveLength(1);
  expect(all.filter((one) => one.startsWith('input')).length).toBeGreaterThan(1);
  await expect(root.locator('input'), 'the keys go on from there').toBeFocused();

  // The open part below never leads from one end to the other.
  await page.mouse.move(...(await placeAt(root, 100)));
  await page.mouse.down();
  for (const turn of [120, 135, 150, 180, 210, 240, 260])
    await page.mouse.move(...(await placeAt(root, turn)));
  await expect(root.locator('input')).toHaveValue('27');
  await expect
    .poll(() => page.evaluate(() => needle()), 'past its end it gives way a little')
    .toBeGreaterThan(27);
  for (const turn of [240, 210, 180, 150, 120, 90])
    await page.mouse.move(...(await placeAt(root, turn)));
  await expect(root.locator('input')).toHaveValue('25');
  await page.mouse.up();

  // A press elsewhere sends it there, and the value does not wait.
  await expect.poll(() => page.evaluate(() => moves())).toBe(0);
  const [turned, moving] = await page.evaluate(async () => {
    const ring = root.querySelector('[data-part="ring"]').getBoundingClientRect();
    const options = {
      bubbles: true,
      isPrimary: true,
      clientX: ring.x + 20,
      clientY: ring.y + ring.width / 2,
    };
    const node = root.querySelector('[data-part="ring"]');
    node.setPointerCapture = () => {};
    node.dispatchEvent(new PointerEvent('pointerdown', options));
    node.dispatchEvent(new PointerEvent('pointerup', options));
    return [needle(), moves()];
  });
  expect(turned, 'on its way').toBeGreaterThan(20);
  expect(moving).toBeGreaterThan(0);
  await expect(root.locator('input')).toHaveValue('17');
  await expect.poll(() => page.evaluate(() => needle())).toBe(17);
  expect((await said(page)).line).toBe('Cooling to 17°');

  // Nothing in the middle and in the opening is a place to turn it.
  await page.evaluate(() => heard.splice(0));
  for (const [turn, far] of [
    [0, 0],
    [0, 0.5],
    [180, 0.9],
  ]) {
    await page.mouse.move(...(await placeAt(root, turn, far)));
    await page.mouse.down();
    await page.mouse.up();
  }
  await page.mouse.move(...(await placeAt(root, 40)));
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  expect(await page.evaluate(() => heard)).toEqual([]);
}

async function checkKeys(tools) {
  const { page, expect } = tools;
  const { root, input } = await open(tools, goal, 'no-preference');
  const frame = root.locator('[data-part="focus"]');
  await page.mouse.move(...(await placeAt(root, 22)));
  await page.mouse.down();
  await page.mouse.up();
  await expect(input).toBeFocused();
  await expect(frame, 'a press needs no frame').toBeHidden();
  const press = async (key) => {
    await input.press(key);
    // A key is there at once: the needle, the digits and the words.
    return page.evaluate(() => [
      input.value,
      needle(),
      moves(),
      root.querySelectorAll('[data-part="roll"]').length,
    ]);
  };
  await expect.poll(() => page.evaluate(() => moves())).toBe(0);
  expect(await press('ArrowRight')).toEqual(['22.5', 22.5, 0, 0]);
  await expect(frame).toBeVisible();
  expect(await press('ArrowUp')).toEqual(['23', 23, 0, 0]);
  expect(await press('ArrowLeft')).toEqual(['22.5', 22.5, 0, 0]);
  expect(await press('PageUp'), 'the next long mark').toEqual(['23', 23, 0, 0]);
  expect(await press('PageUp')).toEqual(['24', 24, 0, 0]);
  expect(await press('PageDown')).toEqual(['23', 23, 0, 0]);
  expect(await press('End')).toEqual(['27', 27, 0, 0]);
  expect(await press('PageUp'), 'and no further').toEqual(['27', 27, 0, 0]);
  expect(await press('Home')).toEqual(['15', 15, 0, 0]);
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  expect((await press('ArrowRight'))[0], 'clockwise is more in every language').toBe('15.5');
}

async function checkForm(tools) {
  const { page, expect, mode } = tools;
  const { root, input } = await open(tools, goal);
  const data = () => page.evaluate(() => Object.fromEntries(new FormData(document.forms[0])));
  await expect(page.getByRole('slider', { name: 'Goal' })).toHaveAccessibleDescription(
    'In the hall Now 20° Heating to 22°',
  );
  await input.press('End');
  expect(await data()).toEqual({ goal: '27' });
  await page.evaluate(() => document.forms[0].reset());
  await expect.poll(async () => (await said(page)).number).toBe('22.0°');
  await expect.poll(() => page.evaluate(() => needle())).toBe(22);
  expect(await data()).toEqual({ goal: '22' });

  await page.evaluate(() => (document.querySelector('fieldset').disabled = true));
  await expect.poll(() => said(page)).toMatchObject({ state: 'off', line: 'Off, 20° inside' });
  expect(await data(), 'one that is off is not sent').toEqual({});
  await page.mouse.move(...(await placeAt(root, 90)));
  await page.mouse.down();
  await page.mouse.up();
  await expect(input).toHaveValue('22');
  await page.evaluate(() => (document.querySelector('fieldset').disabled = false));
  await expect.poll(async () => (await said(page)).line).toBe('Heating to 22°');

  // It gets warmer in the room.
  await page.evaluate((mode) => (mode === 'React' ? setNow(22) : (root.dataset.now = 22)), mode);
  await expect
    .poll(() => said(page))
    .toMatchObject({ state: 'same', line: 'Holding 22°', now: '22°' });
  expect(await page.evaluate(() => lit())).toBe(0);
  await page.evaluate((mode) => (mode === 'React' ? setNow(24) : (root.dataset.now = 24)), mode);
  await expect.poll(async () => (await said(page)).line).toBe('Cooling to 22°');
  await expect.poll(() => page.evaluate(() => lit())).toBe(12);

  // It is switched off while somebody turns it.
  await page.mouse.move(...(await placeAt(root, 60)));
  await page.mouse.down();
  await expect(root).toHaveAttribute('data-held', '');
  await page.evaluate(() => (document.querySelector('fieldset').disabled = true));
  await expect(root).not.toHaveAttribute('data-held');
  await page.mouse.move(...(await placeAt(root, 100)));
  await expect(input).toHaveValue('23.5');
  await page.mouse.up();
}

/** Without anything around it, below zero, and in words of the page. */
async function checkPlain(tools) {
  const { page, expect, mode } = tools;
  const bass = plain(
    `data-size="sm"><label for="bass">Bass</label><output for="bass">3</output>
    <input id="bass" type="range" min="-12" max="12" value="3">`,
    `label="Bass" size="sm" min={-12} max={12} defaultValue={3}`,
  );
  const { root, input } = await open(tools, bass);
  await expect(root.locator('label')).toBeVisible();
  await expect(root.locator('[data-part="now"]')).toBeHidden();
  await expect(input).toHaveAccessibleDescription('');
  await input.press('Home');
  expect(await said(page)).toMatchObject({ number: '−12', value: '−12', state: 'same' });
  const marks = await page.evaluate(() => [
    lit(),
    root.querySelectorAll('[data-part="mark"]').length,
  ]);
  expect(marks[0], 'lit from zero, which is at the top').toBeGreaterThan(marks[1] / 2 - 2);
  await input.fill('0');
  expect(await page.evaluate(() => lit())).toBe(0);

  const timer = plain(
    `data-detent="60"><label for="timer">Timer</label><output for="timer">1 h 15</output>
    <input id="timer" type="range" max="180" step="5" value="75">`,
    `label="Timer" detent={60} max={180} step={5} defaultValue={75} format={(all) =>
      all < 60 ? all + ' min' : Math.floor(all / 60) + ' h ' + String(all % 60).padStart(2, '0')}`,
  );
  await open(tools, timer);
  expect((await said(page)).number, 'what the page wrote stays until it can answer').toBe('1 h 15');
  if (mode === 'HTML')
    await page.evaluate(() => {
      root.addEventListener('fui:format', ({ detail }) => {
        const all = detail.value;
        detail.text =
          all < 60
            ? all + ' min'
            : Math.floor(all / 60) + ' h ' + String(all % 60).padStart(2, '0');
      });
      root.dispatchEvent(new Event('fui:refresh'));
    });
  await input.press('PageUp');
  expect(await said(page)).toMatchObject({ number: '2 h 00', value: '2 h 00' });
  await input.press('PageDown');
  await input.press('PageDown');
  expect(await said(page)).toMatchObject({ number: '0 min' });
}

/** The page sets the value, and the needle glides there. With less motion it is there at once. */
async function checkPage(tools) {
  const { page, expect, mode } = tools;
  const kept = {
    ...goal,
    jsx: `const [value, setValue] = useState(22);
      window.setValue = setValue;
      return <form><Forma.Knob label="Goal" size="lg" unit="°" min={15} max={27} step={0.5} value={value}
        onValueChange={(next) => setValue(Math.min(next, 24))} now={20}
        line={({ state, text }) => state + ' ' + text} /></form>;`,
  };
  for (const motion of ['no-preference', 'reduce']) {
    const { root, input } = await open(tools, kept, motion);
    const [place, digits] = await page.evaluate(async (mode) => {
      if (mode === 'React') setValue(17);
      else {
        input.value = 17;
        root.dispatchEvent(new Event('fui:refresh'));
      }
      // React answers a little later.
      while (root.dataset.state !== 'below') await new Promise(requestAnimationFrame);
      return [needle(), root.querySelector('output').firstChild.data];
    }, mode);
    expect(digits, 'the value is there at once').toBe('17.0°');
    if (motion === 'reduce') expect(place).toBe(17);
    else expect(place, 'on its way').toBeGreaterThan(17);
    await expect.poll(() => page.evaluate(() => needle())).toBe(17);
    if (mode === 'HTML') continue;
    expect((await said(page)).line, 'words from a function').toBe('below 17°');
    await input.press('End');
    await expect(input, 'the page keeps it').toHaveValue('24');
    await expect.poll(() => page.evaluate(() => needle())).toBe(24);
    await expect(root.locator('output')).toHaveText('24.0°');
  }
}

/** It draws for the place that it has, and takes nothing more than that before and after. */
async function checkPlace(tools) {
  const { page, expect } = tools;
  const { root } = await open(tools, goal);
  const box = await root.boundingBox();
  expect(Math.round(box.width)).toBe(304);
  await page.evaluate(() => {
    root.parentElement.style.inlineSize = '160px';
    root.parentElement.style.padding = 0;
  });
  await expect.poll(async () => Math.round((await root.boundingBox()).width)).toBe(160);
  await expect
    .poll(() => page.evaluate(() => root.querySelector('svg').getAttribute('viewBox')))
    .toBe('-80 -80 160 160');
  expect(await page.evaluate(() => needle())).toBe(22);
  const shown = await page.evaluate(() =>
    ['label', '[data-part="line"]'].map((name) => root.querySelector(name).offsetWidth > 1),
  );
  expect(shown, 'so small, it has its name in place of the words').toEqual([true, false]);

  // One in a closed panel is drawn when that opens.
  await page.evaluate(() => {
    root.style.display = 'none';
    root.dataset.face = 'line';
  });
  await page.evaluate(() => pause(50));
  await page.evaluate(() => (root.style.display = ''));
  await expect(root.locator('[data-part="mark"]')).toHaveCount(0);
  await page.evaluate(() => (root.dataset.face = 'dots'));
  await expect(root.locator('circle[data-part="mark"]').first()).toBeAttached();
  await page.evaluate(() => root.style.setProperty('--fui-knob-sweep', 180));
  await expect.poll(() => page.evaluate(() => needle(180)), 'half a ring').toBe(22);
}

/** Without a script it is a range with its number and its name, in the same box. */
async function checkSilent({ page, expect }) {
  await page.evaluate(() => root.removeAttribute('style'));
  await silent(page, goal.html, async (tab) => {
    const root = tab.locator('[data-fui="knob"]');
    await expect(root.locator('output')).toBeVisible();
    const range = root.getByRole('slider', { name: 'Goal' });
    await expect(range).toHaveCSS('opacity', '1');
    const { width, height } = await root.boundingBox();
    const inside = await range.boundingBox();
    expect(inside.y + inside.height).toBeLessThan((await root.boundingBox()).y + height);
    expect(Math.round(width)).toBe(304);
    await range.press('ArrowRight');
    await expect(range).toHaveValue('22.5');
  });
}

/** A finger turns the ring, and scrolls the page from everywhere else. */
async function checkTouch(tools) {
  if (!inChromium) return;
  const { page, expect } = tools;
  const context = await page
    .context()
    .browser()
    .newContext({
      viewport: { width: 390, height: 600 },
      hasTouch: true,
      isMobile: true,
    });
  try {
    const phone = await context.newPage();
    const { root, input } = await open({ ...tools, page: phone }, goal);
    await phone.evaluate(() => {
      document.body.style.paddingBlock = '200px 2000px';
      scrollTo(0, 100);
    });
    const client = await context.newCDPSession(phone);
    const drag = async (turn, far) => {
      const [x, y] = await placeAt(root, turn, far);
      const touch = (type, points) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
      const before = await phone.evaluate(() => scrollY);
      await touch('touchStart', [{ x, y }]);
      for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x, y: y - i * 12 }]);
      await touch('touchEnd', []);
      return before;
    };
    let before = await drag(-90, 0.88);
    await expect(input).not.toHaveValue('22');
    expect(await phone.evaluate(() => scrollY), 'on the ring the page stays').toBe(before);
    const value = await input.inputValue();
    for (const [turn, far] of [
      [0, 0.1],
      [180, 0.88],
    ]) {
      before = await drag(turn, far);
      await expect.poll(() => phone.evaluate(() => scrollY)).toBeGreaterThan(before);
      await phone.evaluate(() => scrollTo(0, 100));
    }
    await expect(input).toHaveValue(value);
  } finally {
    await context.close();
  }
}

/** What it added is gone when it ends, and what was there is as before. */
async function checkTidy(tools) {
  const { page, expect, origin } = tools;
  await openForm(tools, goal, listen);
  const [before, after] = await page.evaluate(async () => {
    const { enhanceWith, knobBehaviors } = await import('/forma/src/behaviors.js');
    const box = document.createElement('div');
    box.innerHTML = `<div data-fui="knob"><label for="a">A</label><output for="a">50</output>
      <input id="a" type="range" value="50"></div>`;
    const before = box.innerHTML;
    document.body.append(box);
    const stop = enhanceWith(knobBehaviors, box);
    const [input] = box.getElementsByTagName('input');
    input.value = 51;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    stop();
    const clean = (html) => html.replace(/ style="[^"]*"/, '').replace('>51<', '>50<');
    return [before, clean(box.innerHTML)];
  });
  expect(after, origin).toBe(before);
}

export const fixture = ['knob'];
export default {
  knob: async (tools) => {
    for (const check of [checkHand, checkKeys, checkForm, checkPlain, checkPage, checkPlace])
      await check(tools);
    if (tools.mode === 'HTML') {
      await checkSilent(tools);
      await checkTidy(tools);
    }
    await checkTouch(tools);
  },
};
