import { engine } from '../engine.mjs';
import { openForm } from './details.mjs';
import { mount } from './pickers.mjs';
import { mount as mountReact } from './react.mjs';
import { plain, silent } from './standards.mjs';

/*
  A field with several values: what somebody types, pastes, chooses and takes away, and what the form
  sends. Each scene is used with keys, a pointer or a finger, in HTML and in React.
*/

const save = '<button>Save</button><button type="reset">Start over</button>';
const saveIn =
  '<Button type="submit">Save</Button><Button type="reset" tone="neutral">Start over</Button>';
const known = ['ferry', 'fishing', 'harbor', 'whales'];

/**
 * One field in a form. `more` and `input` are attributes, `props` the same for React. Without
 * suggestions `options` is null.
 */
const scene = (
  values,
  { more = '', input = '', props = '', options = known, pills = '' } = {},
) => ({
  html: `<form><div data-fui="tags-input" ${more}><label for="tags">Keywords</label>
    <input data-fui="input" type="text" id="tags" name="tags" value="${values.join(', ')}" ${input}
      ${options ? 'list="known"' : ''} placeholder="Add a keyword" />${pills}
    ${options ? `<datalist id="known">${options.map((value) => `<option value="${value}"></option>`).join('')}</datalist>` : ''}
    </div>${save}</form>`,
  jsx: `return <form><Forma.TagsInput id="tags" name="tags" label="Keywords" placeholder="Add a keyword"
    defaultValue={${JSON.stringify(values)}} ${options ? `suggestions={${JSON.stringify(options)}}` : ''}
    ${props} />${saveIn}</form>;`,
});
/** Notes the events of the field and what the form sends, and stays on the page. */
const listen = () => {
  window.heard = [];
  for (const type of ['before-tags-change', 'tags-change', 'create'])
    addEventListener('fui:' + type, ({ detail }) => window.heard.push([type, detail]));
  addEventListener('submit', (event) => {
    event.preventDefault();
    window.heard.push(['submit', new FormData(event.target).getAll('tags')]);
  });
};
const heard = (page) => page.evaluate(() => window.heard.splice(0));
const partsOf = (page) => ({
  draft: page.locator('[data-part="draft"]'),
  pills: page.locator('[data-part="pill"]'),
  rows: page.locator('[role="option"]:visible'),
  error: page.locator('[data-part="error"]:visible'),
});
const sent = (page) =>
  page.evaluate(() => new FormData(document.querySelector('form')).getAll('tags'));
/** Which pill has the focus, or which other part. */
const focused = (page) =>
  page.evaluate(() => {
    const { dataset, parentElement, localName } = document.activeElement;
    return parentElement?.dataset.value ?? dataset.part ?? localName;
  });

async function checkTyping(tools) {
  const { page, expect } = tools;
  await openForm(tools, scene(['harbor']), listen);
  const { draft, pills, rows } = partsOf(page);
  await page.getByText('Keywords', { exact: true }).click();
  await expect(draft, 'the label leads to the field').toBeFocused();
  await expect(draft).toHaveAccessibleName('Keywords');
  await expect(draft).toHaveAccessibleDescription(/1 value: harbor/);
  await page.keyboard.type('low tide');
  await page.keyboard.press('Enter');
  await expect(pills).toHaveText(['harbor', 'low tide']);
  await expect(draft).toHaveValue('');
  const value = ['harbor', 'low tide'];
  const change = { value, added: ['low tide'], removed: [] };
  expect(await heard(page), 'Enter adds, and does not send').toEqual([
    ['create', { value: 'low tide' }],
    ['before-tags-change', change],
    ['tags-change', change],
  ]);
  await page.keyboard.type('fog, rain;');
  await expect(pills).toHaveText(['harbor', 'low tide', 'fog', 'rain']);
  await expect(rows, 'the list leaves what is below it free').toHaveCount(0);
  await page.keyboard.type('fog,');
  await expect(pills, 'nothing is there twice').toHaveCount(4);
  await expect(draft).toHaveValue('');

  // Whoever goes on loses nothing, on every way out.
  await page.keyboard.type('sun');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Save' }), 'Tab goes on').toBeFocused();
  await expect(pills).toHaveCount(5);
  await draft.fill('wind');
  // The open list lies over what is below the field, so the press goes beside it.
  await page.mouse.click(2, 2);
  await expect(pills).toHaveCount(6);
  await draft.fill('snow');
  await page.evaluate(() => document.querySelector('form').requestSubmit());
  const all = ['harbor', 'low tide', 'fog', 'rain', 'sun', 'wind', 'snow'];
  expect((await heard(page)).at(-1), 'one entry for each').toEqual(['submit', all]);
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(pills).toHaveText(['harbor']);
  expect(await sent(page)).toEqual(['harbor']);
  // A script can do it while somebody is still typing.
  await draft.fill('mist');
  await page.evaluate(() => document.querySelector('form').reset());
  await expect(draft).toHaveValue('');
  await expect(pills).toHaveText(['harbor']);
}

async function checkKeys(tools) {
  const { page, expect } = tools;
  await openForm(tools, scene(['a', 'b', 'c', 'd']), listen);
  const { draft, pills } = partsOf(page);
  await draft.focus();
  const press = async (key, at, values) => {
    await page.keyboard.press(key);
    expect(await focused(page), key).toBe(at);
    await expect(pills).toHaveText(values);
  };
  await press('Backspace', 'd', ['a', 'b', 'c', 'd']);
  await press('Backspace', 'c', ['a', 'b', 'c']);
  await press('Home', 'a', ['a', 'b', 'c']);
  await press('ArrowRight', 'b', ['a', 'b', 'c']);
  await press('Delete', 'c', ['a', 'c']);
  await press('ArrowLeft', 'a', ['a', 'c']);
  await press('End', 'c', ['a', 'c']);
  await press('ArrowRight', 'draft', ['a', 'c']);
  await press('ArrowLeft', 'c', ['a', 'c']);
  await press('x', 'draft', ['a', 'c']);
  await expect(draft, 'a letter is for the field').toHaveValue('x');
  // A key that is held down empties the field, and not what is in front of it.
  for (let count = 0; count < 4; count++) await page.keyboard.down('Backspace');
  await page.keyboard.up('Backspace');
  await expect(pills).toHaveCount(2);
  await expect(draft).toBeFocused();
  await press('Backspace', 'c', ['a', 'c']);
  await press('Delete', 'draft', ['a']);
  await press('Backspace', 'a', ['a']);
  await press('Backspace', 'draft', []);
  expect(await sent(page), 'the server hears that there is none').toEqual(['']);

  // From right to left the arrows change places.
  await openForm(tools, scene(['a', 'b']), () => (document.documentElement.dir = 'rtl'));
  await draft.focus();
  await press('ArrowRight', 'b', ['a', 'b']);
  await press('ArrowRight', 'a', ['a', 'b']);
  await press('ArrowLeft', 'b', ['a', 'b']);
}

async function checkPointer(tools) {
  const { page, expect } = tools;
  await openForm(
    tools,
    scene(['a', 'b', 'c'], { more: 'data-clearable data-limit="4"', props: 'clearable limit={4}' }),
    listen,
  );
  const { draft, pills, rows } = partsOf(page);
  const count = page.locator('[data-part="selection-count"]');
  await expect(count).toHaveText('3 of 4');
  await page.getByRole('button', { name: 'Remove b' }).click();
  await expect(pills).toHaveText(['a', 'c']);
  expect(await focused(page), 'a finger that removes one brings up no keyboard').toBe('body');
  await draft.click();
  await page.keyboard.type('f');
  await expect(rows).toHaveText(['ferry', 'fishing', 'Add “f”']);
  await rows.first().click();
  await expect(pills).toHaveText(['a', 'c', 'ferry']);
  await expect(draft).toBeFocused();
  await expect(rows, 'the chosen one is left out').toHaveText(['fishing', 'harbor', 'whales']);
  await rows.last().click();
  await expect(count).toHaveText('4 of 4');
  await expect(rows).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear Keywords' }).click();
  await expect(pills).toHaveCount(0);
  await expect(count).toHaveText('0 of 4');
}

async function checkPaste(tools) {
  const { page, expect } = tools;
  const paste = (text) =>
    draft.evaluate((node, text) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', text);
      const event = { clipboardData, bubbles: true, cancelable: true };
      node.dispatchEvent(new ClipboardEvent('paste', event));
    }, text);
  await openForm(tools, scene([], { options: null }), listen);
  const { draft, pills } = partsOf(page);
  await draft.focus();
  await paste('one, two; three\r\nfour\tfive, one');
  await expect(pills).toHaveText(['one', 'two', 'three', 'four', 'five']);
  await paste('"six, seven", eight');
  await expect(pills, 'quotes keep a comma, as in a CSV file').toHaveCount(7);
  expect((await sent(page)).slice(-2)).toEqual(['six, seven', 'eight']);

  // The letters of an input method are not finished before it says so.
  const composed = await draft.evaluate((node) => {
    const tell = (type, more) =>
      node.dispatchEvent(new CompositionEvent(type, { bubbles: true, ...more }));
    tell('compositionstart');
    node.value = 'かき、';
    const input = { bubbles: true, isComposing: true, inputType: 'insertCompositionText' };
    node.dispatchEvent(new InputEvent('input', { ...input, data: 'かき、' }));
    const enter = { key: 'Enter', isComposing: true, bubbles: true, cancelable: true };
    const free = node.dispatchEvent(new KeyboardEvent('keydown', enter));
    const before = node.value;
    tell('compositionend', { data: 'かき、' });
    return [free, before];
  });
  expect(composed).toEqual([true, 'かき、']);
  await expect(pills.last()).toHaveText('かき');
}

async function checkRules(tools) {
  const { page, expect } = tools;
  const { draft, pills, rows, error } = partsOf(page);
  /** Types it, and tells what is left in the field and what is wrong. */
  const add = async (text, left, words) => {
    await draft.fill(text);
    await draft.press('Enter');
    await expect(draft).toHaveValue(left);
    if (words) await expect(error).toHaveText(words);
    else await expect(error).toHaveCount(0);
  };
  await openForm(
    tools,
    scene([], {
      options: null,
      more: 'data-min-length="3" data-max-length="6" data-pattern="[a-z]+" data-limit="2"',
      props: 'minLength={3} maxLength={6} pattern="[a-z]+" limit={2} required',
      input: 'required',
    }),
    listen,
  );
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(draft, 'the field that people see is the one that is wrong').toBeFocused();
  await expect(error).toHaveCount(1);
  await expect(draft).toHaveAttribute('aria-invalid', 'true');
  expect(await heard(page), 'and nothing is sent').toEqual([]);
  await add('ab', 'ab', 'Use at least 3 characters.');
  await add('lighthouse', 'lighthouse', 'Use at most 6 characters.');
  await add('R2D2', 'R2D2', /./);
  await add('fog', '');
  await add('rain', '');
  await add('snow', 'snow', 'The limit is 2. Remove one to add another.');
  await expect(pills).toHaveText(['fog', 'rain']);
  await page.getByRole('button', { name: 'Save' }).click();
  expect(await heard(page).then((all) => all.at(-1)[0]), 'a word that is left stops the form').toBe(
    'tags-change',
  );
  await draft.fill('');
  await expect(error).toHaveCount(0);

  const accents = scene(['Açores'], { more: 'data-ignore-case', props: 'ignoreCase' });
  // The page of the scene does not name its encoding.
  accents.html = accents.html.replace('ç', '&ccedil;');
  await openForm(tools, accents);
  await add('ACORES', '');
  await add('Harbor', '');
  await expect(pills, 'the suggestion has the spelling').toHaveText(['Açores', 'harbor']);

  await openForm(tools, scene([], { more: 'data-known-only', props: 'knownOnly' }));
  await draft.pressSequentially('wha');
  await expect(rows).toHaveText(['whales']);
  await draft.press('Enter');
  await expect(pills, 'Enter takes the first match').toHaveText(['whales']);
  await add('zebra', 'zebra', 'Choose one of the suggestions.');

  const email = scene([], { options: null, props: 'type="email"' });
  email.html = email.html.replace('type="text"', 'type="email" multiple');
  await openForm(tools, email);
  await expect(draft).toHaveAttribute('inputmode', 'email');
  await add('ana@example.com, nope', 'nope', /./);
  await expect(pills).toHaveText(['ana@example.com']);

  // Two web addresses in one input of that type would be one wrong address.
  await openForm(tools, scene([], { options: null, more: 'data-type="url"', props: 'type="url"' }));
  await expect(draft).toHaveAttribute('inputmode', 'url');
  await add('https://a.example, https://b.example', '');
  await add('harbor', 'harbor', /./);
  await draft.fill('');
  await expect(pills).toHaveText(['https://a.example', 'https://b.example']);
  const fine = await page.evaluate(() => document.querySelector('#tags').validity.valid);
  expect(fine, 'the browser lets the form go').toBe(true);
}

/** The markup of a page that writes the pills, measured before the script knows of it and after. */
async function checkStill(tools) {
  const { page, expect } = tools;
  const values = ['harbor', 'lighthouse', 'ferry times', 'volcanic coast', 'whales', 'low tide'];
  const pills = `<div data-part="pills">${values
    .map((value) => `<span data-part="pill" data-value="${value}"><bdi>${value}</bdi></span>`)
    .join('')}</div>`;
  const { html } = scene(values, { options: null, pills });
  // Without the script it is a text field with commas, and no pills lie over that.
  await silent(page, html, async (tab) => {
    await expect(tab.locator('#tags')).toHaveValue(values.join(', '));
    await expect(tab.locator('[data-part="pill"]:visible')).toHaveCount(0);
  });
  await openForm(tools, scene([], { options: null }));
  await expect(page.locator('[data-part="draft"]')).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  const { before, started } = await page.evaluate((html) => {
    window.places = () =>
      [...document.querySelectorAll('form, [data-part="pills"], [data-part="pill"]')].map(
        (node) => {
          const { x, y, width, height } = node.getBoundingClientRect();
          return [x, y, width, height].map(Math.round).join(' ');
        },
      );
    const main = document.querySelector('main');
    main.style.inlineSize = '20rem';
    main.innerHTML = html;
    // In the same step, so the library cannot have seen it yet.
    const before = window.places();
    return { before, started: document.querySelectorAll('[data-part="draft"]').length };
  }, html);
  expect(started, 'measured before the script').toBe(0);
  expect(before).toHaveLength(values.length + 2);
  await expect(page.locator('[data-part="remove"]')).toHaveCount(values.length);
  expect(await page.evaluate(() => window.places()), 'nothing moves').toEqual(before);
}

/** What the page does with the values in React: it has them, and can say no. */
/** A long list costs a few looks at each value, and not one at every other value for each. */
async function checkMany(tools) {
  const { page, expect } = tools;
  await openForm(tools, scene([], { options: null }));
  const { draft, pills } = partsOf(page);
  const looks = await draft.evaluate((node) => {
    const { normalize } = String.prototype;
    let count = 0;
    String.prototype.normalize = function (...form) {
      count++;
      return normalize.apply(this, form);
    };
    const clipboardData = new DataTransfer();
    const words = Array.from({ length: 1000 }, (_, index) => 'person' + index);
    clipboardData.setData('text/plain', words.join('\n'));
    node.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
    );
    String.prototype.normalize = normalize;
    return count;
  });
  await expect(pills).toHaveCount(1000);
  // It was two million.
  expect(looks).toBeLessThan(20_000);
}

/** What is being typed stays, whatever a server puts in its place meanwhile. */
async function checkDraft(tools) {
  const { page, expect } = tools;
  await openForm(tools, scene(['a'], { more: 'data-filter="none"' }), listen);
  const { draft, pills, rows, error } = partsOf(page);
  await draft.pressSequentially('ha');
  await page.locator('datalist').evaluate((list) => {
    list.outerHTML = '<datalist id="known"><option value="hamburg"></option></datalist>';
  });
  await expect(rows.first(), 'another datalist').toHaveText('hamburg');
  await expect(draft).toBeFocused();
  await expect(draft).toHaveValue('ha');
  await page.keyboard.type('m');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(pills).toHaveText(['a', 'hamburg']);

  // Two names with a comma are still two when there is room for them.
  await page
    .locator('[data-fui="tags-input"]')
    .evaluate((root) => root.setAttribute('data-limit', 2));
  await draft.evaluate((node) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', '"Smith, Ann", "Doe, Jo"');
    node.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
    );
  });
  await expect(error).toHaveText('The limit is 2. Remove one to add another.');
  await expect(draft).toHaveValue('"Smith, Ann", "Doe, Jo"');
  await page
    .locator('[data-fui="tags-input"]')
    .evaluate((root) => root.removeAttribute('data-limit'));
  await draft.press('End');
  await draft.press('Space');
  await draft.press('Enter');
  await expect(pills).toHaveText(['a', 'hamburg', 'Smith, Ann', 'Doe, Jo']);
}

async function checkPage({ page, expect }) {
  const { draft, pills } = partsOf(page);
  await mountReact(
    { page },
    `const [value, setValue] = useState(['a', 'b']);
     window.set = (next) => change(() => setValue(next));
     window.values = value;
     return <form><TagsInput label="Keywords" name="tags" value={value} suggestions={['fog']}
       onCreate={(word) => word !== 'spam'}
       onValueChange={(next) => next.length < 4 && setValue(next)} /></form>;`,
  );
  await draft.fill('c');
  await draft.press('Enter');
  await expect(pills).toHaveText(['a', 'b', 'c']);
  expect(await page.evaluate(() => window.values)).toEqual(['a', 'b', 'c']);
  await draft.fill('d');
  await draft.press('Enter');
  await expect(draft, 'the page has refused it').toHaveValue('d');
  await expect(pills).toHaveCount(3);
  await page.evaluate(() => window.set(['x']));
  await expect(pills).toHaveText(['x']);
  await draft.fill('spam');
  await draft.press('Enter');
  await expect(draft, 'and so has onCreate').toHaveValue('spam');
  await expect(pills).toHaveText(['x']);

  // A page that asks its server first. Meanwhile somebody goes on with the next word.
  await mountReact(
    { page },
    `const [value, setValue] = useState(['a']);
     return <form><TagsInput label="Keywords" name="tags" value={value}
       onValueChange={(next) => (window.agree = () => change(() => setValue(next)))} /></form>;`,
  );
  await draft.fill('b');
  await draft.press('Enter');
  await expect(draft).toHaveValue('b');
  await draft.fill('lightho');
  await page.evaluate(() => window.agree());
  await expect(pills).toHaveText(['a', 'b']);
  await expect(draft, 'the next word stays').toHaveValue('lightho');

  // A page that writes the values in its own way, at once or a moment later.
  for (const later of [false, true]) {
    await mountReact(
      { page },
      `const [value, setValue] = useState(['fog']);
       const small = (next) => setValue([...new Set(next.map((one) => one.toLowerCase()))]);
       return <form><TagsInput label="Keywords" name="tags" value={value}
         onValueChange={(next) => (${later} ? setTimeout(() => change(() => small(next)), 50) : small(next))} /></form>;`,
    );
    await draft.pressSequentially('Harbor,');
    await expect(pills).toHaveText(['fog', 'harbor']);
    await expect(draft, 'the page has taken it, in small letters').toHaveValue('');
    await draft.pressSequentially('no,');
    await expect(pills).toHaveText(['fog', 'harbor', 'no']);
    await expect(draft).toHaveValue('');
    await draft.pressSequentially('FOG,');
    await expect(draft, 'it has that one already').toHaveValue('');
    await expect(pills).toHaveCount(3);
  }
}

/** The same with a script beside plain HTML. */
async function checkTidy(tools) {
  const { page, expect } = tools;
  await openForm(tools, scene(['fog']), () => {
    window.told = [];
    addEventListener('input', ({ target }) => {
      if (target.name) target.value = target.value.toLowerCase();
    });
    addEventListener('fui:tags-change', ({ detail }) => window.told.push(detail));
  });
  const { draft, pills } = partsOf(page);
  await draft.pressSequentially('Harbor,no,');
  await expect(pills).toHaveText(['fog', 'harbor', 'no']);
  await expect(draft).toHaveValue('');
  expect(await page.evaluate(() => window.told)).toEqual([
    { value: ['fog', 'harbor'], added: ['harbor'], removed: [] },
    { value: ['fog', 'harbor', 'no'], added: ['no'], removed: [] },
  ]);
}

async function checkStop(tools) {
  const { page, expect } = tools;
  await openForm(tools, scene(['a', 'b'], { more: 'data-joined' }), () => {
    addEventListener('fui:before-tags-change', (event) => event.preventDefault(), { once: true });
  });
  const { draft, pills } = partsOf(page);
  await draft.fill('c');
  await draft.press('Enter');
  await expect(draft, 'the page can stop a change').toHaveValue('c');
  await expect(pills).toHaveText(['a', 'b']);
  expect(await sent(page), 'one entry with commas').toEqual(['a, b']);
  await page.locator('#tags').evaluate((input) => {
    input.value = 'x, y';
    input.parentElement.dispatchEvent(new Event('fui:refresh'));
  });
  await expect(pills, 'a script writes into the input of the page').toHaveText(['x', 'y']);
  await page.locator('#tags').evaluate((input) => (input.readOnly = true));
  await expect(page.locator('[data-part="remove"]:visible')).toHaveCount(0);
  expect(await sent(page)).toEqual(['x, y']);

  await comesBack(tools);

  // Once it stops, the field of the page is there again, for the keyboard and a screen reader too.
  await page.goto(new URL('/forma/LICENSE', page.url()).href);
  await mount(tools, scene(['harbor']).html);
  await expect(pills).toHaveCount(1);
  await page.evaluate(() => window.unmount());
  await expect(draft).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Keywords' })).toHaveJSProperty('tabIndex', 0);
}

/** A word that is not a pill yet comes back wherever the browser brings back a field of its own. */
async function comesBack({ page, expect }) {
  const { draft, pills } = partsOf(page);
  const own = '<label>Own <input id="own" /></label>';
  const other =
    '<div data-fui="tags-input"><label for="b">B</label><input id="b" name="b" /></div>';
  const off = other.replaceAll('"b"', '"c"').replace(' />', ' autocomplete="off" />');
  await plain(page, scene(['harbor'], { options: null }).html + own + other + off);
  const write = async (index, word) => {
    await page.locator('#own').fill(word);
    await draft.nth(index).fill(word);
  };
  const away = async () => {
    await page.goto(new URL('/forma/LICENSE', page.url()).href);
    await page.goBack();
  };
  /** The same as in a field of the browser itself. */
  const isBack = async (index, why) => {
    await page.locator('html[data-done]').waitFor({ state: 'attached' });
    const word = await page.locator('#own').inputValue();
    // It is the third that says `autocomplete="off"`.
    await expect(draft.nth(index), why).toHaveValue(index < 2 ? word : '');
    for (const other of [0, 1, 2])
      if (other !== index) await expect(draft.nth(other), why + ', the others').toHaveValue('');
    await expect(pills, why).toHaveText(['harbor']);
    return word;
  };
  for (const index of [0, 1, 2]) {
    await write(index, 'sun');
    await away();
    expect(await isBack(index, 'on the way back')).toBe('sun');
    await write(index, '');
    await away();
    expect(await isBack(index, 'emptied')).toBe('');
  }
  await write(0, 'fog');
  await page.reload();
  // Only Firefox keeps the fields here.
  expect(await isBack(0, 'after a reload')).toBe(engine === 'firefox' ? 'fog' : '');
}

/** On a phone every cross takes a whole finger, and none of them reaches into the next one. */
async function checkTouch({ page, mode, expect }) {
  const context = await page
    .context()
    .browser()
    .newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 700 } });
  try {
    const phone = await context.newPage();
    // The address of the scene leads nowhere until openForm() has answered it for this page too.
    await phone.goto(new URL('/', page.url()).href);
    const values = ['fog', 'rain', 'sun', 'low tide', 'wind', 'snow'];
    await openForm({ page: phone, mode }, scene(values, { options: null }));
    const { pills } = partsOf(phone);
    await expect(phone.locator('[data-part="remove"]')).toHaveCount(values.length);
    // From the middle of each cross to the edges of a square of 44 pixels.
    const missed = await phone.evaluate(() =>
      [...document.querySelectorAll('[data-part="remove"]')].flatMap((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        const [middle, line] = [x + width / 2, y + height / 2];
        return [
          [0, -21],
          [0, 21],
          [-21, 0],
          [21, 0],
        ]
          .filter(([dx, dy]) => document.elementFromPoint(middle + dx, line + dy) !== button)
          .map((way) => [button.ariaLabel, ...way].join(' '));
      }),
    );
    expect(missed, 'a finger finds every cross').toEqual([]);
    await phone.locator('[data-part="remove"]').nth(1).tap();
    await expect(pills).toHaveText(['fog', 'sun', 'low tide', 'wind', 'snow']);
    expect(await focused(phone), 'and brings up no keyboard').toBe('body');
  } finally {
    await context.close();
  }
}

export const fixture = ['tags-input'];
export default {
  'tags-input': async (tools) => {
    for (const check of [checkTyping, checkKeys, checkPointer, checkPaste, checkRules, checkTouch])
      await check(tools);
    if (tools.mode === 'React') await checkPage(tools);
    else
      for (const check of [checkStill, checkStop, checkTidy, checkMany, checkDraft])
        await check(tools);
  },
};
