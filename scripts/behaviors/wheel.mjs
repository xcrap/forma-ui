import { inChromium } from '../engine.mjs';
import { openForm } from './details.mjs';
import { byHand } from './ruler.mjs';
import { silent } from './standards.mjs';

/*
  Drums of values around native selects. What the hand does to a row of steps is tested with Ruler,
  which has the same engine. Here it is what a drum makes of it, and what a form and a screen reader
  get. A row is 40 pixels high.
*/

const two = (number) => String(number).padStart(2, '0');
const row = 'style="--fui-wheel-font-size: 2rem; --fui-wheel-line-height: 1.25"';
const size = `style={{ '--fui-wheel-font-size': '2rem', '--fui-wheel-line-height': 1.25 }}`;
const options = (all, chosen, off = []) =>
  all
    .map(
      (one) =>
        `<option${one === chosen ? ' selected' : ''}${off.includes(one) ? ' disabled' : ''}>${one}</option>`,
    )
    .join('');
const hours = Array.from({ length: 24 }, (_, hour) => two(hour));
const fives = Array.from({ length: 12 }, (_, step) => two(step * 5));

const time = {
  html: `<form><fieldset data-fui="wheel" ${row}><legend>Wake me at</legend>
    <label>Hour <select data-fui="select" name="hour" data-loop>${options(hours, '06')}</select></label>
    <span data-part="sign" aria-hidden="true">:</span>
    <label>Minute <select data-fui="select" name="minute" data-loop>${options(fives, '40')}</select></label>
    </fieldset></form>`,
  jsx: `const two = (number) => String(number).padStart(2, '0');
    return <form><Forma.Wheel legend="Wake me at" ${size}>
      <Forma.WheelColumn label="Hour" name="hour" loop sign=":" defaultValue="06">
        {Array.from({ length: 24 }, (_, hour) => <option key={hour}>{two(hour)}</option>)}
      </Forma.WheelColumn>
      <Forma.WheelColumn label="Minute" name="minute" loop defaultValue="40">
        {Array.from({ length: 12 }, (_, step) => <option key={step}>{two(step * 5)}</option>)}
      </Forma.WheelColumn></Forma.Wheel></form>;`,
};
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const parts = ['morning', 'noon', 'afternoon', 'evening'];
const words = {
  html: `<form><fieldset data-fui="wheel" ${row}><legend>Remind me on</legend>
    <label>Day <select data-fui="select" name="day">${options(days, 'Tuesday', ['Wednesday', 'Friday'])}</select></label>
    <label>Part <select data-fui="select" name="part">${options(parts, 'morning')}</select></label>
    </fieldset></form>`,
  jsx: `return <form><Forma.Wheel legend="Remind me on" ${size}>
      <Forma.WheelColumn label="Day" name="day" defaultValue="Tuesday">
        {${JSON.stringify(days)}.map((day) =>
          <option key={day} disabled={day === 'Wednesday' || day === 'Friday'}>{day}</option>)}
      </Forma.WheelColumn>
      <Forma.WheelColumn label="Part" name="part">
        {${JSON.stringify(parts)}.map((part) => <option key={part}>{part}</option>)}
      </Forma.WheelColumn></Forma.Wheel></form>;`,
};

const listen = () => {
  window.root = document.querySelector('[data-fui="wheel"]');
  window.drums = () => Array.from(root.querySelectorAll('[data-part="drum"]'));
  window.heard = [];
  for (const type of ['input', 'change'])
    document.addEventListener(type, ({ target }) => heard.push(type + ' ' + target.value));
  /** What is in the window of a drum, and how far it is from the middle. */
  window.seen = (drum) => {
    const box = drum.getBoundingClientRect();
    const middle = (node) => {
      const { y, height } = node.getBoundingClientRect();
      return y + height / 2 - box.y - box.height / 2;
    };
    const rows = Array.from(drum.querySelectorAll('[data-part="window"] > span'));
    const near = rows.sort((a, b) => Math.abs(middle(a)) - Math.abs(middle(b)))[0];
    const away = Math.round(middle(near));
    return near.textContent + (away ? ' ' + away : '');
  };
  /** The five values that are seen, from above. */
  window.around = (drum) =>
    Array.from(drum.querySelectorAll('[data-part="rows"] > span'))
      .sort((a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y)
      .map((one) => one.textContent)
      .slice(1, -1)
      .join(' ');
};
const both = new Function(`(${byHand})(); (${listen})();`);

async function open(tools, scene, motion = 'reduce') {
  await tools.page.emulateMedia({ reducedMotion: motion });
  await openForm(tools, scene, both);
  const root = tools.page.locator('[data-fui="wheel"]');
  await tools.expect(root).toHaveAttribute('data-ready', '');
  return { root, drum: (name) => root.getByRole('spinbutton', { name, exact: true }) };
}
const seen = (page) => page.evaluate(() => drums().map(seen));
const data = (page) =>
  page.evaluate(() => Object.fromEntries(new FormData(document.querySelector('form'))));
/** The page writes a value, and the drum is there. */
const write = (page, name, value) =>
  page.evaluate(
    ([name, value]) => {
      const select = document.forms[0].elements[name];
      select.value = value;
      root.dispatchEvent(new Event('fui:refresh'));
    },
    [name, value],
  );

async function checkHand(tools) {
  const { page, expect } = tools;
  const { root, drum } = await open(tools, time, 'no-preference');
  await expect(page.getByRole('group', { name: 'Wake me at' })).toBeVisible();
  await expect(root.locator('select').first(), 'the drum takes its place').toBeHidden();
  const hour = drum('Hour');
  await expect(hour).toHaveAttribute('aria-valuetext', '06');
  await expect(hour).toHaveAttribute('aria-valuemax', '23');
  expect(await seen(page)).toEqual(['06', '40']);
  expect(await page.evaluate(() => around(drums()[0]))).toBe('04 05 06 07 08');

  // It follows the hand, and the value changes as a row passes the middle.
  const box = await hour.boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(hour).toHaveAttribute('data-held', '');
  for (const way of [10, 30, 50]) await page.mouse.move(x, y - way);
  expect(await seen(page)).toEqual(['07 -10', '40']);
  expect(await data(page)).toEqual({ hour: '07', minute: '40' });
  expect(await page.evaluate(() => heard)).toEqual(['input 07']);
  await expect(hour, 'not before it is at rest').toHaveAttribute('aria-valuetext', '06');
  await page.evaluate(() => new Promise((done) => setTimeout(done, 120)));
  await page.mouse.up();
  await expect.poll(() => seen(page), 'and falls into its place').toEqual(['07', '40']);
  await expect(hour).toHaveAttribute('aria-valuetext', '07');
  await expect.poll(() => page.evaluate(() => heard)).toEqual(['input 07', 'change 07']);
  await expect(hour, 'the keys go on from there').toBeFocused();
  await expect(hour, 'and a press needs no frame').toHaveAttribute('data-pressed', '');

  // A press on a neighbor goes there.
  await page.mouse.click(x, y - 75);
  await expect.poll(() => seen(page)).toEqual(['05', '40']);

  // A throw goes round, and ends on a row.
  await write(page, 'hour', '22');
  await expect.poll(() => seen(page)).toEqual(['22', '40']);
  await page.evaluate(() => {
    heard.length = 0;
    drag(drums()[0], [-10, -20, -30, -40], { axis: 'y' });
  });
  // 10 pixels in 16 ms, for a third of a second: 5 rows more.
  await expect.poll(() => seen(page)).toEqual(['04', '40']);
  await expect.poll(() => page.evaluate(() => heard.at(-1))).toBe('change 04');
  expect(await page.evaluate(() => heard.filter((one) => one.startsWith('change')).length)).toBe(1);
  expect(await page.evaluate(() => heard.includes('input 23') && heard.includes('input 00'))).toBe(
    true,
  );

  // A drum with ends gives way there, and comes back.
  await open(tools, words, 'no-preference');
  await page.evaluate(() => drag(drums()[1], [30, 60, 90], { axis: 'y', up: '' }));
  const [, away] = (await seen(page))[1].split(' ');
  expect(Number(away)).toBeGreaterThan(8);
  expect(Number(away)).toBeLessThan(45);
  expect(await page.evaluate(() => heard)).toEqual([]);
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 })));
  await page.evaluate(() =>
    drums()[1].dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, bubbles: true })),
  );
  await expect.poll(() => seen(page)).toEqual(['Tuesday', 'morning']);
}

async function checkKeys(tools) {
  const { page, expect } = tools;
  const { drum } = await open(tools, time, 'no-preference');
  const [hour, minute] = [drum('Hour'), drum('Minute')];
  const press = async (key, node = hour) => {
    await node.press(key);
    // At once: nothing moves on its way there.
    return (await seen(page)).join(':');
  };
  await hour.focus();
  expect(await press('ArrowUp'), 'up is more').toBe('07:40');
  await expect(hour).toHaveAttribute('aria-valuetext', '07');
  expect(await page.evaluate(() => heard.splice(0))).toEqual(['input 07', 'change 07']);
  expect(await press('ArrowDown')).toBe('06:40');
  expect(await press('PageUp')).toBe('12:40');
  expect(await press('PageDown')).toBe('06:40');
  expect(await press('End')).toBe('23:40');
  expect(await press('ArrowUp'), 'and round').toBe('00:40');
  expect(await press('ArrowDown')).toBe('23:40');
  expect(await press('Home')).toBe('00:40');
  await page.keyboard.press('ArrowRight');
  await expect(minute).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(minute).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(hour).toBeFocused();

  // A time that is typed goes through both.
  await page.keyboard.press('0');
  await page.keyboard.press('7');
  await expect(minute).toBeFocused();
  await page.keyboard.press('1');
  await page.keyboard.press('5');
  expect(await seen(page)).toEqual(['07', '15']);
  // A figure that no hour goes on from is enough.
  await hour.focus();
  await page.evaluate(() => new Promise((done) => setTimeout(done, 1300)));
  await page.keyboard.press('9');
  await expect(minute).toBeFocused();
  expect(await seen(page)).toEqual(['09', '15']);

  // A time reads from left to right in every language, and so do its keys.
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  const order = () =>
    page.evaluate(() => {
      const [first, second] = drums().map((drum) => drum.getBoundingClientRect().x);
      return first < second;
    });
  expect(await order()).toBe(true);
  await page.keyboard.press('ArrowLeft');
  await expect(hour).toBeFocused();

  const other = await open(tools, words, 'no-preference');
  const day = other.drum('Day');
  await day.focus();
  const go = async (key) => {
    await page.keyboard.press(key);
    return (await seen(page))[0];
  };
  expect(await go('ArrowUp'), 'past one that is off').toBe('Thursday');
  expect(await go('ArrowUp'), 'the last one is off').toBe('Thursday');
  expect(await go('End')).toBe('Thursday');
  expect(await go('ArrowDown')).toBe('Tuesday');
  expect(await go('m')).toBe('Monday');
  expect(await go('t')).toBe('Tuesday');
  expect(await go('t'), 'the same letter goes on to the next').toBe('Thursday');
  await page.evaluate(() => (document.body.style.paddingBlockEnd = '3000px'));
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => scrollY), 'a space belongs to what is typed').toBe(0);
  await day.press('Home');
  expect(await go('w'), 'not one that is off').toBe('Monday');
  await expect(day).toBeFocused();
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  expect(await order(), 'words follow the language').toBe(false);
  await page.keyboard.press('ArrowLeft');
  await expect(other.drum('Part')).toBeFocused();
}

async function checkTurned(tools) {
  const { page, expect } = tools;
  const { drum } = await open(tools, time);
  await page.evaluate(() => (document.body.style.paddingBlockEnd = '3000px'));
  const { x, y, width, height } = await drum('Hour').boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.wheel(0, 100);
  await expect.poll(() => page.evaluate(() => heard.at(-1)), 'a notch is a step').toBe('change 07');
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect.poll(() => seen(page)).toEqual(['07', '40']);
  // A key right after it has the last word.
  await page.evaluate(() => {
    const [drum] = drums();
    drum.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
    drum.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
  });
  await page.waitForTimeout(400);
  expect(await seen(page)).toEqual(['00', '40']);

  const other = await open(tools, words);
  const day = await other.drum('Day').boundingBox();
  await page.mouse.move(day.x + day.width / 2, day.y + day.height / 2);
  await page.mouse.wheel(0, 100);
  await expect
    .poll(() => page.evaluate(() => heard.at(-1)), 'past one that is off')
    .toBe('change Thursday');
}

async function checkForm(tools) {
  const { page, expect } = tools;
  const { root, drum } = await open(tools, time);
  const hour = drum('Hour');
  await hour.press('End');
  expect(await data(page)).toEqual({ hour: '23', minute: '40' });
  await page.evaluate(() => document.forms[0].reset());
  await expect.poll(() => seen(page)).toEqual(['06', '40']);
  await expect(hour).toHaveAttribute('aria-valuetext', '06');

  const off = (to) => page.evaluate((to) => void (root.disabled = to), to);
  await page.evaluate(() => drag(drums()[0], [-10, -30, -50], { axis: 'y', up: '' }));
  await expect(root.locator('[data-held]')).toHaveCount(1);
  await off(true);
  await expect(root.locator('[data-held]'), 'while somebody holds it').toHaveCount(0);
  await expect.poll(() => seen(page)).toEqual(['07', '40']);
  await expect(hour).toHaveAttribute('aria-disabled', 'true');
  await expect(hour).toHaveAttribute('tabindex', '-1');
  expect(await data(page)).toEqual({});
  await page.evaluate(() => drag(drums()[0], [-40, -80], { axis: 'y' }));
  expect(await seen(page)).toEqual(['07', '40']);
  await off(false);
  await expect(hour).toHaveAttribute('tabindex', '0');
  await expect(hour).not.toHaveAttribute('aria-disabled');

  // The form goes out with the value at which it will rest.
  const sent = await page.evaluate(() => {
    const form = document.forms[0];
    let sent;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      sent = new FormData(form).get('hour');
    });
    drag(drums()[0], [-10, -20, -30, -40], { axis: 'y' });
    form.requestSubmit();
    return sent;
  });
  expect(sent).toBe('13');
}

/** A drum that has to have a value says so itself, because nobody can see its select. */
async function checkRequired(tools) {
  const { page, expect } = tools;
  const { drum } = await open(tools, {
    html: `<form><fieldset data-fui="wheel"><legend>Party of</legend><label>Guests
      <select data-fui="select" name="guests" required data-error-required="Choose how many.">
      <option value="">–</option><option>2</option><option>4</option></select></label></fieldset>
      <button>Save</button></form>`,
    jsx: `return <form><Forma.Wheel legend="Party of"><Forma.WheelColumn label="Guests" name="guests" required
      data-error-required="Choose how many."><option value="">–</option><option>2</option><option>4</option>
      </Forma.WheelColumn></Forma.Wheel><button>Save</button></form>;`,
  });
  const guests = drum('Guests');
  await expect(guests).toHaveAttribute('aria-required', 'true');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(guests).toBeFocused();
  await expect(guests).toHaveAttribute('aria-invalid', 'true');
  await expect(guests).toHaveAccessibleDescription('Choose how many.');
  const [message, box] = await page.evaluate(() => {
    const at = (node) => node.getBoundingClientRect();
    return [at(root.querySelector('[data-part="error"]')).top, at(drums()[0]).bottom];
  });
  expect(message, 'under the drums').toBeGreaterThanOrEqual(box - 1);
  await guests.press('ArrowUp');
  await expect(guests).toHaveAttribute('aria-invalid', 'false');
  expect(await data(page)).toEqual({ guests: '2' });
}

/** The page sets a value, other values, or another drum. */
async function checkPage(tools) {
  const { page, expect, mode } = tools;
  const kept = {
    ...words,
    jsx: `const [day, setDay] = useState('Tuesday');
      const [days, setDays] = useState(${JSON.stringify(days)});
      const [isLong, setLong] = useState(false);
      Object.assign(window, { setDay, setDays, setLong });
      return <form><Forma.Wheel legend="Remind me on" ${size}>
        <Forma.WheelColumn label="Day" name="day" value={day}
          onChange={({ target }) => (window.rested = target.value)}
          onValueChange={(next) => setDay(next === 'Friday' ? 'Monday' : next)}>
          {days.map((day) => <option key={day}>{day}</option>)}
        </Forma.WheelColumn>
        {isLong && <Forma.WheelColumn label="Part" name="part"><option>morning</option></Forma.WheelColumn>}
      </Forma.Wheel></form>;`,
  };
  const { root, drum } = await open(tools, kept);
  const day = drum('Day');
  if (mode === 'HTML') {
    await write(page, 'day', 'Thursday');
    await expect.poll(() => seen(page)).toEqual(['Thursday', 'morning']);
    // The browser fills it in.
    await page.evaluate(() => {
      const select = document.forms[0].elements.day;
      select.value = 'Monday';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await expect.poll(() => seen(page)).toEqual(['Monday', 'morning']);
    // Another select takes the place of one.
    await page.evaluate(() => {
      const { part } = document.forms[0].elements;
      const next = part.cloneNode(true);
      next.value = 'evening';
      part.replaceWith(next);
    });
    await expect.poll(() => seen(page)).toEqual(['Monday', 'evening']);
    await drum('Part').press('ArrowDown');
    expect(await data(page)).toEqual({ day: 'Monday', part: 'afternoon' });
    // One without values waits for them, and says nothing.
    await page.evaluate(() => {
      document.forms[0].elements.part.replaceChildren();
      heard.length = 0;
    });
    await expect(drum('Part')).toHaveAttribute('aria-valuemax', '0');
    await drum('Part').press('ArrowUp');
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => heard)).toEqual([]);
    await page.evaluate(() => {
      document.forms[0].elements.day.innerHTML = '<option>Saturday</option><option>Sunday</option>';
      root.querySelectorAll('label')[1].remove();
    });
  } else {
    await page.evaluate(() => setDay('Thursday'));
    await expect.poll(() => seen(page)).toEqual(['Thursday']);
    await expect(day).toHaveAttribute('aria-valuetext', 'Thursday');
    await day.press('ArrowDown');
    await expect.poll(() => seen(page)).toEqual(['Wednesday']);
    expect(await page.evaluate(() => rested)).toBe('Wednesday');
    await day.press('End');
    await expect.poll(() => seen(page), 'the page wants another').toEqual(['Monday']);
    await page.evaluate(() => document.forms[0].reset());
    await expect.poll(() => seen(page), 'the page keeps it').toEqual(['Monday']);
    await page.evaluate(() => setLong(true));
    await expect.poll(() => seen(page)).toEqual(['Monday', 'morning']);
    await page.evaluate(() => {
      setLong(false);
      setDays(['Saturday', 'Sunday']);
      setDay('Saturday');
    });
  }
  await expect.poll(() => seen(page)).toEqual(['Saturday']);
  await expect(root.getByRole('spinbutton')).toHaveCount(1);
  await expect(day).toHaveAttribute('aria-valuemax', '1');
  await day.press('ArrowUp');
  expect(await seen(page)).toEqual(['Sunday']);
}

async function checkPlace(tools) {
  const { page, expect, mode } = tools;
  const { root, drum } = await open(tools, words);
  // As wide as its widest word, whatever is chosen.
  const width = () => page.evaluate(() => Math.round(drums()[0].getBoundingClientRect().width));
  const before = await width();
  await drum('Day').press('Home');
  expect(await width()).toBe(before);
  expect(Math.round((await drum('Day').boundingBox()).height)).toBe(200);

  const window = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => {
    root.removeAttribute('style');
    document.documentElement.style.fontSize = '200%';
  });
  const over = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  await expect.poll(over, 'with large text on a small phone').toBeLessThanOrEqual(0);
  await page.evaluate(() => (document.documentElement.style.fontSize = ''));
  await page.setViewportSize(window);
  for (const dir of ['ltr', 'rtl']) {
    await page.evaluate((dir) => {
      document.documentElement.dir = dir;
      root.dataset.band = '';
    }, dir);
    expect(await over(), 'the band ends with the wheel').toBeLessThanOrEqual(0);
  }
  await page.evaluate(() => {
    document.documentElement.dir = '';
    delete root.dataset.band;
  });

  // One in a closed panel is drawn when that opens.
  await page.evaluate(() => (root.style.cssText = 'display: none'));
  await write(page, 'day', 'Thursday');
  await page.evaluate(() => (root.style.cssText = '--fui-wheel-font-size: 3rem'));
  await expect.poll(() => seen(page)).toEqual(['Thursday', 'morning']);
  await expect.poll(() => page.evaluate(() => around(drums()[0]))).toMatch(/Wednesday Thursday/);
  if (mode === 'React') return;

  // Without less motion it turns there, and with it it is there.
  for (const motion of ['no-preference', 'reduce']) {
    await open(tools, words, motion);
    await page.evaluate(() => {
      window.places = new Set();
      const note = () => places.add(seen(drums()[1])) && requestAnimationFrame(note);
      note();
    });
    await write(page, 'part', 'evening');
    await expect.poll(async () => (await seen(page))[1]).toBe('evening');
    // The frame that is being drawn counts, too.
    const places = await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done(places.size))),
        ),
    );
    if (motion === 'reduce') expect(places).toBe(2);
    else expect(places).toBeGreaterThan(2);
  }
  await expect(root).toBeVisible();
}

/** Without a script it is a row of selects with their names. */
async function checkSilent(tools) {
  const { page, expect } = tools;
  await silent(page, time.html, async (tab) => {
    const hour = tab.getByRole('combobox', { name: 'Hour' });
    await expect(hour).toHaveCSS('opacity', '1');
    await hour.selectOption('09');
    await expect(hour).toHaveValue('09');
    await expect(tab.locator('[data-part="sign"]')).toBeHidden();
    await expect(tab.getByRole('group', { name: 'Wake me at' })).toBeVisible();
  });
}

/** A finger turns a drum, and to the side it moves the page. */
async function checkTouch(tools) {
  if (!inChromium) return;
  const { page, expect } = tools;
  const context = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 390, height: 600 }, hasTouch: true, isMobile: true });
  try {
    const phone = await context.newPage();
    const { drum } = await open({ ...tools, page: phone }, time);
    await phone.evaluate(() => {
      document.body.style.paddingBlock = '200px 2000px';
      scrollTo(0, 100);
    });
    const client = await context.newCDPSession(phone);
    const box = await drum('Hour').boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const touch = (type, touchPoints) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', [{ x, y }]);
    for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x, y: y - i * 12 }]);
    await touch('touchEnd', []);
    await expect.poll(() => phone.evaluate(() => heard.at(-1)?.split(' ')[0])).toBe('change');
    const { hour } = await data(phone);
    expect(Number(hour)).toBeGreaterThan(7);
    expect(await phone.evaluate(() => scrollY), 'the page stays').toBe(100);
  } finally {
    await context.close();
  }
}

/** What it added is gone when it ends, and what was there is as before. */
async function checkTidy(tools) {
  const { page, expect } = tools;
  await openForm(tools, time, both);
  const [before, after] = await page.evaluate(async () => {
    const { enhanceWith, wheelBehaviors } = await import('/forma/src/behaviors.js');
    const box = document.createElement('div');
    box.innerHTML = `<fieldset data-fui="wheel"><legend>A</legend><label>B <select name="b"><option>1</option>
      <option>2</option></select></label></fieldset>`;
    const before = box.innerHTML;
    document.body.append(box);
    const stop = enhanceWith(wheelBehaviors, box);
    box
      .querySelector('[role="spinbutton"]')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    const { value } = box.querySelector('select');
    stop();
    // A field says so of every control that somebody has changed, and that stays.
    return [before + 2, box.innerHTML.replace(' aria-invalid="false"', '') + value];
  });
  expect(after).toBe(before);
}

export const fixture = ['wheel'];
export default {
  wheel: async (tools) => {
    for (const check of [
      checkHand,
      checkKeys,
      checkTurned,
      checkForm,
      checkRequired,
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
