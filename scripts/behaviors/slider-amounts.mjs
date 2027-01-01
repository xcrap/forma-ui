import { runScene } from '../behavior-fixture.mjs';
import { isHarmless } from '../engine.mjs';
import { openForm } from './details.mjs';

/*
  A Slider with amounts above its line, and fields that say the same as its thumbs. The values are
  there at once, whatever moves. What is seen is the lag between a value and its thumb.
*/

const amounts = [0, 1, 2, 4, 8, 6, 5, 3, 2, 1];
const scene = ({ html = '', jsx = '', from = 30, to = 60, step = 10 } = {}) => ({
  html: `<form><div style="inline-size: 420px; --fui-slider-width: 100%"><div data-fui="slider" id="s" role="group" aria-labelledby="l" data-amounts="${amounts.join(' ')}" ${html}>
    <span data-part="label" id="l">Price</span><output for="a" aria-live="off">${from} – ${to}</output>
    <div data-part="control">
      <input id="a" type="range" name="from" min="0" max="100" step="${step}" value="${from}" aria-label="Lowest" aria-describedby="more">
      <input id="b" type="range" name="to" min="0" max="100" step="${step}" value="${to}" aria-label="Highest">
    </div></div></div><p id="more">In euros</p></form>`,
  jsx: `const [amounts, setAmounts] = useState([${amounts}]);
    const [face, setFace] = useState();
    Object.assign(window, { setAmounts, setFace });
    return <form><div style={{ inlineSize: 420, '--fui-slider-width': '100%' }}><Forma.Slider label="Price" id="a" name="from" endName="to"
      thumbLabels={['Lowest', 'Highest']} min={0} max={100} step={${step}} defaultValue={[${from}, ${to}]}
      aria-describedby="more" amounts={amounts} face={face} ${jsx} /></div><p id="more">In euros</p></form>;`,
});
const said = {
  html: 'data-amounts-label="Most cost about 45."',
  jsx: 'amountsLabel="Most cost about 45."',
};

const listen = () => {
  window.root = document.querySelector('[data-fui="slider"]');
  window.ranges = Array.from(root.querySelectorAll('input'));
  window.heard = [];
  for (const type of ['input', 'change'])
    root.addEventListener(type, ({ target }) =>
      heard.push(`${type} ${target.name} ${ranges.map((range) => range.value)}`),
    );
  window.pause = (time) => new Promise((done) => setTimeout(done, time));
  /** How many pixels each thumb still has to go, or is away from its value. */
  window.lags = () => {
    const style = getComputedStyle(ranges[0].parentElement);
    return ['--_slider-low-lag', '--_slider-lag'].map((name) =>
      Math.round(parseFloat(style.getPropertyValue(name))),
    );
  };
  window.lit = () =>
    Array.from(root.querySelectorAll('[data-part="bar"]'), (bar) =>
      Number(bar.hasAttribute('data-in')),
    ).join('');
};

async function open(tools, given, motion = 'reduce') {
  await tools.page.emulateMedia({ reducedMotion: motion });
  await openForm(tools, given, listen);
  const root = tools.page.locator('[data-fui="slider"]');
  await tools.expect(root.locator('[data-part="plot"]')).toBeVisible();
  const plot = await root.locator('[data-part="plot"]').boundingBox();
  const { page } = tools;
  return {
    root,
    values: () => page.evaluate(() => ranges.map((range) => range.valueAsNumber)),
    /** Moves the mouse to where a value has its place. */
    go: (value, high = 0.5) =>
      page.mouse.move(plot.x + (plot.width * value) / 100, plot.y + plot.height * high),
  };
}

async function checkHand(tools) {
  const { page, expect } = tools;
  const { root, values, go } = await open(tools, scene(), 'no-preference');
  expect(await page.evaluate(() => lit())).toBe('0001110000');

  // One thumb. It is under the finger between two steps, and the bar at it grows.
  await go(60);
  await page.mouse.down();
  await expect(root).toHaveAttribute('data-held', 'one');
  for (const to of [64, 70, 73]) await go(to);
  expect(await values()).toEqual([30, 70]);
  expect((await page.evaluate(() => lags()))[1]).toBeCloseTo(12, -1);
  expect(await page.evaluate(() => lit())).toBe('0001111000');
  expect(
    await page.evaluate(() =>
      parseFloat(root.querySelectorAll('[data-part="bar"]')[7].style.getPropertyValue('--_grow')),
    ),
  ).toBeGreaterThan(0);
  // It never passes the other, and gives way a little at an end.
  for (const to of [40, 20, 5]) await go(to);
  expect(await values()).toEqual([30, 30]);
  const [, over] = await page.evaluate(() => lags());
  expect(over).toBeLessThan(0);
  expect(over).toBeGreaterThan(-9);
  await go(80);
  await page.mouse.up();
  await expect(page.locator('#b, #a-end')).toBeFocused();
  await expect.poll(() => page.evaluate(() => lags()), 'and falls into its place').toEqual([0, 0]);
  let all = await page.evaluate(() => heard.splice(0));
  expect(all.at(-1)).toBe('change to 30,80');
  expect(all.filter((one) => one.startsWith('change'))).toHaveLength(1);

  // Between the two, both go and keep what is between them.
  await go(55);
  await page.mouse.down();
  await expect(root).toHaveAttribute('data-held', 'both');
  for (const to of [60, 65]) await go(to);
  expect(await values()).toEqual([40, 90]);
  for (const to of [80, 99]) await go(to);
  expect(await values()).toEqual([50, 100]);
  await go(45);
  await page.mouse.up();
  all = await page.evaluate(() => heard.splice(0));
  expect(await values()).toEqual([20, 70]);
  expect(all.slice(-2)).toEqual(['change from 20,70', 'change to 20,70']);
  for (const one of all) {
    const [low, high] = one.split(' ')[2].split(',');
    expect(high - low, one).toBe(50);
  }

  // A press there that is no pull brings the nearest. So does one beside, at once.
  await expect.poll(() => page.evaluate(() => lags())).toEqual([0, 0]);
  await go(60);
  await page.mouse.down();
  await page.mouse.up();
  expect(await values()).toEqual([20, 60]);
  await go(0);
  await page.mouse.down();
  expect(await values()).toEqual([0, 60]);
  await page.mouse.up();
  expect(await page.evaluate(() => heard)).toEqual([
    'input to 20,60',
    'change to 20,60',
    'input from 0,60',
    'change from 0,60',
  ]);
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  expect(await values()).toEqual([0, 60]);
}

/** Of two thumbs at one place, the one goes that is pulled. Also on a Slider without amounts. */
async function checkMeet(tools) {
  const { page, expect } = tools;
  for (const [way, after] of [
    [-20, [30, 50]],
    [20, [50, 70]],
  ]) {
    const { values, go } = await open(tools, scene({ from: 50, to: 50 }));
    await go(50);
    await page.mouse.down();
    await go(50 + way / 4);
    await go(50 + way);
    await page.mouse.up();
    expect(await values()).toEqual(after);
  }
  const bare = scene({ from: 50, to: 50 });
  bare.html = bare.html.replace(/data-amounts="[^"]*"/, '');
  bare.jsx = bare.jsx.replace('amounts={amounts}', '');
  for (const [way, after, name] of [
    [-20, [30, 50], 'from'],
    [20, [50, 70], 'to'],
  ]) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openForm(tools, bare, listen);
    const control = page.locator('[data-part="control"]');
    await expect(control).toHaveAttribute('data-together', '');
    const { x, y, width, height } = await control.boundingBox();
    const go = (value) => page.mouse.move(x + 10 + ((width - 20) * value) / 100, y + height / 2);
    await go(50);
    await page.mouse.down();
    expect(await page.evaluate(() => heard), 'a press alone moves nothing').toEqual([]);
    await go(50 + way / 4);
    await go(50 + way);
    await page.mouse.up();
    expect(await page.evaluate(() => ranges.map((range) => range.valueAsNumber))).toEqual(after);
    await expect(page.locator(`[name="${name}"]`)).toBeFocused();
    await expect(control).not.toHaveAttribute('data-together');
  }
  // The page moves it away under the hand. What is let go elsewhere holds nothing here any more.
  await openForm(tools, bare, listen);
  const track = page.locator('[data-part="control"]');
  const spot = await track.boundingBox();
  await page.mouse.move(spot.x + spot.width * 0.5, spot.y + spot.height / 2);
  await page.mouse.down();
  await page.mouse.move(spot.x + spot.width * 0.7, spot.y + spot.height / 2);
  await track.evaluate((node) => {
    const root = node.closest('[data-fui="slider"]');
    root.style.marginBlockStart = '200px';
    node.releasePointerCapture(1);
  });
  await page.mouse.up();
  const given = () => page.evaluate(() => ranges.map((range) => range.valueAsNumber));
  const then = await given();
  await page.mouse.move(spot.x + spot.width * 0.3, spot.y + 200 + spot.height / 2);
  await page.mouse.move(spot.x + spot.width * 0.2, spot.y + 200 + spot.height / 2);
  expect(await given()).toEqual(then);
  await expect(page.locator('input[data-held]')).toHaveCount(0);
  // At an end only one of them can move, and a press gives the keys that one.
  for (const [at, key, after] of [
    [0, 'ArrowRight', [0, 10]],
    [100, 'ArrowLeft', [90, 100]],
  ])
    for (const hasAmounts of [true, false]) {
      const given = scene({ from: at, to: at });
      if (!hasAmounts) {
        given.html = given.html.replace(/data-amounts="[^"]*"/, '');
        given.jsx = given.jsx.replace('amounts={amounts}', '');
      }
      await openForm(tools, given, listen);
      if (hasAmounts) await expect(page.locator('[data-part="plot"]')).toBeVisible();
      const { x, y, width, height } = await page.locator('[data-part="control"]').boundingBox();
      for (const beside of [-2, 2]) {
        await page.evaluate(() => document.activeElement.blur());
        await page.mouse.click(x + 10 + ((width - 20) * at) / 100 + beside, y + height / 2);
        await expect(page.locator(`[name="${at ? 'from' : 'to'}"]`)).toBeFocused();
      }
      await page.keyboard.press(key);
      expect(await page.evaluate(() => ranges.map((range) => range.valueAsNumber))).toEqual(after);
    }
}

/** A greatest value that no step reaches, a page that moves the other thumb, and a lost pointer. */
async function checkHeld(tools) {
  const { page, expect, mode } = tools;
  const short = scene({ from: 50, to: 70 });
  short.html = short.html.replaceAll('max="100"', 'max="95"');
  short.jsx = short.jsx.replace('max={100}', 'max={95}');
  const { values } = await open(tools, short);
  const plot = await page.locator('[data-part="plot"]').boundingBox();
  const at = (value) =>
    page.mouse.move(plot.x + (plot.width * value) / 95, plot.y + plot.height / 2);
  await at(60);
  await page.mouse.down();
  for (const to of [70, 95]) await at(to);
  await page.mouse.up();
  expect(await values(), 'both keep what is between them').toEqual([70, 90]);
  await page.locator('#a').press('Shift+ArrowRight');
  expect(await values()).toEqual([70, 90]);

  // The page keeps twenty between them, and moves the other one for it.
  const pushed = scene();
  pushed.jsx = `const [value, setValue] = useState([30, 60]);
    window.setValue = setValue;
    return <form><div style={{ inlineSize: 420, '--fui-slider-width': '100%' }}><Forma.Slider label="Price" id="a" min={0} max={100} step={10} value={value}
      onValueChange={([low, high]) => setValue([Math.min(low, 80), Math.max(high, Math.min(low, 80) + 20)])} amounts={[${amounts}]} /></div></form>;`;
  const { go } = await open(tools, pushed);
  if (mode === 'HTML')
    await page.evaluate(() => {
      window.setValue = ([low, high]) => {
        [ranges[0].value, ranges[1].value] = [low, high];
        root.dispatchEvent(new Event('fui:refresh'));
      };
      root.addEventListener('input', () => {
        const low = Math.min(ranges[0].valueAsNumber, 80);
        setValue([low, Math.max(ranges[1].valueAsNumber, low + 20)]);
      });
    });
  await go(30);
  await page.mouse.down();
  for (const to of [50, 60, 70, 80]) await go(to);
  await expect.poll(values).toEqual([80, 100]);
  expect(await page.evaluate(() => lags()), 'and both are seen where they are').toEqual([0, 0]);
  await page.evaluate(() => setValue([80, 100]));
  for (const to of [50, 30]) await go(to);
  await page.mouse.up();
  await page.evaluate(() => setValue([30, 60]));
  await expect.poll(values).toEqual([30, 60]);
  await go(60);
  await page.mouse.down();
  await go(70);
  await page.evaluate(() => setValue([50, 70]));
  await expect.poll(values).toEqual([50, 70]);
  await go(80);
  await expect.poll(values, 'the other one stays where the page put it').toEqual([50, 80]);

  // Moved in the page, it hears nothing of the end.
  await page.evaluate(() => {
    const next = root.nextSibling;
    const { parentNode } = root;
    root.remove();
    parentNode.insertBefore(root, next);
  });
  await page.mouse.up();
  await expect(page.locator('[data-part="plot"]')).toBeVisible();
  await go(90);
  await expect.poll(values, 'no thumb follows an open hand').toEqual([50, 80]);
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(values).toEqual([50, 90]);
}

async function checkKeys(tools) {
  const { page, expect } = tools;
  const { root, values, go } = await open(tools, scene(said), 'no-preference');
  const low = root.locator('input').first();
  await expect(page.getByRole('slider', { name: 'Lowest' })).toHaveAccessibleDescription(
    'In euros Most cost about 45.',
  );
  await go(30);
  await page.mouse.down();
  await page.mouse.up();
  await expect(root, 'a press needs no frame').toHaveAttribute('data-pressed', '');
  const press = async (key) => {
    await page.keyboard.press(key);
    return page.evaluate(() => [
      ...ranges.map((range) => range.valueAsNumber),
      ...lags(),
      root.getAnimations({ subtree: true }).filter((one) => one.playState === 'running').length,
    ]);
  };
  await expect.poll(() => page.evaluate(() => lags())).toEqual([0, 0]);
  await low.focus();
  expect(await press('ArrowRight'), 'a key moves nothing').toEqual([40, 60, 0, 0, 0]);
  await expect(root).not.toHaveAttribute('data-pressed');
  expect(await press('Shift+ArrowRight')).toEqual([50, 70, 0, 0, 0]);
  for (let i = 0; i < 4; i++) await press('Shift+ArrowUp');
  expect(await values(), 'and both stop at the end').toEqual([80, 100]);
  expect(await press('Shift+ArrowLeft')).toEqual([70, 90, 0, 0, 0]);
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  expect(await press('Shift+ArrowLeft')).toEqual([80, 100, 0, 0, 0]);
  const all = await page.evaluate(() => heard.slice(-4));
  expect(all).toEqual([
    'input from 80,100',
    'input to 80,100',
    'change from 80,100',
    'change to 80,100',
  ]);
}

async function checkForm(tools) {
  const { page, expect, mode } = tools;
  const { root, values, go } = await open(tools, scene(said));
  const data = () => page.evaluate(() => Object.fromEntries(new FormData(document.forms[0])));
  expect(await data()).toEqual({ from: '30', to: '60' });
  await root.locator('input').first().press('Home');
  await page.evaluate(() => document.forms[0].reset());
  await expect.poll(() => page.evaluate(() => lit())).toBe('0001110000');
  await expect(root.locator('output')).toHaveText('30 – 60');

  // Other amounts, and the other face.
  await page.evaluate((mode) => {
    if (mode === 'React') setAmounts([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    else root.dataset.amounts = '1 2 3 4 5 6 7 8 9 10 11';
  }, mode);
  await expect
    .poll(() => page.evaluate(() => lit()), 'one more than steps, and each is on a value')
    .toBe('00011110000');
  await page.evaluate(
    (mode) => (mode === 'React' ? setFace('curve') : (root.dataset.face = 'curve')),
    mode,
  );
  await expect(root.locator('[data-part="edge"]')).toHaveCount(2);
  await expect(root.locator('[data-part="bar"]')).toHaveCount(0);
  await go(60);
  await page.mouse.down();
  await go(75);
  await go(80);
  await expect(root.locator('[data-part="point"][data-held]')).toHaveCount(1);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const point = root.querySelector('[data-part="point"][data-held]').getBoundingClientRect();
        const plot = root.querySelector('[data-part="plot"]').getBoundingClientRect();
        return Math.round(((point.x + point.width / 2 - plot.x) / plot.width) * 100);
      }),
    )
    .toBe(80);
  // The browser takes the finger to scroll, so nothing was chosen.
  await page.evaluate(() => {
    heard.splice(0);
    const box = root.querySelector('[data-part="amounts"]');
    const pointerId = [1, 2, 3].find((id) => box.hasPointerCapture(id));
    box.dispatchEvent(new PointerEvent('pointercancel', { pointerId, bubbles: true }));
  });
  expect(await values()).toEqual([30, 60]);
  expect(await page.evaluate(() => heard)).toEqual(['input to 30,60']);
  await page.mouse.up();

  await page.evaluate(() => ranges.forEach((range) => (range.disabled = true)));
  await go(90);
  await page.mouse.down();
  await page.mouse.up();
  expect(await values()).toEqual([30, 60]);
  expect(await data()).toEqual({});
  await page.evaluate((mode) => {
    if (mode === 'React') return (setFace(), setAmounts([1, Infinity, 3]));
    root.dataset.amounts = '1 Infinity 3';
    delete root.dataset.face;
  }, mode);
  const bars = root.locator('[data-part="bar"]');
  await expect(bars).toHaveCount(3);
  await expect(bars.nth(1), 'no number is nothing').toHaveAttribute('style', /--_size: ?0[;"]/);
  const tint = (bar) => bar.evaluate((node) => getComputedStyle(node).backgroundColor);
  await expect(bars.nth(1)).toHaveAttribute('data-in', '');
  expect(await tint(bars.nth(1)), 'switched off it is quiet').toBe(await tint(bars.nth(0)));

  // A message of a form comes and goes, and what the amounts show stays.
  await page.evaluate(() => document.querySelector('#a').setAttribute('aria-describedby', 'wrong'));
  await expect(page.locator('#a')).toHaveAccessibleDescription('Most cost about 45.');
  await page.evaluate(() => document.querySelector('#a').setAttribute('aria-describedby', 'more'));
  await expect(page.locator('#a')).toHaveAccessibleDescription('In euros Most cost about 45.');

  // It leaves the page as it was.
  if (mode === 'React') return;
  await page.evaluate(() => root.replaceWith(root.cloneNode(true)));
  await expect(page.locator('[data-part="amounts"]')).toHaveCount(1);
  await expect(page.locator('#a')).toHaveAccessibleDescription('In euros Most cost about 45.');
}

/** The page sets the values, and both thumbs glide. With less motion they are there at once. */
async function checkPage(tools) {
  const { page, expect, mode } = tools;
  const kept = scene();
  kept.jsx = `const [value, setValue] = useState([30, 60]);
    window.setValue = setValue;
    return <form><Forma.Slider label="Price" id="a" min={0} max={100} step={10} value={value}
      onValueChange={([low, high]) => setValue([low, Math.min(high, 80)])} amounts={[${amounts}]} /></form>;`;
  for (const motion of ['no-preference', 'reduce']) {
    const { root, values } = await open(tools, kept, motion);
    const begin = await page.evaluate(async (mode) => {
      if (mode === 'React') setValue([0, 80]);
      else {
        ranges[0].value = 0;
        ranges[1].value = 80;
        root.dispatchEvent(new Event('fui:refresh'));
      }
      while (ranges[1].value !== '80' || lit() !== '1111111100')
        await new Promise(requestAnimationFrame);
      return lags();
    }, mode);
    if (motion === 'reduce') expect(begin).toEqual([0, 0]);
    else {
      expect(begin[0], 'on its way').toBeGreaterThan(0);
      expect(begin[1]).toBeLessThan(0);
    }
    await expect.poll(() => page.evaluate(() => lags())).toEqual([0, 0]);
    if (mode === 'HTML') continue;
    await root.locator('input').last().press('End');
    await expect.poll(values, 'the page keeps it').toEqual([0, 80]);
  }
}

const figures = {
  html: `<form><div data-fui="slider" id="s" role="group" aria-label="Price" data-input-target="f t">
    <div data-part="control">
      <input type="range" name="from" min="20" max="300" step="5" value="80" aria-label="Lowest">
      <input type="range" name="to" min="20" max="300" step="5" value="195" aria-label="Highest">
    </div></div>
    <input data-fui="input" id="f" type="number" min="20" max="300" step="5" value="80" aria-label="From">
    <div data-fui="number-input"><input id="t" type="number" min="20" max="300" step="5" value="195" aria-label="To">
      <button type="button" data-part="decrement" aria-label="Less"></button>
      <button type="button" data-part="increment" aria-label="More"></button></div></form>`,
  jsx: `const [value, setValue] = useState([80, 195]);
    window.setValue = setValue;
    return <form><Forma.Slider label="Price" hideLabel showValue={false} name="from" endName="to" min={20} max={300}
        step={5} value={value} onValueChange={setValue} inputTarget="f t" />
      <Forma.Input id="f" type="number" min={20} max={300} step={5} defaultValue={80} aria-label="From" />
      <Forma.NumberInput id="t" label="To" min={20} max={300} step={5} defaultValue={195} /></form>;`,
};

async function checkFields(tools) {
  const { page, expect, mode } = tools;
  await openForm(tools, figures, listen);
  const [from, to] = [page.locator('#f'), page.locator('#t')];
  const values = () => page.evaluate(() => ranges.map((range) => range.valueAsNumber));
  await page.locator('[name="from"]').press('ArrowRight');
  await expect(from).toHaveValue('85');

  // What is typed moves the thumb as soon as it can stand there.
  await page.evaluate(() => heard.splice(0));
  await to.fill('');
  await to.pressSequentially('120');
  await expect.poll(values).toEqual([85, 120]);
  await expect(to).toHaveValue('120');
  await to.press('Tab');
  expect(await page.evaluate(() => heard)).toEqual(['input to 85,120', 'change to 85,120']);

  // What does not fit goes to the nearest that does, once the field is left.
  await from.fill('400');
  expect(await values()).toEqual([85, 120]);
  await expect(from).toHaveValue('400');
  await from.press('Tab');
  await expect(from, 'not past the other').toHaveValue('120');
  await expect.poll(values).toEqual([120, 120]);
  await from.fill('83');
  await from.press('Enter');
  await expect(from, 'on a step').toHaveValue('85');
  await from.fill('');
  await from.press('Tab');
  await expect(from, 'an empty one gets it back').toHaveValue('85');
  // The same number as before says nothing. What is typed later begins from where the thumb is.
  await from.focus();
  await from.fill('90');
  await from.fill('85');
  await page.locator('[name="from"]').press('ArrowRight');
  await expect(from).toHaveValue('90');
  await page.evaluate(() => heard.splice(0));
  await from.fill('85');
  await from.press('Tab');
  expect(await page.evaluate(() => heard.at(-1))).toMatch(/^change from 85,/);
  await page.evaluate((mode) => {
    if (mode === 'React') setValue([20, 300]);
    else {
      [ranges[0].value, ranges[1].value] = [20, 300];
      root.dispatchEvent(new Event('fui:refresh'));
    }
  }, mode);
  await expect(from).toHaveValue('20');
  await expect(to).toHaveValue('300');
  await expect(
    page.locator('[data-fui="number-input"] button').last(),
    'its buttons know of it',
  ).toBeDisabled();
}

/** One thumb, a page from right to left, and a page that draws it before any script. */
async function checkOthers(tools) {
  const { page, expect, mode } = tools;
  const one = {
    html: `<form dir="rtl"><div data-fui="slider" data-amounts="${amounts.join(' ')}"><label for="one">Up to</label>
      <output for="one">50</output><input id="one" type="range" step="10" value="50"></div></form>`,
    jsx: `return <form dir="rtl"><Forma.Slider label="Up to" id="one" step={10} defaultValue={50} amounts={[${amounts}]} /></form>;`,
  };
  const { root } = await open(tools, one);
  expect(await page.evaluate(() => lit()), 'from the start to the thumb').toBe('1111100000');
  const plot = await root.locator('[data-part="plot"]').boundingBox();
  await page.mouse.move(plot.x + plot.width * 0.2, plot.y + 20);
  await page.mouse.down();
  await page.mouse.up();
  await expect(root.locator('input')).toHaveValue('80');
  expect(await page.evaluate(() => lit())).toBe('1111111100');

  if (mode !== 'React') return;
  const problems = [];
  const note = (message) =>
    ['error', 'warning'].includes(message.type()) && !isHarmless(message.text())
      ? problems.push(message.text())
      : undefined;
  page.on('console', note);
  await runScene(
    page,
    'Server',
    `import { createElement, StrictMode } from 'react';
     import { hydrateRoot } from 'react-dom/client';
     import { renderToString } from 'react-dom/server.browser';
     import { Slider } from 'formafui/react';
     const view = () => createElement(StrictMode, null, createElement(Slider, { label: 'Price',
       defaultValue: [20, 60], amounts: [1, 2, 3], amountsLabel: 'More to the end', inputTarget: 'x y' }));
     document.body.innerHTML = '<div id="server">' + renderToString(view()) + '</div>';
     window.first = document.querySelector('#server').innerHTML;
     window.high = document.querySelector('[data-fui="slider"]').offsetHeight;
     hydrateRoot(document.querySelector('#server'), view());`,
  );
  await expect(page.locator('#server [data-part="bar"]')).toHaveCount(3);
  const [first, high, now] = await page.evaluate(() => [
    window.first,
    window.high,
    document.querySelector('#server [data-fui="slider"]').offsetHeight,
  ]);
  expect(first).toContain('data-amounts="1 2 3"');
  expect(high, 'its room is there before the bars are').toBe(now);
  expect(problems).toEqual([]);
  page.off('console', note);
}

export default {
  async slider(tools) {
    await checkHand(tools);
    await checkMeet(tools);
    await checkHeld(tools);
    await checkKeys(tools);
    await checkForm(tools);
    await checkPage(tools);
    await checkFields(tools);
    await checkOthers(tools);
  },
};
