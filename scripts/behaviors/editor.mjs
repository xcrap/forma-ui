// The style of a paragraph, the formats that a page has named, alignment and the row of tools. What
// is pasted here tries to bring along what nobody has allowed.

import { only } from '../catalog-browser.mjs';
import { patience } from '../patience.mjs';
import { openForm } from './details.mjs';
import { inWebKit, plain } from './standards.mjs';

const formats = [
  { name: 'lead', label: 'Lead', type: 'paragraph', keys: 'Mod+Alt+1' },
  { name: 'note', label: 'Note', type: 'paragraph', className: 'note note-info' },
  // Its class is one of the two above, and an element with both is only the longer one.
  { name: 'aside', label: 'Aside', type: 'paragraph', className: 'note-info' },
  { name: 'small-caps', label: 'Small caps', keys: 'Mod+Shift+K' },
  { name: 'place', label: 'Place', attribute: 'data-term', icon: 'map-pin' },
];
const option = ({ name, label, type = 'mark', className, attribute, icon, keys }) =>
  `<option value="${name}" data-type="${type}"
    ${className ? `data-class="${className}"` : ''} ${attribute ? `data-attribute="${attribute}"` : ''}
    ${icon ? `data-icon="${icon}"` : ''} ${keys ? `data-keys="${keys}"` : ''}>${label}</option>`;
const names = {
  bold: 'Bold',
  italic: 'Italic',
  list: 'Bullet list',
  undo: 'Undo',
  redo: 'Redo',
  'align-start': 'Align to the start',
  'align-center': 'Center',
  'align-end': 'Align to the end',
  'align-justify': 'Justify',
};
const sides = ['align-start', 'align-center', 'align-end', 'align-justify'];
/** One editor as markup and as JSX. In the markup nothing has a name that the engine can give. */
function scene({ label, tools, saved = '', own = formats, root = '', props = '' }) {
  const tool = (name) =>
    name === 'style'
      ? '<div data-part="styles"></div>'
      : `<button type="button" data-format="${name}" ${
          names[name] ? `aria-label="${names[name]}"` : ''
        }></button>`;
  return {
    html: `<div data-fui="editor" ${root}>
      <div role="group" aria-label="${label} tools" data-part="toolbar">${tools.map(tool).join('')}</div>
      <div data-part="document" role="textbox" aria-multiline="true" contenteditable="true"
        aria-label="${label}"></div>
      ${root.includes('data-max-length') ? '<small data-part="character-count"></small>' : ''}
      <textarea name="${label}" data-part="value" hidden readonly>${saved.replaceAll('<', '&lt;')}</textarea>
      <datalist data-part="formats">${own.map(option).join('')}</datalist></div>`,
    jsx: `<Forma.Editor label="${label}" name="${label}" tools={${JSON.stringify(tools)}}
      formats={${JSON.stringify(own)}} defaultHTML={${JSON.stringify(saved)}} ${props} />`,
  };
}
async function open(tools, ...scenes) {
  await openForm(tools, {
    html: `<form>${scenes.map(({ html }) => html).join('')}<button type="reset">Reset</button></form>`,
    jsx: `return <form>${scenes.map(({ jsx }) => jsx).join('')}<Button type="reset">Reset</Button></form>;`,
  });
  await tools
    .expect(tools.page.locator('[data-fui="editor"][data-ready]'))
    .toHaveCount(scenes.length);
}
const paste = (text, html) =>
  text.evaluate((node, markup) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/html', markup);
    node.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
    );
  }, html);
/** What the clipboard makes of an empty text. */
async function pasted({ page }, text, value, html) {
  await text.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await paste(text, html);
  return value.inputValue();
}

/** The menu names the style at the caret, and changes it for whoever has only keys. */
async function menuOfStyles(tools) {
  const { page, expect } = tools;
  await open(
    tools,
    scene({
      label: 'Story',
      tools: ['style', 'bold', 'small-caps', 'place', 'undo', 'redo'],
      saved:
        '<p class="lead other">One two</p><h2>Title</h2><p class="intro">Plain <span class="small-caps">caps</span></p>',
      root: 'data-markdown data-max-length="200"',
      props: 'markdown maxLength={200}',
    }),
  );
  const text = page.getByRole('textbox', { name: 'Story' });
  const value = page.locator('[name="Story"]');
  const bar = page.getByRole('toolbar');
  const style = bar.getByRole('button', { name: /^Text style/ });
  const saved =
    '<p class="lead">One two</p><h2>Title</h2><p>Plain <span class="small-caps">caps</span></p>';
  await expect(value, 'only what the page has named').toHaveValue(saved);
  await expect(style).toHaveAccessibleName('Text style Lead');

  await text.locator('h2').click();
  await expect(style).toHaveAccessibleName('Text style Heading 2');
  const width = () => style.evaluate((button) => button.offsetWidth);
  const wide = await width();
  await text.locator('p').last().click();
  await expect(style).toHaveAccessibleName('Text style Text');
  expect(await width(), 'nothing moves with the caret').toBe(wide);

  // The tools are one stop of the Tab key, and the arrows go around in it.
  const caps = bar.getByRole('button', { name: 'Small caps' });
  await expect(caps).toHaveAttribute('aria-keyshortcuts', 'Shift+Meta+K Control+Shift+K');
  await text.locator('p').first().click();
  await page.keyboard.press('ControlOrMeta+ArrowUp');
  await page.keyboard.press('Home');
  await page.keyboard.press('Alt+F10');
  await expect(style).toBeFocused();
  await expect(bar.locator('button[tabindex="0"]')).toHaveCount(1);
  await page.keyboard.press('ArrowRight');
  await expect(bar.getByRole('button', { name: 'Bold' })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(style).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(text, 'the next stop is the text').toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(style).toBeFocused();

  // A key opens the menu on the style that the text has.
  await page.keyboard.press('ArrowDown');
  const row = (name) => page.getByRole('menuitemradio', { name });
  await expect(row('Lead')).toBeFocused();
  await expect(row('Lead')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('menuitemradio')).toHaveText([
    /^Text/,
    /^Heading 2/,
    /^Heading 3/,
    /^Quote/,
    /^Lead/,
    /^Note/,
    /^Aside/,
  ]);
  await page.keyboard.press('Escape');
  await expect(style).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('n');
  await expect(row('Note')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(text).toBeFocused();
  await expect(value).toHaveValue(saved.replace('lead', 'note note-info'));
  await expect(style).toHaveAccessibleName('Text style Note');

  // With the pointer the selected words stay selected, and one undo takes one choice back.
  await text
    .locator('p')
    .first()
    .dblclick({ position: { x: 24, y: 24 } });
  const word = await page.evaluate(() => String(getSelection()).trim());
  await style.click();
  await row('Quote').click();
  await expect(value).toHaveValue(/^<blockquote><p>One two<\/p><\/blockquote><h2>/);
  expect(await page.evaluate(() => String(getSelection()).trim())).toBe(word);
  await style.click();
  await row('Heading 3').click();
  await expect(value, 'one style at a time').toHaveValue(/^<h3>One two<\/h3><h2>/);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(value).toHaveValue(/^<blockquote><p>One two<\/p><\/blockquote><h2>/);

  // The keys of the page, and the tools of its marks.
  await page.keyboard.press('ControlOrMeta+Alt+1');
  await expect(value).toHaveValue(/<p class="lead">One two<\/p>/);
  await page.keyboard.press('ControlOrMeta+Shift+k');
  await expect(caps).toHaveAttribute('aria-pressed', 'true');
  await bar.getByRole('button', { name: 'Place' }).click();
  await expect(text.locator('p').first().locator('[data-term="place"]')).toHaveText(word);
  await caps.click();
  await expect(text.locator('p').first().locator('.small-caps')).toHaveCount(0);

  // The letters count, and what they wear does not. After the last line of a lead comes plain text.
  await text.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('ControlOrMeta+Alt+0');
  await page.keyboard.press('ControlOrMeta+Alt+1');
  await page.keyboard.type('First');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Second');
  await expect(value).toHaveValue('<p class="lead">First</p><p>Second</p>');
  await expect(page.locator('[data-part="character-count"]')).toHaveText('12 / 200');
  // A typed sign works on a paragraph of the page as on any other.
  await page.keyboard.press('Enter');
  await page.keyboard.press('ControlOrMeta+Alt+1');
  await page.keyboard.type('# Third');
  await expect(value).toHaveValue('<p class="lead">First</p><p>Second</p><h1>Third</h1>');
  await expect(style).toHaveAccessibleName('Text style Heading 1');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(value).toHaveValue(saved);
}

/** Nothing comes in that the page has not named, whatever a clipboard says about itself. */
async function onlyWhatIsNamed(tools) {
  const { page, expect } = tools;
  await page.evaluate(() => (window.ran = 0));
  const bad = [
    { name: 'press', label: 'Press', attribute: 'onclick' },
    { name: 'paint', label: 'Paint', attribute: 'style' },
    { name: 'dialog', label: 'Dialog', attribute: 'data-fui' },
    { name: 'two words', label: 'Two' },
  ];
  await open(
    tools,
    scene({ label: 'Named', tools: ['bold', 'small-caps'], own: [...formats, ...bad] }),
    scene({ label: 'Bare', tools: ['bold'], own: [] }),
  );
  await page.evaluate(() => (window.ran = 0));
  const box = (label) => [
    page.getByRole('textbox', { name: label }),
    page.locator(`[name="${label}"]`),
  ];
  const slice = (context) =>
    `<p data-pm-slice='1 1 ${context}' class="evil" onclick="ran++">x</p><p>y</p>`;
  for (const [html, named, bare = named] of [
    [
      '<p class="lead evil" id="a" onclick="ran++" data-fui="dialog">a <span class="small-caps evil" style="color:red" onmouseover="ran++">b</span></p>',
      '<p class="lead">a <span class="small-caps">b</span></p>',
      '<p>a b</p>',
    ],
    ['<p class="intro">a <span class="tiny">b</span></p>', '<p>a b</p>'],
    ['<p class="note note-info">a</p>', '<p class="note note-info">a</p>', '<p>a</p>'],
    // One class of two is another one, and so is another value.
    ['<p class="note">a <span data-term="other">b</span></p>', '<p>a b</p>'],
    [
      '<p><span onclick="ran++" data-press="press">a</span><span data-fui="dialog">b</span></p>',
      '<p>ab</p>',
    ],
    [
      '<p>a<script>ran++</script><img src="x:" onerror="ran++"><a href="javascript:ran++">b</a></p><svg onload="ran++"></svg><iframe srcdoc="<script>top.ran++</script>"></iframe>',
      '<p>ab</p>',
    ],
    // What an editor writes for itself can be written by any page.
    [
      slice('["paragraph",{"look":"evil","align":"center;background:url(x:)"}]'),
      '<p>x</p><p>y</p>',
    ],
    [slice('["paragraph",{"look":"small-caps"}]'), '<p>x</p><p>y</p>'],
    [slice('["heading",{"level":"1 onclick=ran++"}]'), /^<(p|h1)>x<\/\1><p>y<\/p>$/],
  ]) {
    await expect(async () => {
      expect(await pasted(tools, ...box('Named'), html)).toEqual(
        expect.stringMatching(exact(named)),
      );
    }).toPass({ timeout: patience });
    expect(await pasted(tools, ...box('Bare'), html)).toMatch(exact(bare));
  }
  const [text, value] = box('Named');
  await text.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await page
    .locator('[data-fui="editor"]')
    .first()
    .evaluate((root) =>
      root.dispatchEvent(
        new CustomEvent('fui:editor-insert', {
          detail: {
            html: '<span class="small-caps evil" onclick="ran++">In</span><i class="x">!</i>',
          },
        }),
      ),
    );
  await expect(value).toHaveValue('<p><span class="small-caps">In</span><em>!</em></p>');
  expect(await page.evaluate(() => window.ran)).toBe(0);
}
const exact = (wanted) =>
  wanted instanceof RegExp
    ? wanted
    : new RegExp('^' + wanted.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');

/** Where a text stands: from old markup, by its keys in both directions, and in two spellings. */
async function alignment(tools) {
  const { page, expect } = tools;
  const old =
    '<p align="right">a</p><p align="CENTER">b</p><center>c</center><div align="justify">d</div>' +
    '<div style="text-align: center"><h2>e</h2><p style="text-align: right">f</p></div><p data-align="end">g</p>' +
    '<p style="text-align: center; position: fixed">h</p><p data-align="fixed">i</p>';
  await open(
    tools,
    scene({ label: 'Style', tools: sides, saved: old }),
    scene({
      label: 'Attribute',
      tools: [...sides, 'style'],
      saved: old,
      root: 'data-align-as="attribute" dir="rtl"',
      props: 'alignAs="attribute" dir="rtl"',
    }),
  );
  const value = (label) => page.locator(`[name="${label}"]`);
  const kept = ['right', 'center', 'center', 'justify', 'center', 'right', 'end', 'center', null];
  const tags = ['p', 'p', 'p', 'p', 'h2', 'p', 'p', 'p', 'p'];
  const spell = (write) =>
    kept
      .map((side, at) => {
        const tag = tags[at];
        return `<${tag}${side ? ' ' + write(side) : ''}>${'abcdefghi'[at]}</${tag}>`;
      })
      .join('');
  const styled = spell((side) => `style="text-align: ${side};"`);
  const attributes = spell((side) => `data-align="${side}"`);
  await expect(value('Style')).toHaveValue(styled);
  await expect(value('Attribute')).toHaveValue(attributes);

  // On the page both stand where they stand in the editor.
  const drawn = await page.evaluate(
    (both) =>
      both.map((html) => {
        const box = document.createElement('div');
        box.dataset.fui = 'text';
        box.innerHTML = html;
        document.body.append(box);
        const found = Array.from(box.children, (node) => getComputedStyle(node).textAlign);
        box.remove();
        return found;
      }),
    [styled, attributes],
  );
  expect(drawn[0]).toEqual(kept.map((side) => side ?? 'start'));
  expect(drawn[1]).toEqual(drawn[0]);

  const last = '<p>i</p>';
  for (const [label, left, right] of [
    ['Style', 'start', 'end'],
    ['Attribute', 'end', 'start'],
  ]) {
    const text = page.getByRole('textbox', { name: label });
    const bar = page.getByRole('toolbar', { name: label === 'Style' ? /^Style|^Text/ : /./ });
    const tool = (side) => text.locator('..').locator(`[data-format="align-${side}"]`);
    const saved = (side) =>
      side === 'start'
        ? last
        : last.replace(
            '<p',
            label === 'Style' ? `<p style="text-align: ${side};"` : `<p data-align="${side}"`,
          );
    await expect(bar.first()).toBeVisible();
    await text.locator('p').last().click();
    for (const [key, side] of [
      ['e', 'center'],
      ['j', 'justify'],
      ['r', right],
      ['l', left],
    ]) {
      await page.keyboard.press('ControlOrMeta+Shift+' + key);
      await expect(tool(side)).toHaveAttribute('aria-pressed', 'true');
      await expect(value(label)).toHaveValue(new RegExp(exact(saved(side)).source.slice(1)));
    }
  }
  // The other spelling can be chosen later, too.
  if (tools.mode === 'HTML') {
    await page.locator('[data-align-as]').evaluate((root) => root.removeAttribute('data-align-as'));
    await expect(value('Attribute')).toHaveValue(/^<p style="text-align: right;">a/);
  }
}

/** A page can name another format while someone writes. */
async function formatsLater(tools) {
  const { page, expect } = tools;
  const first = formats.filter(({ name }) => name === 'small-caps');
  const { html } = scene({ label: 'Later', tools: ['small-caps', 'lead'], own: first });
  await openForm(tools, {
    html: `<form>${html}</form>`,
    jsx: `const [own, setOwn] = useState(${JSON.stringify(first)});
      window.more = (format) => setOwn((all) => [...all, format]);
      return <form><Forma.Editor label="Later" name="Later" formats={own}
        tools={own.map(({ name }) => name)} /></form>;`,
  });
  const text = page.getByRole('textbox', { name: 'Later' });
  const value = page.locator('[name="Later"]');
  await expect(page.locator('[data-fui="editor"]')).toHaveAttribute('data-ready', '');
  await text.focus();
  await page.keyboard.type('Kept');
  await page.evaluate(
    ([format, markup]) => {
      if (window.more) window.more(format);
      else document.querySelector('datalist').insertAdjacentHTML('beforeend', markup);
    },
    [formats[0], option(formats[0])],
  );
  await expect(page.getByRole('button', { name: 'Lead' })).toBeEnabled();
  await text.locator('p').click();
  await page.getByRole('button', { name: 'Lead' }).click();
  await expect(value).toHaveValue('<p class="lead">Kept</p>');
  await expect(page.getByRole('button', { name: 'Lead' })).toHaveAttribute('aria-pressed', 'true');
}

/** One row at every width. What has no place in it is in a menu, by name. */
async function rowOfTools(tools) {
  const { page, expect } = tools;
  await open(
    tools,
    scene({
      label: 'Row',
      tools: ['style', 'bold', 'italic', 'small-caps', 'list', ...sides, 'undo', 'redo'],
      saved: '<p>word</p>',
    }),
  );
  const bar = page.getByRole('toolbar');
  const more = bar.getByRole('button', { name: 'More tools' });
  const rows = () =>
    bar.evaluate((element) => {
      const shown = Array.from(element.children).filter((tool) => tool.offsetParent);
      const middles = shown.map((tool) => Math.round(tool.offsetTop + tool.offsetHeight / 2));
      const last = shown.at(-1).getBoundingClientRect();
      return [new Set(middles).size, last.right <= element.getBoundingClientRect().right];
    });
  await expect(more).toBeHidden();
  expect(await rows()).toEqual([1, true]);
  // A column of a grid grows with the widest thing in it, and a row of tools must not be that.
  await page.evaluate(() => void (document.body.style.display = 'grid'));
  await page.setViewportSize({ width: 320, height: 700 });
  await expect(more).toBeVisible();
  await expect.poll(rows).toEqual([1, true]);
  await expect(bar.getByRole('button', { name: 'Undo' })).toBeVisible();
  await expect(
    bar.getByRole('button', { name: 'Align to the start' }),
    'four sides or none',
  ).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  const text = page.getByRole('textbox', { name: 'Row' });
  const value = page.locator('[name="Row"]');
  await text.locator('p').dblclick();
  await more.click();
  const center = page.getByRole('menuitemcheckbox', { name: 'Center' });
  await expect(center).toHaveAttribute('aria-checked', 'false');
  await center.click();
  await expect(value).toHaveValue('<p style="text-align: center;">word</p>');
  await expect(text).toBeFocused();
  expect(await page.evaluate(() => String(getSelection()).trim())).toBe('word');
  await more.press('Enter');
  await expect(center).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();
  await page.setViewportSize({ width: 1366, height: 900 });
  await expect(more).toBeHidden();
  await expect(bar.getByRole('button', { name: 'Center' })).toBeVisible();
}

const bubble = `<div data-fui="editor" data-toolbar="bubble" data-appearance="frameless">
  <div role="group" aria-label="Tools" data-part="toolbar"><div data-part="styles"></div>
  <button type="button" data-format="bold" aria-label="Bold"></button></div>
  <div data-part="document" aria-label="Story" role="textbox" contenteditable="true"><p>Words to choose</p></div>
  <textarea data-part="value" hidden readonly></textarea></div>`;
/** The tools beside a selection stay while one of their menus is open, also in Safari and by touch. */
async function menuInBubble({ page, expect }) {
  const { origin } = new URL(page.url());
  const run = async (other, press) => {
    await plain(other, bubble, { origin });
    const bar = other.getByRole('toolbar', { name: 'Tools' });
    await other.locator('[data-ready] p').dblclick({ position: { x: 14, y: 12 } });
    await expect(bar).toBeVisible();
    await press(bar.getByRole('button', { name: /^Text style/ }));
    await expect(bar).toBeVisible();
    await press(other.getByRole('menuitemradio', { name: 'Quote' }));
    await expect(other.locator('textarea')).toHaveValue(
      '<blockquote><p>Words to choose</p></blockquote>',
    );
    await expect(bar).toBeVisible();
    expect(await other.evaluate(() => String(getSelection()).trim())).toBe('Words');
  };
  await inWebKit(page, (other) => run(other, (target) => target.click()));
  const finger = await page
    .context()
    .browser()
    .newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  try {
    await run(finger, (target) => target.tap());
    const heights = await finger
      .locator(
        '[data-part="toolbar"] > :is(button, div), [data-part="toolbar"] [data-part="menu-button"]',
      )
      .evaluateAll((all) => all.filter((one) => one.offsetHeight).map((one) => one.offsetHeight));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  } finally {
    await finger.close();
  }
}

export const fixture = true;
export default {
  async editor(tools) {
    await menuOfStyles(tools);
    await onlyWhatIsNamed(tools);
    await alignment(tools);
    await formatsLater(tools);
    await rowOfTools(tools);
    if (tools.mode === 'HTML') await menuInBubble(tools);
  },
};
