import { inChromium } from '../engine.mjs';
import { openForm } from './details.mjs';
import { plain as mount, silent } from './standards.mjs';

/*
  A line to sign on. What is drawn is checked by the numbers of the value: one stroke begins where
  the pen came down, and 0 0 is the start of the line. Twenty units are one pixel.
*/

const scene = (html = '', jsx = '', { root = '', rest = '', more = '' } = {}) => ({
  html: `<form><fieldset style="border: 0; padding: 0; margin: 0; min-inline-size: 0"><div data-fui="signature" ${root}>
    <label for="sign">Signature</label><input id="sign" name="sign" ${html}>${rest}</div></fieldset>
    <p id="more">As on your card</p><button id="send">Send</button></form>`,
  jsx: `${more}
    return <form><fieldset style={{ border: 0, padding: 0, margin: 0, minInlineSize: 0 }}><Forma.Signature label="Signature" id="sign"
      name="sign" ${jsx} /></fieldset><p id="more">As on your card</p><button id="send">Send</button></form>;`,
});
const plain = scene('required aria-describedby="more"', 'required aria-describedby="more"');
const kind =
  /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="\d+" height="\d+" viewBox="-?\d+ -?\d+ \d+ \d+"><path d="[-\dMqtZ ]+"\/><\/svg>$/;

const listen = () => {
  window.root = document.querySelector('[data-fui="signature"]');
  window.holder = document.querySelector('#sign');
  window.heard = [];
  for (const type of ['input', 'change']) holder.addEventListener(type, () => heard.push(type));
  root.addEventListener('fui:signature-change', ({ detail }) => heard.push(detail.state));
  document.forms[0].addEventListener('submit', (event) => {
    event.preventDefault();
    heard.push('sent');
  });
  /** The strokes of the value: where each begins, and its box. All in pixels from the line. */
  window.strokes = () => {
    const path = holder.value.match(/ d="([^"]+)"/)?.[1] ?? '';
    return path
      .split('Z')
      .filter(Boolean)
      .map((text) => {
        const node = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        node.setAttribute('d', text + 'Z');
        document.body.append(svg);
        svg.append(node);
        const { x, y, width, height } = node.getBBox();
        svg.remove();
        return [x, y, x + width, y + height].map((value) => Math.round(value / 2) / 10);
      });
  };
  /** Draws with a finger, a pen or a second finger, through points from the start of the line. */
  window.draw = (points, { last = 'pointerup', ...options } = {}) => {
    const paper = root.querySelector('[data-part="paper"]');
    paper.setPointerCapture = () => {};
    const box = paper.getBoundingClientRect();
    const line = root.querySelector('[data-part="line"]').getBoundingClientRect();
    const fire = (type, [x, y]) =>
      paper.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          isPrimary: true,
          pointerId: 7,
          pointerType: 'touch',
          pressure: 0.5,
          ...options,
          clientX: box.x + x,
          clientY: line.y + y,
        }),
      );
    const went = fire('pointerdown', points[0]);
    for (const point of points.slice(1)) fire('pointermove', point);
    if (last) fire(last, points.at(-1));
    return went;
  };
  /** Twenty points on the way from one place to another. */
  window.way = ([x, y], [a, b]) =>
    Array.from({ length: 20 }, (_, i) => [x + ((a - x) * i) / 19, y + ((b - y) * i) / 19]);
  window.drawn = () => root.querySelectorAll('[data-part="ink"] path').length;
  window.pause = (time) => new Promise((done) => setTimeout(done, time));
};

async function open(tools, markup, motion = 'reduce') {
  await tools.page.emulateMedia({ reducedMotion: motion });
  await openForm(tools, markup, listen);
  const { page } = tools;
  const root = page.locator('[data-fui="signature"]');
  await tools.expect(root).toHaveAttribute('data-enhanced', '');
  return {
    root,
    holder: page.locator('#sign'),
    draft: root.locator('[data-part="draft"]'),
    paper: root.locator('[data-part="paper"]'),
    button: (name) => root.getByRole('button', { name, exact: true }),
  };
}
/** With the mouse, through points from the start of the line. */
async function drawByMouse(page, points, { release = true } = {}) {
  const line = await page.locator('[data-part="line"]').boundingBox();
  const [first, ...others] = points.map(([x, y]) => [line.x + x, line.y + y]);
  await page.mouse.move(...first);
  await page.mouse.down();
  for (const point of others) await page.mouse.move(...point);
  if (release) await page.mouse.up();
}
const heardBy = (page) => page.evaluate(() => heard.splice(0));
const data = (page) => page.evaluate(() => Object.fromEntries(new FormData(document.forms[0])));
const wave = Array.from({ length: 30 }, (_, i) => [40 + i * 5, -40 + Math.sin(i / 3) * 25]);

async function checkDrawing(tools) {
  const { page, expect } = tools;
  const { holder, root, draft, button } = await open(tools, plain, 'no-preference');
  await expect(draft).toHaveAttribute('placeholder', 'Sign here');
  await expect(button('Type instead')).toBeVisible();
  await expect(button('Undo')).toBeHidden();
  await drawByMouse(page, wave);
  await expect(holder).toHaveValue(kind);
  expect(await heardBy(page)).toEqual(['input', 'change', 'drawn']);
  const [[left, top, right, bottom]] = await page.evaluate(() => strokes());
  expect([Math.abs(left - 40) < 4, Math.abs(right - 185) < 4], 'where the pen was').toEqual([
    true,
    true,
  ]);
  expect([Math.abs(top + 65) < 4, Math.abs(bottom + 15) < 4]).toEqual([true, true]);
  expect((await data(page)).sign, 'short, and one entry in the form').toHaveLength(
    (await holder.inputValue()).length,
  );
  expect((await holder.inputValue()).length).toBeLessThan(2200);
  await expect(root).toHaveAttribute('data-state', 'drawn');
  await expect(button('Type instead')).toBeHidden();

  // A second stroke, and back. Nothing has the focus then, and the shortcut is still for this one.
  const before = await holder.inputValue();
  await drawByMouse(page, [
    [200, -10],
    [230, -30],
    [260, -5],
    [300, -20],
  ]);
  expect(await page.evaluate(() => strokes().length)).toBe(2);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(holder).toHaveValue(before);
  expect(await page.evaluate(() => drawn()), 'what a key does is there at once').toBe(1);
  await drawByMouse(page, [
    [200, -10],
    [230, -30],
    [260, -5],
    [300, -20],
  ]);
  await heardBy(page);
  await button('Undo').click();
  await expect(holder, 'the value does not wait for what moves').toHaveValue(before);
  expect(await heardBy(page)).toEqual(['input', 'change', 'drawn']);
  await expect.poll(() => page.evaluate(() => drawn())).toBe(1);
  await button('Clear').click();
  await expect(holder).toHaveValue('');
  expect(await heardBy(page)).toEqual(['input', 'change', 'empty']);
  await expect.poll(() => page.evaluate(() => drawn())).toBe(0);
  await expect(root).toHaveAttribute('data-state', 'empty');

  // A tap is no signature. It gives the field the focus, as a press on any other.
  await drawByMouse(page, [[60, -20]]);
  expect(await page.evaluate(() => drawn())).toBe(0);
  await expect(draft).toBeFocused();
  // Neither is a short mark, which can be taken back.
  await drawByMouse(page, [
    [60, -20],
    [66, -16],
    [72, -20],
  ]);
  await expect(holder).toHaveValue('');
  await expect(root).toHaveAttribute('data-state', 'empty');
  await expect(button('Undo')).toBeVisible();
  await button('Undo').press('Enter');
  await expect(button('Type instead'), 'the focus is not lost with the button').toBeFocused();
  expect(await heardBy(page)).toEqual([]);

  // Other buttons of the mouse do not write.
  await page.evaluate(() => draw(way([10, -10], [200, -40]), { button: 2 }));
  await page.evaluate(() => draw(way([10, -10], [200, -40]), { ctrlKey: true }));
  expect(await page.evaluate(() => drawn())).toBe(0);
}

async function checkTyping(tools) {
  const { page, expect } = tools;
  const { holder, root, draft, button } = await open(tools, plain, 'no-preference');
  await expect(page.getByRole('textbox')).toHaveCount(1);
  await expect(draft).toHaveAccessibleName('Signature');
  await expect(draft).toHaveAccessibleDescription(
    'As on your card Draw your signature, or type your name.',
  );
  await expect(draft).toHaveAttribute('aria-required', 'true');
  await page.evaluate(() => holder.labels[0].click());
  await expect(draft).toBeFocused();
  await expect(draft).toHaveAttribute('placeholder', 'Type your name');
  await page.keyboard.type('Ana');
  await expect(holder).toHaveValue('Ana');
  expect(await heardBy(page)).toEqual(['input', 'typed', 'input', 'typed', 'input', 'typed']);
  await expect(root).toHaveAttribute('data-typing', '');
  await page.keyboard.type(' ');
  await expect(holder, 'without the space').toHaveValue('Ana');
  await page.keyboard.type('Reis');
  await expect(draft).toHaveValue('Ana Reis');
  await heardBy(page);
  // With the keys alone: on to the button that takes it back.
  await page.keyboard.press('Tab');
  await expect(button('Clear')).toBeFocused();
  expect(await heardBy(page), 'one change, for who leaves the field').toEqual(['change']);
  expect(await data(page)).toEqual({ sign: 'Ana Reis' });
  await page.keyboard.press('Enter');
  await expect(holder).toHaveValue('');
  await expect(button('Type instead')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(draft).toBeFocused();
  await expect(draft).toHaveAttribute('placeholder', 'Type your name');
  await expect(button('Draw instead')).toBeVisible();
  await button('Draw instead').click();
  await expect(draft, 'and back: the hint is for a hand again').toHaveAttribute(
    'placeholder',
    'Sign here',
  );
  await button('Type instead').click();
  await draft.evaluate((node) => node.blur());
  await root.locator('[data-part="paper"]').click({ position: { x: 200, y: 20 } });
  await expect(draft, 'all of the paper is the text field').toBeFocused();
  // Nobody draws while the letters are asked for.
  await page.evaluate(() => draw(way([10, -10], [200, -40])));
  expect(await page.evaluate(() => drawn())).toBe(0);
  await draft.fill('Ana');
  await heardBy(page);
  await draft.press('Enter');
  expect(await heardBy(page), 'Enter sends the form').toContain('sent');
  // A long name gets smaller, and all of it is seen.
  await draft.fill('Maria Antónia de Vasconcelos e Albuquerque Figueiredo');
  await expect
    .poll(() =>
      draft.evaluate((node) => [
        node.scrollWidth <= node.clientWidth,
        parseFloat(getComputedStyle(node).fontSize) < 40,
      ]),
    )
    .toEqual([true, true]);

  // A screen reader hears that there is a drawing, and nobody types over it.
  await button('Clear').click();
  await button('Draw instead').click();
  await page.evaluate(() => draw(way([10, -10], [200, -40])));
  await expect(holder).toHaveValue(kind);
  await expect(draft).toHaveAccessibleDescription('As on your card Signed by hand.');
  await expect(draft).toHaveValue('');
  await draft.press('x');
  await expect(holder).toHaveValue(kind);
  await draft.press('ControlOrMeta+z');
  await expect(holder).toHaveValue('');
  // On a phone a screen reader clicks the field itself, which no finger reaches, to get a keyboard.
  await draft.evaluate((node) => node.click());
  await expect(root).toHaveAttribute('data-typing', '');
}

async function checkForm(tools) {
  const { page, expect, mode } = tools;
  const saved = await savedBy(tools);
  const { holder, root, draft, button } = await open(tools, plain);
  await page.locator('#send').click();
  const error = root.locator('[data-part="error"]');
  await expect(error).toBeVisible();
  await expect(draft).toBeFocused();
  await expect(draft).toHaveAttribute('aria-invalid', 'true');
  expect(await heardBy(page)).toEqual([]);
  const place = () =>
    button('Undo')
      .or(button('Type instead'))
      .evaluate((node) => node.getBoundingClientRect().y);
  const low = await place();
  await page.evaluate(() => draw(way([10, -10], [200, -40])));
  await expect(error).toBeHidden();
  expect(await place(), 'the message has room under the line').toBe(low);
  await page.locator('#send').click();
  expect(await heardBy(page)).toContain('sent');

  await page.evaluate(() => document.forms[0].reset());
  await expect(holder).toHaveValue('');
  await expect(root).toHaveAttribute('data-state', 'empty');
  expect(await page.evaluate(() => drawn())).toBe(0);
  // A mark that was never a value goes as well.
  await page.evaluate(() => draw(way([10, -10], [20, -12])));
  await expect(root).toHaveAttribute('data-ink', '');
  await page.evaluate(() => document.forms[0].reset());
  await expect(root).not.toHaveAttribute('data-ink');

  // A saved drawing is the value to go back to.
  await open(tools, scene(`value='${saved}'`, `defaultValue={${JSON.stringify(saved)}}`));
  await expect(root).toHaveAttribute('data-state', 'drawn');
  expect(await page.evaluate(() => drawn())).toBe(2);
  expect(await data(page), 'as it came').toEqual({ sign: saved });
  await button('Undo').click();
  expect(await page.evaluate(() => strokes().length)).toBe(1);
  await button('Clear').click();
  await draft.fill('Ana');
  await page.evaluate(() => document.forms[0].reset());
  await expect(holder).toHaveValue(saved);
  await expect(draft).toHaveValue('');
  expect(await page.evaluate(() => drawn())).toBe(2);

  // Off, and on again.
  const off = (value) =>
    page.evaluate((off) => (document.querySelector('fieldset').disabled = off), value);
  await off(true);
  await expect(draft).toBeDisabled();
  await page.evaluate(() => draw(way([10, -10], [200, -40])));
  expect(await page.evaluate(() => drawn())).toBe(2);
  expect(await data(page)).toEqual({});
  await expect(button('Undo')).toBeHidden();
  await off(false);
  await expect(button('Undo')).toBeVisible();

  const html = `value='${saved}' readonly`;
  await open(tools, scene(html, `defaultValue={${JSON.stringify(saved)}} readOnly`));
  await page.evaluate(() => draw(way([10, -10], [200, -40])));
  expect(await page.evaluate(() => drawn()), 'read only').toBe(2);
  await expect(root.getByRole('button')).toHaveCount(0);
  expect(await data(page)).toEqual({ sign: saved });
  if (mode === 'HTML')
    await silent(page, plain.html, async (tab) => {
      const input = tab.locator('#sign');
      await input.fill('Ana Reis');
      await expect(input, 'without the script it is a text field').toHaveValue('Ana Reis');
    });
}

/** A drawing of two strokes, as a server gets it. */
async function savedBy(tools) {
  const { holder } = await open(tools, scene());
  await tools.page.evaluate(() => {
    draw(way([20, -50], [120, -10]));
    draw(way([140, -60], [150, -5]));
  });
  await tools.expect(holder).toHaveValue(kind);
  return holder.inputValue();
}

/** A value comes from a server, and may be from anybody. */
async function checkStranger(tools) {
  const { page, expect, mode } = tools;
  const saved = await savedBy(tools);
  const path = saved.match(/<path[^>]+>/)[0];
  const strange = [
    saved.replace('<svg ', '<svg onload="hit()" '),
    saved.replace(path, '<script>hit()</script>' + path),
    saved.replace(path, path + '<image href="x" onerror="hit()"/>'),
    saved.replace('<path ', '<path onclick="hit()" '),
    saved.replace('d="', 'd="M0 0"/><script>hit()</script><path d="'),
    saved.replace(/ d="[^"]+"/, ' d="M0 0L9 9Z"'),
    saved.replace('xmlns="', 'xmlns="javascript:'),
    saved + '<img src="x" onerror="hit()">',
    // Numbers that are none, or that come without their partner, and more strokes than a hand makes.
    saved.replace(/ d="[^"]+"/, ` d="M0 0q1 1 2 2t${'9'.repeat(400)} 1Z"`),
    saved.replace(/ d="[^"]+"/, ' d="M0 0q1 1 2 2t1 1 1Z"'),
    saved.replace(/ d="[^"]+"/, ` d="${'M0 0q100 100 200 200Z'.repeat(600)}"`),
    '<svg><foreignObject><iframe srcdoc="<script>parent.hit()</script>"></iframe></foreignObject></svg>',
    '<img src="x" onerror="hit()">',
  ];
  const markup = scene('', 'value={value} onValueChange={setValue}', {
    more: `const [value, setValue] = useState(''); window.setValue = setValue;`,
  });
  const { holder, root, draft } = await open(tools, markup);
  const before = await page.evaluate(() => {
    window.hits = 0;
    window.hit = () => hits++;
    return root.querySelectorAll('*').length;
  });
  const set = (text) =>
    page.evaluate(
      ([text, mode]) => {
        if (mode === 'React') return setValue(text);
        holder.value = text;
        root.dispatchEvent(new Event('fui:refresh'));
      },
      [text, mode],
    );
  for (const text of strange) {
    await set(text);
    await expect(holder).toHaveValue(text);
    await expect(draft, 'it is a name like any other').toHaveValue(text);
    expect(await page.evaluate(() => root.querySelectorAll('*').length), 'and adds nothing').toBe(
      before,
    );
  }
  await set(saved);
  await expect.poll(() => page.evaluate(() => drawn())).toBe(2);
  const made = await page.evaluate(() =>
    Array.from(root.querySelectorAll('[data-part="ink"] *'), (node) => [
      node.localName,
      ...node.getAttributeNames(),
    ]),
  );
  expect(made, 'of a drawing only the numbers are taken').toEqual([
    ['g', 'transform'],
    ['path', 'd'],
    ['path', 'd'],
  ]);
  await expect(draft).toHaveValue('');
  await page.evaluate(() => pause(100));
  expect(await page.evaluate(() => hits), 'nothing of it ever runs').toBe(0);
}

/** A finger, a pen, the edge of the paper, and a paper that gets narrower. */
async function checkPaper(tools) {
  const { page, expect } = tools;
  const { holder, root, paper, button } = await open(tools, plain);
  await expect(paper).toHaveCSS('touch-action', 'none');
  const line = (await root.locator('[data-part="line"]').boundingBox()).width;
  const all = await page.evaluate(() => {
    // The second finger of a hand, while the first one writes.
    draw(way([20, -30], [80, -30]), { last: '' });
    draw(way([200, -30], [300, -30]), { pointerId: 8, isPrimary: false });
    draw(way([80, -30], [120, -30]));
    return drawn();
  });
  expect(all).toBe(1);
  await expect(holder).toHaveValue(kind);
  // The system takes the finger back.
  await page.evaluate(() => {
    draw(way([200, -30], [205, -30]), { last: 'pointercancel' });
  });
  expect(await page.evaluate(() => strokes().length), 'a swipe from the edge').toBe(1);
  await page.evaluate(() => draw(way([200, -30], [260, -30]), { last: 'pointercancel' }));
  expect(await page.evaluate(() => strokes().length), 'what was written stays').toBe(2);
  await button('Clear').click();

  // The hand lies on the paper before the pen comes, and again after it.
  await page.evaluate(() => {
    draw(way([200, 10], [203, 10]), { last: '' });
    draw(way([20, -30], [180, -50]), { pointerId: 9, pointerType: 'pen', pressure: 0.2 });
    draw(way([200, 10], [260, 10]));
  });
  await expect.poll(() => page.evaluate(() => strokes().length)).toBe(1);
  const high = () => page.evaluate(() => strokes().map(([, top, , bottom]) => bottom - top));
  await page.evaluate(() =>
    draw(way([20, -80], [180, -80]), { pointerId: 9, pointerType: 'pen', pressure: 0.1 }),
  );
  await page.evaluate(() =>
    draw(way([20, -60], [180, -60]), { pointerId: 9, pointerType: 'pen', pressure: 1 }),
  );
  const [, light, hard] = await high();
  expect(hard, 'pressed harder it is wider').toBeGreaterThan(light);
  await button('Clear').click();

  // Over the edge it goes along the edge, and nothing is cut off.
  await page.evaluate((line) => draw(way([20, -30], [line + 300, -60])), line);
  const [[, , edge]] = await page.evaluate(() => strokes());
  expect(edge).toBeGreaterThan(line - 4);
  expect(edge).toBeLessThan(line + 13);

  // A phone is turned. The drawing keeps its shape, and the value stays as it was.
  const value = await holder.inputValue();
  const shape = () =>
    page.evaluate(() => {
      const { x, right, width, height } = root
        .querySelector('[data-part="ink"] g')
        .getBoundingClientRect();
      const paper = root.querySelector('[data-part="paper"]').getBoundingClientRect();
      return { ratio: width / height, inside: x > paper.x - 13 && right < paper.right + 13 };
    });
  const { ratio } = await shape();
  const width = (value) =>
    page.evaluate((value) => (document.forms[0].style.inlineSize = value), value);
  await width('240px');
  await expect.poll(async () => (await shape()).inside).toBe(true);
  expect(Math.abs((await shape()).ratio / ratio - 1)).toBeLessThan(0.02);
  await expect(holder).toHaveValue(value);
  await page.evaluate(() => draw(way([10, -60], [200, -20])));
  expect(await page.evaluate(() => strokes().length), 'and it can go on').toBe(2);
  await width('');
  await button('Clear').click();

  // From right to left the line starts at the right, and a saved one comes back there.
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  await page.evaluate((line) => draw(way([line - 40, -30], [line - 200, -50])), line);
  const [[left, , right]] = await page.evaluate(() => strokes());
  expect([Math.abs(right + 40) < 4, Math.abs(left + 200) < 4]).toEqual([true, true]);
  await page.evaluate(() => (document.documentElement.dir = ''));
}

/** With real fingers, where the browser can have some. */
async function checkTouch({ page, mode, expect }) {
  if (!inChromium) return;
  const context = await page
    .context()
    .browser()
    .newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 640 } });
  try {
    const phone = await context.newPage();
    const tall = scene();
    await openForm({ page: phone, mode, origin: page.url() }, tall, listen);
    await phone.evaluate(() => (document.forms[0].style.paddingBlock = '300px 900px'));
    const client = await context.newCDPSession(phone);
    const swipe = async (points) => {
      const send = (type, touchPoints) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints });
      await send('touchStart', [points[0]]);
      for (const point of points.slice(1)) await send('touchMove', [point]);
      await send('touchEnd', []);
    };
    const box = await phone.locator('[data-part="paper"]').boundingBox();
    const down = (x, y) => Array.from({ length: 12 }, (_, i) => ({ x: x + i * 6, y: y - i * 9 }));
    await swipe(down(60, box.y + 120));
    await expect(phone.locator('#sign')).toHaveValue(kind);
    expect(await phone.evaluate(() => scrollY), 'a stroke does not scroll').toBe(0);
    await swipe(down(60, box.y + box.height + 150));
    await expect
      .poll(() => phone.evaluate(() => scrollY), 'beside it the page does')
      .toBeGreaterThan(20);
    const missed = await phone.evaluate(() =>
      [...root.querySelectorAll('button:not([hidden])')].flatMap((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return [-21, 21].filter(
          (far) =>
            document.elementFromPoint(x + width / 2, y + height / 2 + far)?.closest('button') !==
            button,
        );
      }),
    );
    expect(missed, 'a finger finds every button').toEqual([]);
    // A finger that wants to draw gets no keyboard over half of the page.
    await phone.getByRole('button', { name: 'Clear' }).tap();
    const draft = phone.locator('[data-part="draft"]');
    await expect(draft).toHaveAttribute('inputmode', 'none');
    await phone.getByRole('button', { name: 'Type instead' }).tap();
    await expect(draft).toBeFocused();
    await expect(draft).not.toHaveAttribute('inputmode');
  } finally {
    await context.close();
  }
}

/** Signed: nothing can be changed any more, unless the page lets it be taken back. */
async function checkSigned(tools) {
  const { page, expect, mode } = tools;
  const markup = scene(
    '',
    'signed={signed} onReopen={open && (() => { heard.push("reopen"); if (may) setSigned(false); })}',
    {
      more: `const [signed, setSigned] = useState(false); const [open, setOpen] = useState(true);
      const [may, setMay] = useState(false); Object.assign(window, { setSigned, setOpen, setMay });`,
    },
  );
  const { root, holder, draft, button } = await open(tools, markup, 'no-preference');
  await page.evaluate(() => draw(way([150, -90], [300, -50])));
  await expect(holder).toHaveValue(kind);
  const value = await holder.inputValue();
  const react = mode === 'React';
  const sign = (kind) =>
    page.evaluate(
      ([react, kind]) => {
        if (!react) return root.setAttribute('data-signed', kind);
        setOpen(kind === 'undoable');
        setSigned(true);
      },
      [react, kind],
    );
  const start = () =>
    page.evaluate(() => {
      const line = root.querySelector('[data-part="line"]').getBoundingClientRect();
      const { x, bottom } = root.querySelector('[data-part="ink"] g').getBoundingClientRect();
      return [Math.round(x - line.x), Math.abs(bottom - line.y) < 15];
    });
  await sign('');
  await expect(root.getByRole('button')).toHaveCount(0);
  await expect.poll(start, 'the ink goes to the start of the line').toEqual([0, true]);
  await page.evaluate(() => draw(way([10, -10], [200, -40])));
  await draft.press('x');
  await draft.press('ControlOrMeta+z');
  await expect(holder, 'and nothing changes the value').toHaveValue(value);
  await sign('undoable');
  await expect(button('Undo')).toBeVisible();
  await expect(button('Clear')).toBeHidden();
  // The page can keep it closed.
  if (!react)
    await page.evaluate(() => {
      window.may = false;
      root.addEventListener('fui:signature-reopen', (event) => {
        heard.push('reopen');
        if (!may) event.preventDefault();
      });
    });
  await heardBy(page);
  await button('Undo').click();
  expect(await heardBy(page)).toEqual(['reopen']);
  await expect(root).toHaveAttribute('data-signed', 'undoable');
  await page.evaluate((react) => (react ? setMay(true) : (window.may = true)), react);
  await button('Undo').click();
  await expect(root).not.toHaveAttribute('data-signed');
  await expect(holder, 'it is open again with the same ink').toHaveValue(value);
  await expect.poll(async () => (await start())[0]).toBeGreaterThan(140);
  await expect(button('Clear')).toBeVisible();
}

/** The page hides its own button once it is signed. Whoever used keys is not left without a place. */
async function checkAgreed(tools) {
  const { page, expect, mode } = tools;
  const markup = scene(
    'required',
    'required signed={signed} onReopen={() => setSigned(false)} actions={<button id="agree" hidden={signed}>Agree</button>}',
    {
      rest: '<div data-part="actions"><button id="agree">Agree</button></div>',
      more: 'const [signed, setSigned] = useState(false); window.setSigned = setSigned;',
    },
  );
  const { root, holder, draft, button } = await open(tools, markup);
  await page.evaluate((react) => {
    const show = (signed) => {
      if (react) return setSigned(signed);
      if (signed) root.dataset.signed = 'undoable';
      document.querySelector('#agree').hidden = signed;
    };
    document.forms[0].addEventListener('submit', () => show(true));
    if (!react) root.addEventListener('fui:signature-reopen', () => show(false));
  }, mode === 'React');
  await draft.pressSequentially('Ana Reis');
  await page.keyboard.press('Tab');
  await expect(button('Clear')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button('Agree')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button('Undo')).toBeFocused();
  await expect(root).toHaveAttribute('data-signed', 'undoable');
  await page.keyboard.press('Enter');
  await expect(draft).toBeFocused();
  await expect(draft).toBeEditable();

  // It was sent once. Somebody who starts again hears nothing about an empty field until the next time.
  await button('Clear').click();
  // A little before the line is still on the paper.
  await drawByMouse(page, [[-6, -20], ...wave]);
  await expect(holder).toHaveValue(kind);
  await button('Undo').click();
  await expect(holder).toHaveValue('');
  await page.evaluate(() => pause(100));
  await expect(root.locator('[data-part="error"]')).toHaveCount(0);
  await button('Agree').click();
  await expect(root.locator('[data-part="error"]')).toBeVisible();
}

/** The ink has the color of the text. What is saved is dark, and so is what is printed. */
async function checkInk(tools) {
  const { page, expect } = tools;
  const { root, holder } = await open(tools, plain);
  await page.evaluate(() => draw(way([10, -10], [200, -40])));
  await expect(holder).toHaveValue(kind);
  const value = await holder.inputValue();
  const colors = () =>
    root.evaluate((node) => [
      getComputedStyle(node.querySelector('[data-part="ink"]')).fill,
      getComputedStyle(node).color,
    ]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(async () => new Set(await colors()).size).toBe(1);
  expect((await colors())[0]).not.toBe('rgb(0, 0, 0)');
  await expect(holder).toHaveValue(value);
  await page.emulateMedia({ colorScheme: 'dark', media: 'print' });
  await expect.poll(async () => (await colors())[0]).toBe('rgb(0, 0, 0)');
  await page.emulateMedia({ colorScheme: 'light', media: 'screen' });
  // On its own, in any program, it is black on nothing.
  const dark = await page.evaluate(async () => {
    const image = new Image();
    image.src = 'data:image/svg+xml,' + encodeURIComponent(holder.value);
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [image.width, image.height];
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const inked = [];
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3] > 60) inked.push(data[i] + data[i + 1] + data[i + 2]);
    return [image.width, image.height, inked.length > 100, Math.max(...inked)];
  });
  expect(dark[0]).toBeGreaterThan(185);
  expect(dark[1]).toBeGreaterThan(28);
  expect(dark.slice(2)).toEqual([true, 0]);
}

/** The page has the last word on the value. */
async function checkPage(tools) {
  const { page, expect } = tools;
  const { holder, root, draft } = await open(
    tools,
    scene(
      '',
      'value={value} onValueChange={(next) => { told.push(next); if (!next.endsWith("x")) setValue(next.toUpperCase().startsWith("<SVG") ? next : next.toUpperCase()); }}',
      {
        more: `const [value, setValue] = useState('Ana'); window.setValue = setValue; window.told ??= [];`,
      },
    ),
  );
  await expect(draft).toHaveValue('Ana');
  await draft.focus();
  await draft.evaluate((node) => node.setSelectionRange(3, 3));
  await page.keyboard.type('b');
  await expect(draft, 'written in another way').toHaveValue('ANAB');
  await page.keyboard.type('x');
  await expect(draft, 'or not taken at all').toHaveValue('ANAB');
  await page.evaluate(() => setValue(''));
  await expect(draft).toHaveValue('');
  await page.evaluate(() => draw(way([10, -10], [200, -40])));
  await expect(holder).toHaveValue(kind);
  expect(await page.evaluate(() => told.at(-1))).toMatch(kind);
  await page.evaluate(() => setValue(''));
  await expect(root).toHaveAttribute('data-state', 'empty');
  expect(await page.evaluate(() => drawn())).toBe(0);
}

/** What somebody draws is in the form at once, also when the network is gone since the page came. */
async function checkOffline(tools) {
  const { page, expect } = tools;
  // With the files as a page gets them, where a part can come later.
  await mount(page, plain.html, { origin: tools.origin });
  await page.evaluate(listen);
  await expect(page.locator('[data-fui="signature"]')).toHaveAttribute('data-enhanced', '');
  await page.route('**/*', (route) => route.abort());
  await drawByMouse(page, wave);
  await expect(page.locator('#sign')).toHaveValue(kind);
  await page.locator('#send').click();
  expect(await heardBy(page)).toEqual(['input', 'change', 'drawn', 'sent']);
  await page.unroute('**/*');
}

/** Somebody wrote in another field first, and its text is not what the shortcut is for. */
async function checkElsewhere(tools) {
  const { page, expect } = tools;
  const { holder } = await open(tools, plain);
  await page.evaluate(() => {
    const mail = document.createElement('input');
    mail.id = 'mail';
    document.body.prepend(mail);
  });
  const mail = page.locator('#mail');
  await mail.click();
  await page.keyboard.type('ana@reis.pt');
  await drawByMouse(page, wave);
  await expect(holder).toHaveValue(kind);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(holder, 'the stroke came last').toHaveValue('');
  await expect(mail).toHaveValue('ana@reis.pt');
  await drawByMouse(page, wave);
  await expect(holder).toHaveValue(kind);
  await page.keyboard.type('!');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(holder, 'and now the letter did').toHaveValue(kind);
}

/** The page closes the field, or makes it narrower, while somebody draws. */
async function checkBetween(tools) {
  const { page, expect } = tools;
  const { holder, root } = await open(tools, scene());
  await page.evaluate(() => draw(way([20, -50], [120, -10])));
  await expect(holder).toHaveValue(kind);
  const value = await holder.inputValue();
  await page.evaluate(() => {
    draw(way([140, -60], [250, -5]), { last: '' });
    document.querySelector('fieldset').disabled = true;
    draw(way([250, -5], [300, -60]));
  });
  await expect(holder, 'what is closed does not change any more').toHaveValue(value);
  expect(await page.evaluate(() => drawn())).toBe(1);
  await page.evaluate(() => (document.querySelector('fieldset').disabled = false));
  const over = () =>
    root.evaluate((node) => {
      const box = (part) => node.querySelector(part).getBoundingClientRect();
      return box('[data-part="ink"] g').right - box('[data-part="paper"]').right;
    });
  await page.evaluate(async () => {
    draw(way([140, -60], [450, -5]), { last: '' });
    document.forms[0].style.inlineSize = '240px';
    await pause(100);
    draw(way([140, -60], [150, -5]));
  });
  await expect.poll(over, 'on the narrow paper it finds its place').toBeLessThan(13);
  await page.evaluate(() => (document.forms[0].style.inlineSize = ''));
  await expect.poll(over).toBeLessThan(-20);
  if (!inChromium) return;
  // The paper of a printer is narrower as well, and only Chromium can print here.
  await page.evaluate(() =>
    matchMedia('print').addEventListener('change', ({ matches }) => {
      const box = (part) => root.querySelector(part).getBoundingClientRect();
      if (!matches) return;
      const paper = box('[data-part="paper"]');
      window.printed = [paper.width < 400, box('[data-part="ink"] g').right < paper.right + 13];
    }),
  );
  await page.pdf({ format: 'A6' });
  expect(await page.evaluate(() => printed)).toEqual([true, true]);
}

/** What a key does is there at once, with the buttons that come with it. */
async function checkKeys(tools) {
  const { page, expect } = tools;
  const { root, draft, button } = await open(tools, plain, 'no-preference');
  const moves = () => root.evaluate((node) => node.getAnimations({ subtree: true }).length);
  await drawByMouse(page, wave);
  await expect.poll(moves).toBe(0);
  await button('Undo').press('Enter');
  await expect(button('Type instead')).toBeFocused();
  expect(await moves()).toBe(0);
  await draft.press('A');
  await expect(button('Clear')).toBeVisible();
  expect(await moves()).toBe(0);
}

/** A name that was there while nobody could see the field has its full size when it is shown. */
async function checkHidden(tools) {
  const { page, expect } = tools;
  const { draft } = await open(tools, scene('value="Ana Reis"', 'defaultValue="Ana Reis"'));
  const size = () => draft.evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
  expect(await size()).toBe(64);
  await page.evaluate(async () => {
    const form = document.forms[0];
    for (let i = 0; i < 2; i++) {
      form.hidden = true;
      await pause(50);
      root.dispatchEvent(new Event('fui:refresh'));
      if (i) root.dispatchEvent(new Event('fui:refresh'));
      form.hidden = false;
      await pause(50);
      (window.sizes ??= []).push(
        parseFloat(getComputedStyle(root.querySelector('[data-part="draft"]')).fontSize),
      );
    }
  });
  expect(await page.evaluate(() => sizes)).toEqual([64, 64]);
}

/** It came signed from the server. A form that starts again does not take that back. */
async function checkSignedBefore(tools) {
  const { page, expect } = tools;
  const { root, draft } = await open(
    tools,
    scene('value="Ana Reis"', 'defaultValue="Ana Reis" signed onReopen={() => heard.push("no")}', {
      root: 'data-signed="undoable"',
    }),
  );
  await page.evaluate(async () => {
    document.forms[0].reset();
    await pause(50);
  });
  await expect(root).toHaveAttribute('data-signed', 'undoable');
  await expect(draft).not.toBeEditable();
  expect(await heardBy(page)).toEqual([]);
}

/** Nothing of it is left when it stops, and it starts again where it was. */
async function checkStop(tools) {
  const { page, expect } = tools;
  const saved = await savedBy(tools);
  await open(tools, scene(`value='${saved}'`, ''));
  const html = await page.evaluate(async () => {
    delete root.dataset.fui;
    await pause(50);
    const html = root.outerHTML;
    root.dataset.fui = 'signature';
    return html;
  });
  expect(html.replace(/\s+/g, ' ')).not.toMatch(/data-|aria-(?!invalid)|tabindex/);
  await expect.poll(() => page.evaluate(() => drawn())).toBe(2);
}

export const fixture = ['signature'];
export default {
  signature: async (tools) => {
    for (const check of [
      checkDrawing,
      checkTyping,
      checkForm,
      checkStranger,
      checkPaper,
      checkSigned,
      checkAgreed,
      checkInk,
      checkTouch,
      checkElsewhere,
      checkBetween,
      checkKeys,
      checkHidden,
      checkSignedBefore,
    ])
      await check(tools);
    if (tools.mode === 'React') await checkPage(tools);
    else {
      await checkStop(tools);
      await checkOffline(tools);
    }
  },
};
