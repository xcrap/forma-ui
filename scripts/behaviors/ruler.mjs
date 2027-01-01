import { inChromium } from '../engine.mjs';
import { openForm } from './details.mjs';
import { silent } from './standards.mjs';

/*
  A scale around a native range, and the engine that it shares with Wheel: how a hand holds, throws and
  catches it. The value may not wait for what moves, so most of this asks for the value, and then for
  the place at which the scale stands. A step is 10 pixels wide.
*/

const weight = {
  html: `<form><fieldset style="border: 0; min-inline-size: 0"><div data-fui="ruler" data-unit=" kg">
    <label for="w">Weight</label><output for="w" aria-live="off">72.4<small> kg</small></output>
    <input id="w" type="range" name="weight" min="40" max="160" step="0.1" value="72.4"></div>
    </fieldset></form>`,
  jsx: `return <form><fieldset style={{ border: 0, minInlineSize: 0 }}><Forma.Ruler label="Weight" id="w"
      name="weight" unit=" kg" min={40} max={160} step={0.1} defaultValue={72.4} /></fieldset></form>;`,
};
const plain = (html, jsx) => ({
  html: `<form><div data-fui="ruler" ${html}</div></form>`,
  jsx: `return <form><Forma.Ruler ${jsx} /></form>;`,
});

/** A hand with a clock of its own, so a busy machine throws as far as a quick one. */
export const byHand = () => {
  let clock = performance.now();
  /** Moves from 0 through these places, `every` so many milliseconds, and rests before it lets go. */
  window.drag = (node, places, { every = 16, rest = 0, up = 'pointerup', axis = 'x' } = {}) => {
    const box = node.getBoundingClientRect();
    const send = (type, place) => {
      const event = new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        isPrimary: true,
        pointerId: 1,
        pointerType: 'touch',
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: box.x + box.width / 2 + (axis === 'x' ? place : 0),
        clientY: box.y + box.height / 2 + (axis === 'y' ? place : 0),
      });
      Object.defineProperty(event, 'timeStamp', { value: clock });
      node.dispatchEvent(event);
    };
    const capture = node.setPointerCapture;
    node.setPointerCapture = () => {};
    send('pointerdown', 0);
    for (const place of places) {
      clock += every;
      send('pointermove', place);
    }
    clock += rest;
    if (up) send(up, places.at(-1) ?? 0);
    node.setPointerCapture = capture;
    clock += 1000;
  };
};
const listen = () => {
  window.root = document.querySelector('[data-fui="ruler"]');
  window.input = root.querySelector('input');
  window.tape = () => root.querySelector('[data-part="tape"]');
  window.heard = [];
  window.slid = [];
  for (const type of ['input', 'change'])
    document.addEventListener(type, () => heard.push(type + ' ' + input.value));
  root.addEventListener('fui:ruler-slide', ({ detail }) => slid.push(detail.value));
  const opaque = (node) => Number(getComputedStyle(node).opacity) > 0.9;
  /** The number that the counter shows, where it stands still. */
  window.number = () =>
    (opaque(root.querySelector('[data-part="sign"]')) ? '−' : '') +
    Array.from(root.querySelectorAll('[data-part="digit"]'), (digit) =>
      Array.from(digit.children, (face) => (opaque(digit) && opaque(face) ? face.textContent : '')),
    )
      .flat()
      .join('');
  /** The figure whose mark is at the needle, and how many steps from it the needle is. */
  window.place = () => {
    const middle = (node) => {
      const { x, width } = node.getBoundingClientRect();
      return x + width / 2;
    };
    const needle = middle(root.querySelector('[data-part="needle"]'));
    const seen = Array.from(root.querySelectorAll('[data-part="figure"]')).filter(({ style }) =>
      Number(style.opacity),
    );
    const away = (node) => needle - middle(node);
    const near = seen.sort((a, b) => Math.abs(away(a)) - Math.abs(away(b)))[0];
    return [near.textContent, Math.round(away(near) / 10)].join(' + ');
  };
};
const both = new Function(`(${byHand})(); (${listen})();`);

async function open(tools, scene, motion = 'reduce') {
  await tools.page.emulateMedia({ reducedMotion: motion });
  await openForm(tools, scene, both);
  const root = tools.page.locator('[data-fui="ruler"]');
  await tools.expect(root).toHaveAttribute('data-ready', '');
  return {
    root,
    input: root.locator('input[type="range"]'),
    tape: root.locator('[data-part="tape"]'),
  };
}
const seen = (page) => page.evaluate(() => [input.value, number(), place()]);
const data = (page) =>
  page.evaluate(() => Object.fromEntries(new FormData(document.querySelector('form'))));

async function checkHand(tools) {
  const { page, expect } = tools;
  const { root, input, tape } = await open(tools, weight, 'no-preference');
  await expect(page.getByRole('slider', { name: 'Weight' })).toHaveAttribute(
    'aria-valuetext',
    '72.4 kg',
  );
  expect(await seen(page)).toEqual(['72.4', '72.4', '72 + 4']);

  // It follows the hand, and the value is the closest step. In between it says the exact place.
  const { x, y, width } = await tape.boundingBox();
  const [middle, line] = [x + width / 2, y + 30];
  await page.mouse.move(middle, line);
  await page.mouse.down();
  await expect(tape).toHaveAttribute('data-held', '');
  for (const way of [9, 27, 61, 74]) await page.mouse.move(middle - way, line);
  await expect(input).toHaveValue('73.1');
  expect(await page.evaluate(() => slid.at(-1))).toBeCloseTo(73.14, 1);
  await page.evaluate(() => new Promise((done) => setTimeout(done, 120)));
  await page.mouse.up();
  await expect
    .poll(() => seen(page), 'and falls into its place')
    .toEqual(['73.1', '73.1', '73 + 1']);
  await expect.poll(() => page.evaluate(() => heard.at(-1)), 'at rest').toBe('change 73.1');
  const all = await page.evaluate(() => heard.splice(0));
  expect(all.filter((one) => one.startsWith('change'))).toHaveLength(1);
  expect(all.filter((one) => one.startsWith('input')).length).toBeGreaterThan(1);
  await expect(input, 'the keys go on from there').toBeFocused();
  await expect(root, 'and a press needs no frame').toHaveAttribute('data-pressed', '');

  // A press on a mark brings it under the needle.
  await page.mouse.click(middle + 70, line);
  await expect.poll(() => seen(page)).toEqual(['73.8', '73.8', '74 + -2']);
  await page.mouse.click(middle + 70, line, { button: 'right' });
  await expect(input).toHaveValue('73.8');

  // Past an end it gives way a little, and the value stays at the end.
  await page.evaluate(() => {
    input.value = 40.3;
    root.dispatchEvent(new Event('fui:refresh'));
  });
  await expect.poll(() => seen(page)).toEqual(['40.3', '40.3', '40 + 3']);
  await page.mouse.move(middle, line);
  await page.mouse.down();
  for (const way of [50, 100, 200]) await page.mouse.move(middle + way, line);
  await expect(input).toHaveValue('40');
  expect(Number((await page.evaluate(() => place())).split(' + ')[1])).toBeLessThan(-2);
  await page.mouse.up();
  await expect.poll(() => seen(page)).toEqual(['40', '40.0', '40 + 0']);
}

/** What a hand does by accident, and what the page does while a hand is on it. */
async function checkHeld(tools) {
  const { page, expect, mode } = tools;
  const { root, input, tape } = await open(tools, {
    html: weight.html,
    jsx: `const [value, setValue] = useState(72.4);
      return <form><Forma.Ruler label="Weight" id="w" name="weight" unit={value < 73 ? ' kg' : ' kilos'}
        min={40} max={160} step={0.1} value={value} onValueChange={setValue} /></form>;`,
  });
  // A finger that scrolls the page also drifts to the side.
  await page.evaluate(() => drag(tape(), [-10, -20], { up: 'pointercancel' }));
  await expect(input, 'the page took the finger').toHaveValue('72.4');
  expect(await page.evaluate(() => heard.filter((one) => one.startsWith('change')))).toEqual([]);
  await expect.poll(() => seen(page)).toEqual(['72.4', '72.4', '72 + 4']);

  // Another unit on the way does not take it out of the hand.
  if (mode === 'HTML')
    await page.evaluate(() => {
      input.addEventListener('input', () => input.value >= 73 && (root.dataset.unit = ' kilos'));
    });
  const { x, y, width } = await tape.boundingBox();
  await page.mouse.move(x + width / 2, y + 30);
  await page.mouse.down();
  for (const [way, value] of Object.entries({ 20: '72.6', 60: '73', 80: '73.2', 100: '73.4' })) {
    await page.mouse.move(x + width / 2 - way, y + 30);
    await expect(input).toHaveValue(value);
  }
  await expect(root.locator('[data-part="unit"]')).toHaveText('kilos');

  // It is hidden while somebody holds it, and let go elsewhere.
  await page.evaluate(() => (root.style.display = 'none'));
  await page.mouse.move(x + 400, y + 300);
  await page.mouse.up();
  await expect(input).toHaveValue('73.4');
  await page.evaluate(() => (root.style.display = ''));
  await expect(tape).not.toHaveAttribute('data-held');
  await page.mouse.move(x + width / 2, y + 30);
  await page.mouse.move(x + width / 2 - 50, y + 30, { steps: 3 });
  await expect(input, 'a mouse that only passes').toHaveValue('73.4');

  // The control key makes it the right button of a Mac.
  await tape.click({ position: { x: width / 2 + 60, y: 30 }, modifiers: ['Control'] });
  await expect(input).toHaveValue('73.4');
  await expect.poll(() => page.evaluate(() => heard.at(-1))).toBe('change 73.4');
}

/** A throw ends on a step that is known at once. Who goes on does not have to wait for it. */
async function checkThrow(tools) {
  const { page, expect } = tools;
  const { input } = await open(tools, weight, 'no-preference');
  const fling = (places = [-30, -60, -90, -120], options) =>
    page.evaluate(
      ([places, options]) => {
        heard.length = 0;
        drag(tape(), places, options);
        return input.value;
      },
      [places, options],
    );
  // 30 pixels in 16 ms, for a third of a second: about 64 steps more.
  expect(Number(await fling())).toBeCloseTo(73.6, 1);
  await expect.poll(() => seen(page)).toEqual(['80', '80.0', '80 + 0']);
  await expect.poll(() => page.evaluate(() => heard.at(-1))).toBe('change 80');
  const all = await page.evaluate(() => heard);
  expect(all.filter((one) => one.startsWith('change'))).toEqual(['change 80']);

  // After a rest it stays where the hand has left it.
  await fling(undefined, { rest: 200 });
  await expect.poll(() => seen(page)).toEqual(['81.2', '81.2', '81 + 2']);

  // It is caught on the way, and that is no press on a mark.
  await page.evaluate(async () => {
    heard.length = 0;
    drag(tape(), [-30, -60, -90, -120]);
    await new Promise(requestAnimationFrame);
    drag(tape(), []);
  });
  await expect.poll(() => page.evaluate(() => heard.at(-1).split(' ')[0])).toBe('change');
  expect(Number(await input.inputValue()), 'it would rest at 88.8').toBeLessThan(88);

  // The form sends where it will rest, and a press elsewhere finds the same.
  const ends = async (go) => {
    await page.evaluate(() => {
      input.value = 100;
      root.dispatchEvent(new Event('fui:refresh'));
    });
    await expect.poll(() => page.evaluate(() => slid.at(-1)), 'at rest').toBe(100);
    return page.evaluate(go);
  };
  const sent = await ends(() => {
    const form = document.querySelector('form');
    let sent;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      sent = new FormData(form).get('weight');
    });
    drag(tape(), [-30, -60, -90, -120]);
    form.requestSubmit();
    return [sent, heard.at(-1)];
  });
  expect(sent).toEqual(['107.6', 'change 107.6']);
  const pressed = await ends(() => {
    drag(tape(), [30, 60, 90, 120]);
    document
      .querySelector('#outside')
      .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    return [input.value, heard.at(-1)];
  });
  expect(pressed).toEqual(['92.4', 'change 92.4']);
  await expect
    .poll(() => seen(page), 'while the scale runs on')
    .toEqual(['92.4', '92.4', '92 + 4']);

  // Against an end.
  await page.evaluate(() => {
    input.value = 41;
    root.dispatchEvent(new Event('fui:refresh'));
  });
  await expect.poll(() => page.evaluate(() => slid.at(-1))).toBe(41);
  await fling([20, 40, 60, 80]);
  await expect.poll(() => seen(page)).toEqual(['40', '40.0', '40 + 0']);
}

async function checkKeys(tools) {
  const { page, expect } = tools;
  const { root, input } = await open(tools, weight, 'no-preference');
  const frame = root.locator('[data-part="needle"]');
  const clear = 'rgba(0, 0, 0, 0)';
  await expect(frame).toHaveCSS('outline-color', clear);
  const press = async (key) => {
    await input.press(key);
    return seen(page);
  };
  // A key is there at once: nothing moves on its way there.
  expect(await press('ArrowRight')).toEqual(['72.5', '72.5', '72 + 5']);
  await expect(frame).not.toHaveCSS('outline-color', clear);
  expect(await press('ArrowUp')).toEqual(['72.6', '72.6', '73 + -4']);
  expect(await press('ArrowLeft')).toEqual(['72.5', '72.5', '72 + 5']);
  expect(await press('ArrowDown')).toEqual(['72.4', '72.4', '72 + 4']);
  expect(await press('PageUp'), 'the next long mark').toEqual(['73', '73.0', '73 + 0']);
  expect(await press('PageUp')).toEqual(['74', '74.0', '74 + 0']);
  expect(await press('PageDown')).toEqual(['73', '73.0', '73 + 0']);
  expect(await press('End')).toEqual(['160', '160.0', '160 + 0']);
  await page.evaluate(() => heard.splice(0));
  expect((await press('PageUp'))[0], 'and no further').toBe('160');
  expect(await page.evaluate(() => heard)).toEqual([]);
  expect(await press('Home')).toEqual(['40', '40.0', '40 + 0']);
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  expect((await press('ArrowLeft'))[0], 'the way it points').toBe('40.1');
  const left = await page.evaluate(() => {
    const at = (text) =>
      Array.from(root.querySelectorAll('[data-part="figure"]'))
        .find((one) => one.textContent === text && Number(one.style.opacity))
        .getBoundingClientRect().x;
    return at('41') < at('40');
  });
  expect(left, 'more is on the left').toBe(true);
}

/** The number can be typed. The form knows nothing of the field that it becomes. */
async function checkTyped(tools) {
  const { page, expect } = tools;
  const { root, input } = await open(tools, weight);
  const entry = root.getByRole('spinbutton', { name: 'Weight' });
  await page.evaluate(() => {
    window.sent = 0;
    document.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      sent++;
    });
  });
  await input.press('8');
  await expect(entry).toBeFocused();
  await expect(entry).toHaveValue('8');
  await page.keyboard.type('3.27');
  expect(await page.evaluate(() => heard), 'not before it is done').toEqual([]);
  expect(await data(page)).toEqual({ weight: '72.4' });
  await page.keyboard.press('Enter');
  await expect(entry).toHaveCount(0);
  await expect(input).toBeFocused();
  expect(await seen(page)).toEqual(['83.3', '83.3', '83 + 3']);
  expect(await page.evaluate(() => [heard.splice(0), sent])).toEqual([
    ['input 83.3', 'change 83.3'],
    0,
  ]);

  await root.locator('[data-part="number"]').click();
  await expect(entry).toHaveValue('83.3');
  await page.keyboard.type('50');
  await page.keyboard.press('Escape');
  await expect(input).toBeFocused();
  expect(await seen(page)).toEqual(['83.3', '83.3', '83 + 3']);

  await root.locator('[data-part="number"]').click();
  await page.keyboard.type('900');
  await page.locator('#outside').click();
  await expect(entry).toHaveCount(0);
  await expect
    .poll(() => seen(page), 'no further than its end')
    .toEqual(['160', '160.0', '160 + 0']);

  await page.evaluate(() => (document.querySelector('fieldset').disabled = true));
  await root.locator('[data-part="number"]').click({ force: true });
  await expect(entry).toHaveCount(0);
}

/** Two fingers to the side slide it. Up and down belongs to the page until it has the focus. */
async function checkWheel(tools) {
  const { page, expect } = tools;
  const { input, tape } = await open(tools, weight);
  await page.evaluate(() => (document.body.style.paddingBlockEnd = '3000px'));
  const { x, y, width } = await tape.boundingBox();
  await page.mouse.move(x + width / 2, y + 30);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(120);
  await expect(input).toHaveValue('72.4');
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(400);
  // Two fingers that go down begin with a little to the side. Sent together, because a pause between
  // them on a busy machine ends the first turn.
  await Promise.all([page.mouse.wheel(2, 0), page.mouse.wheel(1, 60)]);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(60);
  await page.waitForTimeout(400);
  await expect(input).toHaveValue('72.4');
  await page.evaluate(() => scrollTo(0, 0));
  await page.mouse.wheel(60, 0);
  await expect.poll(() => page.evaluate(() => heard.at(-1))).toBe('change 73');
  await input.focus();
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, 100);
  await expect
    .poll(() => page.evaluate(() => heard.at(-1)), 'a notch is a step')
    .toBe('change 72.9');
  expect(await page.evaluate(() => scrollY)).toBe(0);
}

async function checkForm(tools) {
  const { page, expect } = tools;
  const { root, input } = await open(tools, weight);
  await input.press('End');
  expect(await data(page)).toEqual({ weight: '160' });
  await page.evaluate(() => document.forms[0].reset());
  await expect.poll(() => seen(page)).toEqual(['72.4', '72.4', '72 + 4']);
  await expect(input).toHaveAttribute('aria-valuetext', '72.4 kg');
  const off = (to) =>
    page.evaluate((to) => void (document.querySelector('fieldset').disabled = to), to);
  await off(true);
  expect(await data(page), 'one that is off is not sent').toEqual({});
  await page.evaluate(() => drag(tape(), [-30, -60]));
  await expect(input).toHaveValue('72.4');
  await off(false);

  // It is switched off while somebody holds it.
  await page.evaluate(() => drag(tape(), [-10, -20, -30], { up: '' }));
  await expect(root.locator('[data-held]')).toHaveCount(1);
  await off(true);
  await expect(root.locator('[data-held]')).toHaveCount(0);
  await expect(input).toHaveValue('72.7');
  await expect.poll(() => seen(page)).toEqual(['72.7', '72.7', '73 + -3']);
}

/** In words of the page, below zero, and on scales that do not come out even. */
async function checkScales(tools) {
  const { page, expect, mode } = tools;
  const time = plain(
    `data-detent="60"><label for="t">Time</label><output for="t">22:30</output>
    <input id="t" type="range" min="1200" max="1560" step="10" value="1350">`,
    `label="Time" id="t" detent={60} min={1200} max={1560} step={10} defaultValue={1350} format={(all) =>
      Math.floor(all / 60) + ':' + String(all % 60).padStart(2, '0')}`,
  );
  let { root, input } = await open(tools, time);
  await expect(root.locator('output'), 'what the page wrote stays until it can answer').toHaveText(
    '22:30',
  );
  if (mode === 'HTML')
    await page.evaluate(() => {
      root.addEventListener('fui:format', ({ detail }) => {
        const all = detail.value;
        detail.text = Math.floor(all / 60) + ':' + String(all % 60).padStart(2, '0');
      });
      root.dispatchEvent(new Event('fui:refresh'));
    });
  await expect.poll(() => page.evaluate(() => place())).toMatch(/^22:00 \+ 3$/);
  await input.press('PageUp');
  await expect(root.locator('output')).toHaveText('23:00');
  await expect(root.locator('output')).toHaveCSS('opacity', '1');
  await expect(input).toHaveAttribute('aria-valuetext', '23:00');
  await input.press('5');
  await expect(root.locator('[data-part="entry"]'), 'words cannot be typed').toHaveCount(0);

  const scale = (html, jsx) =>
    plain(
      `data-unit="°"><label for="k">Amount</label><output for="k"></output><input id="k" type="range" ${html}>`,
      `label="Amount" id="k" unit="°" ${jsx}`,
    );
  ({ root, input } = await open(
    tools,
    scale(
      'min="-45" max="45" step="0.5" value="-4.5"',
      'min={-45} max={45} step={0.5} defaultValue={-4.5}',
    ),
  ));
  expect(await seen(page)).toEqual(['-4.5', '−4.5', '−5 + 1']);
  await input.press('-');
  await page.keyboard.type('12');
  await page.keyboard.press('Enter');
  expect(await seen(page)).toEqual(['-12', '−12.0', '−10 + -4']);
  const pages = async (key, times = 4) => {
    const all = [];
    for (let i = 0; i < times; i++) {
      await input.press(key);
      all.push(await input.inputValue());
    }
    return all.join(' ');
  };
  ({ input } = await open(
    tools,
    scale('min="5" max="99" step="10" value="95"', 'min={5} max={99} step={10} defaultValue={95}'),
  ));
  expect(await pages('ArrowDown')).toBe('85 75 65 55');
  expect(await pages('End', 1), 'the last whole step').toBe('95');
  ({ input } = await open(
    tools,
    scale('max="1" step="any" value="0.37"', 'max={1} step="any" defaultValue={0.37}'),
  ));
  expect((await seen(page)).slice(0, 2)).toEqual(['0.37', '0.37']);
  expect(await pages('ArrowUp', 2)).toBe('0.38 0.39');

  // The figures of the number that come and go, in the numbers of the language.
  ({ root } = await open(tools, {
    html: `<form lang="de"><div data-fui="ruler"><label for="k">Amount</label><output for="k"></output>
      <input id="k" type="range" max="20000" step="50" value="950"></div></form>`,
    jsx: `return <form lang="de"><Forma.Ruler label="Amount" id="k" max={20000} step={50} defaultValue={950} /></form>;`,
  }));
  expect(await page.evaluate(() => number())).toBe('950');
  const middle = () =>
    page.evaluate(() => {
      const all = Array.from(root.querySelectorAll('[data-part="digit"]')).filter(
        (one) => Number(one.style.opacity) === 1,
      );
      const [first, last] = [all[0], all.at(-1)].map((one) => one.getBoundingClientRect());
      const box = root.getBoundingClientRect();
      return Math.abs((first.left + last.right) / 2 - box.x - box.width / 2);
    });
  expect(await middle(), 'it stands over the needle').toBeLessThan(1.5);
  await root.locator('input').press('ArrowUp');
  expect(await page.evaluate(() => number())).toBe('1.000');
  expect(await middle()).toBeLessThan(1.5);

  if (mode === 'React') return;
  // As in the browser, what is no number does not count.
  await open(tools, scale('value="40"'));
  for (const wrong of [{ min: 'x' }, { min: 0, max: 'NaN' }, { max: 100, step: '-1' }]) {
    await page.evaluate((wrong) => Object.assign(input, wrong), wrong);
    await expect.poll(() => seen(page)).toEqual(['40', '40', '40 + 0']);
  }
}

/** The page sets the value, and the scale glides there. With less motion it is there at once. */
async function checkPage(tools) {
  const { page, expect, mode } = tools;
  const kept = {
    ...weight,
    jsx: `const [value, setValue] = useState(72.4);
      window.setValue = setValue;
      return <form><Forma.Ruler label="Weight" id="w" name="weight" unit=" kg" min={40} max={160} step={0.1}
        value={value} onValueChange={(next) => setValue(Math.min(next, 90))}
        onSlide={(at) => (window.exact = at)} /></form>;`,
  };
  for (const motion of ['no-preference', 'reduce']) {
    const { input } = await open(tools, kept, motion);
    const first = await page.evaluate(async (mode) => {
      slid.length = 0;
      if (mode === 'React') setValue(80);
      else {
        input.value = 80;
        root.dispatchEvent(new Event('fui:refresh'));
      }
      const next = () => slid.find((at) => at !== 72.4);
      while (!next()) await new Promise(requestAnimationFrame);
      return next();
    }, mode);
    if (motion === 'reduce') expect(first).toBe(80);
    else expect(first, 'on its way').toBeLessThan(80);
    await expect.poll(() => seen(page)).toEqual(['80', '80.0', '80 + 0']);
    expect(await page.evaluate(() => heard), 'the page knows it already').toEqual([]);
    if (mode === 'HTML') continue;
    await expect.poll(() => page.evaluate(() => exact)).toBe(80);
    await input.press('End');
    await expect(input, 'the page keeps it').toHaveValue('90');
    await expect.poll(() => seen(page)).toEqual(['90', '90.0', '90 + 0']);
    // Also where it was thrown.
    await page.evaluate(() => drag(tape(), [-30, -60, -90]));
    await expect.poll(() => seen(page)).toEqual(['90', '90.0', '90 + 0']);
  }
}

/** It takes no more than its place, and is drawn for the one that it has. */
async function checkPlace(tools) {
  const { page, expect } = tools;
  const { root } = await open(tools, weight);
  const over = () =>
    page.evaluate(() => {
      const { clientHeight, scrollHeight, clientWidth, scrollWidth } = root.parentElement;
      return [scrollHeight - clientHeight, scrollWidth - clientWidth];
    });
  expect(Math.round((await root.boundingBox()).width)).toBe(560);
  const marks = () =>
    page.evaluate(
      () =>
        Array.from(root.querySelectorAll('[data-part="mark"]')).filter((one) => {
          const { x } = one.getBoundingClientRect();
          const box = root.getBoundingClientRect();
          return Number(one.style.opacity) && x >= box.x && x <= box.right;
        }).length,
    );
  expect(await marks()).toBeGreaterThan(50);
  await page.evaluate(() => root.style.setProperty('--fui-ruler-gap', '20px'));
  await expect.poll(marks, 'half as many').toBeLessThan(32);
  const input = root.locator('input[type="range"]');
  const slide = (places) => page.evaluate((places) => drag(tape(), places, { rest: 200 }), places);
  await slide([-20, -40]);
  await expect(input, 'and each as wide as it looks').toHaveValue('72.6');
  await page.evaluate(() => root.style.removeProperty('--fui-ruler-gap'));
  await expect.poll(marks).toBeGreaterThan(50);
  // On a page that shows it smaller, the scale stays under the finger.
  await page.evaluate(() => (root.parentElement.style.transform = 'scale(0.5)'));
  await slide([-5, -10]);
  await expect(input).toHaveValue('72.8');
  await page.evaluate(() => {
    root.parentElement.style.transform = '';
    document.forms[0].reset();
  });
  await expect(input).toHaveValue('72.4');
  for (const face of ['tape', 'arc']) {
    await page.evaluate((face) => {
      root.dataset.face = face;
      root.parentElement.style.cssText =
        'overflow: auto; inline-size: 240px; min-inline-size: 0; padding: 0';
    }, face);
    await expect.poll(marks).toBeLessThan(28);
    expect(await over(), 'nothing below it to scroll to').toEqual([0, 0]);
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
    root.parentElement.style.cssText = 'display: grid; min-inline-size: 0; padding: 16px';
  });
  const window = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 640 });
  await expect.poll(over, 'with large text on a small phone').toEqual([0, 0]);
  const inside = await page.evaluate(() => {
    const box = root.getBoundingClientRect();
    const unit = root.querySelector('[data-part="unit"]').getBoundingClientRect();
    return unit.right <= box.right + 1;
  });
  expect(inside, 'the unit still has room').toBe(true);
  await page.evaluate(() => (document.documentElement.style.fontSize = ''));
  await page.setViewportSize(window);

  // One in a closed panel is drawn when that opens.
  await page.evaluate(() => {
    root.parentElement.style.cssText = 'display: none';
    root.dataset.face = 'tape';
    root.dataset.detent = 5;
  });
  await page.evaluate(() => (root.parentElement.style.cssText = ''));
  await expect.poll(() => page.evaluate(() => place())).toBe('70 + 24');
}

/** Without a script it is a range with its number and its name, in the same box. */
async function checkSilent(tools) {
  const { page, expect } = tools;
  const { root } = await open(tools, weight);
  const ready = await root.boundingBox();
  await silent(page, weight.html, async (tab) => {
    const root = tab.locator('[data-fui="ruler"]');
    await expect(root.locator('output')).toBeVisible();
    const range = root.getByRole('slider', { name: 'Weight' });
    await expect(range).toHaveCSS('opacity', '1');
    expect((await root.boundingBox()).height).toBe(ready.height);
    await range.press('ArrowRight');
    await expect(range).toHaveValue('72.5');
  });
}

/** A finger slides it to the side, and up and down it scrolls the page. */
async function checkTouch(tools) {
  if (!inChromium) return;
  const { page, expect } = tools;
  const context = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 390, height: 600 }, hasTouch: true, isMobile: true });
  try {
    const phone = await context.newPage();
    const { input, tape } = await open({ ...tools, page: phone }, weight);
    await phone.evaluate(() => {
      document.body.style.paddingBlock = '200px 2000px';
      scrollTo(0, 100);
    });
    const client = await context.newCDPSession(phone);
    const swipe = async (dx, dy) => {
      const box = await tape.boundingBox();
      const [x, y] = [box.x + box.width / 2, box.y + 40];
      const touch = (type, touchPoints) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints });
      await touch('touchStart', [{ x, y }]);
      for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: x + i * dx, y: y + i * dy }]);
      await touch('touchEnd', []);
    };
    await swipe(0, -12);
    await expect.poll(() => phone.evaluate(() => scrollY)).toBeGreaterThan(100);
    await expect(input).toHaveValue('72.4');
    await expect(tape).not.toHaveAttribute('data-held');
    // The page runs on for a while, and can take the ruler out of view.
    const rest = () =>
      phone.evaluate(async () => {
        for (let y; y !== scrollY; await new Promise((done) => setTimeout(done, 150))) y = scrollY;
        scrollTo(0, 100);
      });
    await rest();
    await swipe(-5, -12);
    await expect.poll(() => phone.evaluate(() => scrollY)).toBeGreaterThan(100);
    await expect(input, 'also when it goes a little to the side').toHaveValue('72.4');
    await rest();
    await swipe(-12, 0);
    await expect.poll(async () => Number(await input.inputValue())).toBeGreaterThan(72.9);
    expect(await phone.evaluate(() => scrollY)).toBe(100);
    await expect.poll(() => phone.evaluate(() => heard.at(-1)?.split(' ')[0])).toBe('change');
  } finally {
    await context.close();
  }
}

/** What it added is gone when it ends, and what was there is as before. */
async function checkTidy(tools) {
  const { page, expect, origin } = tools;
  await openForm(tools, weight, both);
  const [before, after] = await page.evaluate(async () => {
    const { enhanceWith, rulerBehaviors } = await import('/forma/src/behaviors.js');
    const box = document.createElement('div');
    box.innerHTML = `<div data-fui="ruler" data-unit=" kg"><label for="a">A</label><output for="a">50<small> kg</small></output>
      <input id="a" type="range" value="50"></div>`;
    const before = box.innerHTML;
    document.body.append(box);
    const stop = enhanceWith(rulerBehaviors, box);
    const [input] = box.getElementsByTagName('input');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    const value = input.value;
    input.dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }));
    stop();
    input.value = 50;
    return [before + 51, box.innerHTML.replace(' style=""', '').replace('>51<', '>50<') + value];
  });
  expect(after, origin).toBe(before);
}

export const fixture = ['ruler'];
export default {
  ruler: async (tools) => {
    for (const check of [
      checkHand,
      checkHeld,
      checkThrow,
      checkKeys,
      checkTyped,
      checkWheel,
      checkForm,
      checkScales,
      checkPage,
      checkPlace,
    ])
      await check(tools);
    if (tools.mode === 'HTML') {
      await checkSilent(tools);
      await checkTidy(tools);
    }
    await checkTouch(tools);
  },
};
