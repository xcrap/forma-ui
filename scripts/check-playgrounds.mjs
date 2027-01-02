import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { compileFunction } from 'node:vm';
import { expect, patience } from './patience.mjs';
import { transform } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { addressOf } from '../catalog/addresses.ts';
import {
  catalogEntries,
  fitsViewport,
  languageOption,
  previewRoot,
  selectLanguage,
  share,
  site,
  visitEntries,
  withCatalog,
} from './catalog-browser.mjs';

const require = createRequire(import.meta.url);
const render = (element) => renderToStaticMarkup(element, { identifierPrefix: 'sample-' });
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

// The catalog repeats default options under several labels. Cache only pure work, scoped
// to one component. The live controls, clipboard, layouts and probes run on every visit.
function memoize(draw) {
  const values = new Map();
  return (input) => {
    const key = JSON.stringify(input);
    if (!values.has(key)) values.set(key, draw(input));
    return values.get(key);
  };
}

async function renderCopiedReact(source) {
  // Only the checked-in catalog generates this source. Exercise it as a consumer's entire JSX module.
  const { code } = await transform(source, { loader: 'tsx', jsx: 'automatic', format: 'cjs' });
  const module = { exports: {} };
  compileFunction(code, ['require', 'module', 'exports'])(require, module, module.exports);
  return render(createElement(module.exports.default));
}

async function compareMarkup(page, generated, expected, description) {
  const same = await page.evaluate(
    ([left, right]) => {
      function canonical(markup) {
        const template = document.createElement('template');
        template.innerHTML = markup;
        // The source leaves out what the script writes, as catalog/playground/source.ts does.
        for (const button of template.content.querySelectorAll('[data-fui="hold-button"]')) {
          const ready = button.querySelector('[data-when="ready"]');
          const icons = button.querySelectorAll('[data-part="plate"] > *');
          if (ready) button.replaceChildren(...icons, ...ready.childNodes);
        }
        // The HTML of a dial goes without what its script draws and React brings along.
        for (const dial of template.content.querySelectorAll('[data-fui="dial"]')) {
          dial.querySelector('[data-part="face"]')?.remove();
          for (const name of ['data-level', 'style']) dial.removeAttribute(name);
        }
        for (const week of template.content.querySelectorAll('[data-fui="week-planner"]')) {
          for (const node of week.querySelectorAll('[data-part="hours"], li > * > [data-part]'))
            node.remove();
          const made = 'aria-labelledby id style data-first data-rest data-today'.split(' ');
          for (const node of week.querySelectorAll('li, section, ul, h3'))
            for (const name of made) node.removeAttribute(name);
          week.removeAttribute('data-endless');
        }
        function visit(node) {
          if (node.nodeType === Node.TEXT_NODE) return node.textContent.trim() || null;
          if (node.nodeType !== Node.ELEMENT_NODE || node.localName === 'script') return null;
          // What the script of a timer and of work steps adds is not in the source to copy.
          const added = '[data-fui="timer"] > [data-part="ring"], li > [data-part="state"]';
          if (node.matches(added)) return null;
          const attrs = [...node.attributes]
            .map(({ name, value }) => [name, value])
            .filter(([name]) => name !== 'data-one')
            .sort(([a], [b]) => a.localeCompare(b));
          return [node.localName, attrs, [...node.childNodes].map(visit).filter(Boolean)];
        }
        return JSON.stringify([...template.content.childNodes].map(visit).filter(Boolean));
      }
      return canonical(left) === canonical(right);
    },
    [generated, expected],
  );
  assert.ok(same, description + ' copied source renders different markup');
}

// Data attributes and allocated IDs are intentionally absent: changing an unused hook must fail.
async function observableState(container, settle = false) {
  if (settle)
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (!container.isConnected) throw new Error('Detached preview while reading observable state');
  const origin = container.getBoundingClientRect();
  const properties = [
    'display',
    'flex-direction',
    'grid-template-columns',
    'align-items',
    'order',
    'gap',
    'color',
    'text-decoration-line',
    'text-decoration-color',
    'background-color',
    'background-image',
    'background-position',
    'accent-color',
    'mask-position',
    'object-fit',
    'font-size',
    'font-weight',
    'text-align',
    'resize',
    'animation-name',
    'border-color',
    'border-style',
    'border-radius',
    'border-width',
    'box-shadow',
    'opacity',
    'padding',
    'clip-path',
    'fill',
    'stroke',
    'transform',
  ];
  const semantic = [
    'role',
    'type',
    'value',
    'href',
    'src',
    'alt',
    'aria-label',
    'aria-checked',
    'aria-selected',
    'aria-pressed',
    'aria-current',
    'aria-invalid',
    'aria-orientation',
    'min',
    'max',
    'step',
    'accept',
    'pattern',
    'maxlength',
    'inputmode',
    'placeholder',
    'd',
    'points',
    'viewBox',
  ];
  const flags = ['checked', 'disabled', 'readOnly', 'required', 'multiple', 'selected', 'open'];
  // Keep the full set of observations in this frame. Only its digest crosses Playwright.
  const snapshot = JSON.stringify(
    [...container.querySelectorAll('*')]
      .filter((el) => !['script', 'style', 'link'].includes(el.localName))
      .map((el) => {
        const box = el.getBoundingClientRect();
        const visible = Boolean(box.width && box.height);
        const pieces = [];
        for (const node of el.childNodes) {
          if (node.nodeType !== Node.TEXT_NODE) continue;
          const part = node.textContent.trim();
          if (part) pieces.push(part);
        }
        const text = pieces.join(' ');
        const attributes = [];
        for (const name of semantic) {
          const value = el.getAttribute(name);
          if (value !== null) attributes.push([name, value]);
        }
        const controls = [];
        for (const name of flags) {
          if (name in el && typeof el[name] === 'boolean') controls.push([name, el[name]]);
        }
        if ('value' in el && typeof el.value !== 'object')
          controls.push(['value', String(el.value)]);
        const visual = [];
        if (visible) {
          const style = getComputedStyle(el);
          for (const name of properties) visual.push(style.getPropertyValue(name));
        }
        const geometry = visible
          ? [box.x - origin.x, box.y - origin.y, box.width, box.height].map(Math.round)
          : [];
        const decoration = visible
          ? ['::before', '::after'].map((part) => {
              const css = getComputedStyle(el, part);
              return css.content === 'none'
                ? null
                : [
                    css.content,
                    css.color,
                    css.backgroundColor,
                    css.animationName,
                    css.display,
                    css.borderColor,
                    css.transform,
                    css.clipPath,
                    css.order,
                  ];
            })
          : [];
        return [el.localName, text, attributes, controls, geometry, visual, decoration];
      }),
  );
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(snapshot));
  return Array.from(new Uint8Array(digest)).join(',');
}

function publicControls(root) {
  if (!root.isConnected) throw new Error('Detached preview while reading public controls');
  // Pretty-printed HTML inserts whitespace between elements that JSX leaves adjacent.
  function words(element) {
    const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const pieces = [];
    while (walker.nextNode()) {
      const value = walker.currentNode.textContent.trim().replace(/\s+/g, ' ');
      if (value) pieces.push(value);
    }
    return pieces.join(' ');
  }
  return [...root.querySelectorAll('input,select,textarea,button,progress,summary,a[href]')].map(
    (el) => ({
      tag: el.localName,
      label: el.getAttribute('aria-label'),
      text: words(el),
      type: el.getAttribute('type'),
      checked: el.checked,
      disabled: el.disabled,
      required: el.required,
      value: el.value,
      min: el.min,
      max: el.max,
      step: el.step,
      multiple: el.multiple,
      readOnly: el.readOnly,
    }),
  );
}

// Hover opens a native popover after its real delay. Wait for the browser to
// report that change instead of sleeping through it between visibility retries.
async function hoverPreview(trigger, surface) {
  await trigger.hover();
  await surface.evaluate((element, timeout) => {
    if (element.matches(':popover-open')) return;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Hover did not open the preview')), timeout);
      element.addEventListener(
        'toggle',
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
    });
  }, patience);
}

const triggers = {
  'alert-dialog': '[data-dialog-open]',
  dialog: '[data-dialog-open]',
  dropdown: '[popovertarget]',
  command: '[data-command-open]',
  context: '[data-context-trigger]',
  'date-picker': '[data-part="calendar-trigger"]',
  popover: '[popovertarget]',
  tooltip: '[interestfor],[popovertarget]',
};
// These samples must be measured at every width before interacting with them.
const interactive = new Set([
  ...Object.keys(triggers),
  'accordion',
  'progress',
  'meter',
  'autocomplete',
  'rolling-number',
  'swipe-list',
  'timer',
  'tags-input',
  'otp-input',
  'pillbox',
  'file-upload',
  'composer',
  'editor',
  'toast',
  'hover-card',
  'hold-button',
]);

async function probe(root, live, family, group, value) {
  if (family === 'accordion' && group === 'Opening') {
    for (const summary of await root.locator('summary').all()) await summary.click();
    return await root.locator('details[open]').count();
  }
  if (family === 'progress' || family === 'meter') {
    // The bar is a part of the browser's own, and the browser does not tell how that looks.
    const bar = root.locator('progress, [data-fui="meter"]').first();
    return hash((await bar.screenshot({ animations: 'disabled' })).toString('base64'));
  }
  if (family === 'rolling-number') {
    const number = root.locator('[data-fui="rolling-number"]');
    // The currency is only painted lighter, and the rest shows when the value changes.
    if (group === 'Emphasis')
      return hash((await number.screenshot({ animations: 'disabled' })).toString('base64'));
    if (group !== 'Direction' && group !== 'Motion') return null;
    const page = number.page();
    await expect(number).toHaveAttribute('data-mounted', '');
    await number.scrollIntoViewIfNeeded();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const ways = await number.evaluate(async (node) => {
      const { value } = node;
      const seen = [];
      for (const next of [value * 2, value / 2, value]) {
        node.value = next;
        await new Promise((done) => setTimeout(done));
        const moves = node.getAnimations({ subtree: true });
        const turns = moves.flatMap(({ effect }) => {
          const ends = effect
            .getKeyframes()
            .map(({ transform }) => transform?.match(/Y\((.*)px/)?.[1]);
          return ends[0] && effect.getTiming().duration ? Math.sign(ends[1] - ends[0]) : [];
        });
        seen.push([...new Set(turns)]);
        for (const move of moves) move.finish();
      }
      return seen;
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    return ways;
  }
  if (family === 'swipe-list' && group === 'Shape') {
    // At rest both look the same. Two fingers open a row, and Escape closes it.
    const row = root.locator('[data-fui="swipe-list"] > li').first();
    await row.hover();
    await row.page().mouse.wheel(200, 0);
    const label = row.locator('[data-part="tile"] [data-part="label"]').first();
    await expect(label).toBeAttached();
    const shown = await label.isVisible();
    await row.press('Escape');
    return shown;
  }
  if (family === 'timer') {
    if (group !== 'State') return null;
    const timer = root.locator('[data-fui="timer"]');
    await expect(timer).toHaveAttribute('data-state', /./);
    return timer.getAttribute('data-state');
  }
  if (family === 'autocomplete') {
    const input = root.getByRole('combobox');
    await input.focus();
    const onFocus = await root.getByRole('option').count();
    await input.fill('Po');
    return [onFocus, await root.getByRole('option').allTextContents()];
  }
  if (family === 'tags-input' && group === 'Values') {
    const input = root.locator('[data-part="draft"]');
    await input.fill('low tide');
    await input.press('Enter');
    return await root.locator('[data-part="pill"]').allInnerTexts();
  }
  if (family === 'hold-button' && ['Time', 'At the end'].includes(group)) {
    // Held to the end, without waiting for it.
    return await root.locator('button').evaluate(async (button) => {
      button.dispatchEvent(new PointerEvent('pointerdown', { isPrimary: true, bubbles: true }));
      const [move] = button.getAnimations();
      const over = new Promise((resolve) => move.addEventListener('finish', resolve));
      move.finish();
      await over;
      await new Promise((resolve) => setTimeout(resolve));
      return [move.effect.getTiming().duration, button.dataset.state];
    });
  }
  if (family === 'otp-input' && group === 'Display') {
    await root.locator('input').fill('1234');
    return await root.locator('[data-part="slots"]').innerText();
  }
  if (family === 'pillbox' && group === 'Selection limit') {
    await root.locator('summary').click();
    const boxes = root.getByRole('checkbox');
    for (const box of await boxes.all()) if (await box.isEnabled()) await box.check();
    const count = await root.locator('input:checked').count();
    await root.locator('summary').click();
    return count;
  }
  if (family === 'file-upload' && group === 'Image previews') {
    const content = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    await root
      .locator('input[type=file]')
      .setInputFiles({ name: 'proof.png', mimeType: 'image/png', buffer: content });
    // The row appears first. Its icon becomes a thumbnail only after the file decodes.
    const row = root.locator('[data-part="files"] > li');
    await expect(row).toContainText('proof.png');
    const thumbnail = row.locator('img');
    if (value === 'Visible') await expect(thumbnail).toBeVisible();
    else await expect(thumbnail).toHaveCount(0);
    return await thumbnail.count();
  }
  if (family === 'file-upload' && group === 'Sending') {
    const file = { name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(9) };
    await root.locator('input[type=file]').evaluate((input) => input.removeAttribute('accept'));
    await root.locator('input[type=file]').setInputFiles(file);
    return await root.locator('li[data-state]').count();
  }
  if (family === 'composer' && group === 'Send key') {
    const input = root.locator('textarea');
    await input.fill('Local proof');
    await input.press('Enter');
    return [await input.inputValue(), await root.locator('output').innerText()];
  }
  if (family === 'editor' && group === 'Typing') {
    const editor = root.locator('.ProseMirror');
    await editor.press('ControlOrMeta+a');
    await editor.press('Backspace');
    await editor.pressSequentially('# ');
    return await editor.evaluate((el) => el.firstElementChild?.outerHTML);
  }
  if (family === 'toast') {
    await root.getByRole('button', { name: 'Show notification' }).click();
    const notice = root.locator('[data-fui="toast"]');
    await expect(notice).toBeVisible();
    return await live.evaluate(observableState);
  }
  if (family === 'hover-card') {
    const trigger = root.locator('[data-fui="hover-card"] a').first();
    const card = root.locator('[data-fui="hover-card"] [popover]').first();
    await hoverPreview(trigger, card);
    await expect(card).toBeVisible();
    await card.evaluate((el) =>
      Promise.allSettled(el.getAnimations({ subtree: true }).map((move) => move.finished)),
    );
    const state = await live.evaluate(observableState);
    await trigger.press('Escape');
    await expect(card).toBeHidden();
    // The next sample has to see the pointer arrive again.
    await trigger.page().mouse.move(0, 0);
    return state;
  }
  const open = triggers[family];
  if (open) {
    const trigger = root.locator(open).first();
    const target = await trigger.evaluateAll(([element]) => element?.getAttribute('popovertarget'));
    if (target !== undefined) {
      let openedOnFocus = null;
      if (family === 'tooltip') {
        if (target) await trigger.press('Enter');
        else await hoverPreview(trigger, root.locator('[role="tooltip"]'));
        await expect(root.getByRole('tooltip')).toBeVisible();
      } else if (family === 'popover') {
        await trigger.focus();
        const panel = root.locator('[data-part="surface"]');
        openedOnFocus = await panel.isVisible();
        if (!openedOnFocus) await trigger.press('Enter');
        await expect(panel).toBeVisible();
      } else await trigger.press('Enter');
      const state = await live.evaluate(observableState, true);
      await trigger.press('Escape');
      return [openedOnFocus, state];
    }
  }
  return null;
}

async function readSample(page, lab, mode, renders, values, { family, group, label, value }) {
  const disclosure = lab.locator('.lab-code details').first();
  // Read the displayed source while clearing the previous click. Keep the strict
  // locator for a closed fold, an unfinished render or an ambiguous source.
  const [open, displayed] = await disclosure.evaluate((element) => {
    window.copiedExample = null;
    const blocks = element.querySelectorAll('pre code');
    return [element.open, element.open && blocks.length === 1 ? blocks[0].textContent : null];
  });
  if (!open) await disclosure.locator('summary').click();
  const source = displayed ?? (await disclosure.locator('pre code').textContent());
  const root = previewRoot(lab, mode);
  // Source rendering in Node and preview startup can proceed during the real clipboard click.
  async function checkCopy() {
    await disclosure.locator('.code-header button').click();
    // The HTML brings its layout styles along, as they are shown under the code.
    const [copied, rules] = await lab.evaluate(
      (element, html) => [
        window.copiedExample,
        html && element.querySelector('.lab-room ~ .lab-code pre code')?.textContent,
      ],
      mode === 'HTML',
    );
    assert.equal(
      copied,
      rules ? '<style>\n' + rules.replace(/^(?=.)/gm, '  ') + '\n</style>\n\n' + source : source,
      label + ' clipboard text',
    );
  }
  async function checkSource() {
    const expected = renders.expected(values);
    await compareMarkup(
      page,
      mode === 'HTML' ? source : await renders.copied(source),
      expected,
      label,
    );
  }
  const [live] = await Promise.all([
    waitForPreview(root, lab, mode, source, family, label),
    checkCopy(),
    checkSource(),
  ]);
  try {
    // Alternate direction to reuse the last viewport between samples. Still measure
    // both the page and the example at all three widths, with the snapshot at 1366.
    const fit = async (width) => {
      if (page.viewportSize().width !== width) await page.setViewportSize({ width, height: 900 });
      await fitsViewport(page, live);
    };
    const descending = page.viewportSize().width === 1366 && !interactive.has(family);
    if (!descending) {
      await fit(320);
      await fit(741);
    }
    await fit(1366);
    const [controls, state] = await Promise.all([
      live.evaluate(publicControls),
      live.evaluate(observableState),
    ]);
    const behavior = await probe(root, live, family, group, value);
    if (descending) {
      assert.equal(behavior, null, family + ' needs to be listed as interactive');
      await fit(741);
      await fit(320);
    }
    return { source, controls, output: hash([state, behavior]) };
  } finally {
    await live.dispose();
  }
}

async function waitForPreview(root, lab, mode, source, family, label) {
  if (mode === 'HTML') {
    // Check the source against the very same frame that reported a fresh document.
    await expect
      .poll(
        () =>
          lab.locator('iframe').evaluate((frame, code) => {
            const doc = frame.contentDocument;
            if (
              !frame.closest('[data-drawn]') ||
              !doc?.[Symbol.for('forma-ui.theme')] ||
              doc.documentElement.hasAttribute('data-qa-stale')
            )
              return false;
            if (!frame.getAttribute('srcdoc')?.includes(code))
              throw new Error('HTML iframe does not use displayed source');
            return true;
          }, source),
        { message: 'Fresh native preview for ' + label, intervals: [16, 32, 64, 100] },
      )
      .toBe(true);
  }
  // A new option replaces the React root or navigates the HTML frame. Reuse
  // the exact node that settled, with no second selector lookup before resizing.
  let live;
  await expect
    .poll(
      async () => {
        const handle = await root.evaluateHandle(async (element, editor) => {
          if (!element.isConnected || !element.querySelector('[data-fui]')) return null;
          if (editor && element.querySelectorAll('.ProseMirror').length !== 1) return null;
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
          return element.isConnected ? element : null;
        }, family === 'editor');
        live = handle.asElement();
        if (!live) await handle.dispose();
        return Boolean(live);
      },
      { message: 'Ready preview for ' + label, intervals: [16, 32, 64, 100] },
    )
    .toBe(true);
  return live;
}

/**
 * What a row of the playground offers: the words in its menu, or a switch for something that is
 * there or not, whose two words are only in the documented choice.
 */
const offered = (rows) =>
  rows.map((row) => {
    const toggle = row.querySelector('[role="switch"]');
    if (toggle)
      return { label: toggle.labels[0].textContent, values: 'on or off', initial: toggle.checked };
    const items = [...row.querySelectorAll('[role="menuitemradio"]')];
    return {
      label: row.querySelector('[role="menu"]').getAttribute('aria-label'),
      values: items.map((item) => item.textContent.trim()),
      initial: items.find((item) => item.ariaChecked === 'true')?.textContent.trim(),
    };
  });
const isShown = (value) => value === 'Visible' || value === 'Shown';

/** The control of one option: whether it stands on a value, and how the keyboard gets it there. */
function optionControl(lab, { label, values }) {
  const toggle = lab.getByRole('switch', { name: label, exact: true });
  const menu = lab.locator('.lab-row[data-control=' + JSON.stringify(label) + ']');
  const trigger = (value) => menu.getByRole('button', { name: label + ': ' + value, exact: true });
  const switched = values.length === 2 && values.includes('Hidden') && values.some(isShown);
  const expectValue = (value) =>
    switched
      ? expect(toggle).toBeChecked({ checked: isShown(value) })
      : expect(trigger(value)).toBeVisible();
  return {
    expectValue,
    async choose(from, value) {
      if (from === value) return expectValue(value);
      // Locator.press focuses the target before sending the real key.
      if (switched) {
        await toggle.press('Space');
        return expectValue(value);
      }
      await trigger(from).press('Enter');
      const item = menu.getByRole('menuitemradio', { name: value, exact: true });
      await item.press('Enter');
      await Promise.all([expect(item).toBeHidden(), expectValue(value)]);
    },
  };
}

/** Behind the second tab is every style variable. One of them goes into the source and out again. */
async function checkStyle(page, lab, id, knobs) {
  const open = lab.getByRole('tab', { name: 'Style', exact: true });
  await open.click();
  const { names, expand } = await lab.evaluate((element) => {
    const rows = element.querySelectorAll('.lab-style .lab-row');
    const more = element.querySelectorAll('.lab-more > details');
    if (more.length > 1) throw new Error('Ambiguous style disclosure');
    return {
      names: Array.from(
        rows,
        (row) => row.querySelector('.knob-name > span, :scope > span').textContent,
      ),
      expand: more[0]?.open === false,
    };
  });
  assert.deepEqual(names.sort(), knobs.map(({ label }) => label).sort(), id + ' style variables');
  if (expand) await lab.locator('.lab-more > details > summary').click();
  const code = lab.locator('.lab-code pre code').first();
  const before = await code.textContent();
  const knob = knobs.find(({ kind }) => kind === 'length' || kind === 'number');
  const reset = lab.getByRole('button', { name: 'Reset', exact: true });
  if (knob) {
    const slider = lab.getByRole('slider', { name: knob.label, exact: true });
    await slider.focus();
    await slider.press((await slider.evaluate((el) => el.value === el.max)) ? 'Home' : 'End');
    await expect(code).toContainText(knob.name);
    await lab.getByRole('button', { name: 'Reset ' + knob.label, exact: true }).click();
    await Promise.all([
      expect(code).toHaveText(before, { useInnerText: false }),
      expect(slider, id + ' keeps the focus on what was reset').toBeFocused(),
    ]);
    await slider.press('End');
    await expect(reset).toBeEnabled();
    await reset.click();
    await expect(open, id + ' keeps the focus after a reset').toBeFocused();
  }
  await Promise.all([
    expect(code).toHaveText(before, { useInnerText: false }),
    expect(reset).toBeDisabled(),
  ]);
  await lab.getByRole('tab', { name: 'Options', exact: true }).click();
}

/** An option that changes nothing beside a certain other one says so, and only then. */
function checkIdle({ choices }, draw, id) {
  const defaults = choices.map(({ initial }) => initial);
  const faults = [];
  for (const [i, { label, values, idle: [besides, ...without] = [] }] of choices.entries())
    for (const [j, other] of choices.entries())
      for (const value of i === j ? [] : other.values) {
        const results = values.map((own) => draw(defaults.with(j, value).with(i, own)));
        const isIdle = new Set(results).size === 1;
        if (isIdle !== (other.label === besides && without.includes(value)))
          faults.push(`${id}: ${label} with ${other.label} ${value}`);
      }
  assert.deepEqual(faults, [], 'These options do nothing, or are off and would do something');
}

/** A hint is a tooltip of the library. The browser draws the one of a `title`. */
function checkHints({ choices }, draw, id) {
  const defaults = choices.map(({ initial }) => initial);
  for (const [i, { label, values }] of choices.entries())
    for (const value of values)
      assert.doesNotMatch(
        draw(defaults.with(i, value)),
        /<(?!iframe)\w[^>]* title=/,
        `${id}: ${label} ${value} has a title`,
      );
}

/** A link that only some options show leads somewhere too. */
function checkLinks({ choices }, draw, id) {
  const defaults = choices.map(({ initial }) => initial);
  for (const [i, { label, values }] of choices.entries())
    for (const value of values)
      for (const [, link] of draw(defaults.with(i, value)).matchAll(/<a\b[^>]* href="(\/[^"?#]*)/g))
        assert.ok(
          existsSync(join(site, link, link.endsWith('/') ? 'index.html' : '')),
          `${id}: ${label} ${value} leads to ${link}`,
        );
}

/** What the buttons of Work steps send is answered here, for there is no server. */
async function checkReply(browser, origin) {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  for (const language of ['HTML', 'React']) {
    await page.goto(origin + addressOf('work-steps'));
    await selectLanguage(page, language);
    const lab = page.locator('[data-playground="work-steps"]');
    const state = (value) => lab.getByRole('button', { name: 'State: ' + value, exact: true });
    const sample = previewRoot(lab, language);
    await sample.getByRole('button', { name: 'Not now', exact: true }).click();
    await expect(state('Stopped')).toBeVisible();
    await lab.getByRole('button', { name: 'Reset', exact: true }).click();
    await sample.getByRole('button', { name: 'Allow', exact: true }).click();
    await expect(state('Done')).toBeVisible();
    await expect(sample.getByText('The rent was paid twice in April')).toBeVisible();
  }
  await page.close();
}

/** Its control cannot be used then, keeps its value, and comes back with the other option. */
async function checkIdleControl(browser, origin) {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(origin + addressOf('checkbox?layout=pills'));
  const description = page.getByRole('switch', { name: 'Description', exact: true });
  await expect(description).toBeDisabled();
  await expect(description).toBeChecked();
  await page.getByRole('button', { name: 'Layout: Pills', exact: true }).click();
  await page.getByRole('menuitemradio', { name: 'Cards', exact: true }).click();
  await expect(description).toBeEnabled();
  await page.goto(origin + addressOf('separator?direction=vertical'));
  await expect(page.getByRole('button', { name: 'Words: None', exact: true })).toBeDisabled();
  await page.close();
}

const entries = share(await catalogEntries());
const models = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  logLevel: 'error',
});
let options = 0;
try {
  const { getLab } = await models.ssrLoadModule('/catalog/playground/index.ts');
  const { styling } = await models.ssrLoadModule('/catalog/styling/index.ts');
  // Schedule within this shard only. The last workers should finish with
  // short playgrounds, not an entire series of delayed hovers or screenshots.
  const costs = new Map();
  for (const { id } of entries) {
    const model = await getLab(id);
    const samples = model.choices.reduce((sum, choice) => sum + choice.values.length, 0);
    const delayed = id === 'hover-card' || id === 'tooltip';
    const screenshot = id === 'progress' || id === 'meter';
    costs.set(id, samples * (delayed ? 3 : screenshot ? 1.5 : 1));
    const sample = memoize((values) => render(model.render(values, 'sample')));
    checkIdle(model, sample, id);
    checkHints(model, sample, id);
    checkLinks(model, sample, id);
  }
  entries.sort((a, b) => costs.get(b.id) - costs.get(a.id));
  await withCatalog(async (browser, origin) => {
    if (entries.some(({ id }) => id === 'checkbox')) await checkIdleControl(browser, origin);
    if (entries.some(({ id }) => id === 'work-steps')) await checkReply(browser, origin);
    await visitEntries(browser, origin, entries, async (page, { id }) => {
      const model = await getLab(id);
      const renders = {
        expected: memoize((values) => render(model.render(values))),
        copied: memoize(renderCopiedReact),
      };
      // Switching button variants replaces the frame document. An observer left on the
      // previous one reports a resize loop on the parent page, outside pageerror.
      if (id === 'button') {
        await page.evaluate(() => {
          window.resizeErrors = [];
          window.addEventListener('error', ({ message }) => {
            if (message?.includes('ResizeObserver')) window.resizeErrors.push(message);
          });
        });
      }
      // Capture the API call from the real Copy button without using the system clipboard.
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (text) => {
              window.copiedExample = text;
            },
          },
        });
      });
      await page.emulateMedia({ reducedMotion: id === 'skeleton' ? 'no-preference' : 'reduce' });
      assert.ok(model?.choices.length, id + ' has no configured choices');
      const expectedFields = model.choices.map(({ label, values, initial }) => ({
        label,
        values: [...values],
        initial,
      }));
      const defaults = expectedFields.map((item) => item.initial);
      const lab = page.locator('[data-playground="' + id + '"]');
      const reset = lab.getByRole('button', { name: 'Reset', exact: true });
      await expect(reset).toBeDisabled();
      const fields = expectedFields;
      assert.deepEqual(
        await lab.locator('.lab-fields > .lab-row').evaluateAll(offered),
        fields.map((field) =>
          field.values.length === 2 && field.values.includes('Hidden') && field.values.some(isShown)
            ? { ...field, values: 'on or off', initial: isShown(field.initial) }
            : field,
        ),
        id + ' must expose every documented choice',
      );
      // Native radio navigation reverses in a right-to-left document.
      const languages = languageOption(page, 'HTML').locator('xpath=ancestor::fieldset[1]');
      const modes = languages.getByRole('radio');
      await page.locator('html').evaluate((el) => (el.dir = 'rtl'));
      await modes.first().click();
      await modes.first().press('ArrowLeft');
      await expect(modes.nth(1)).toBeChecked();
      await page.locator('html').evaluate((el) => el.removeAttribute('dir'));
      const nativeControls = new Map();
      for (const mode of ['HTML', 'React']) {
        if (page.viewportSize().width !== 1366)
          await page.setViewportSize({ width: 1366, height: 900 });
        await selectLanguage(page, mode);
        await page.setViewportSize({ width: 320, height: 840 });
        await fitsViewport(page, previewRoot(lab, mode));
        await page.setViewportSize({ width: 1366, height: 900 });
        await checkStyle(page, lab, id, styling[id]);
        for (const [i, field] of fields.entries()) {
          const control = optionControl(lab, field);
          let current = field.initial;
          const sources = new Set(),
            outputs = new Set();
          let baseline;
          const values = [
            field.initial,
            ...field.values.filter((value) => value !== field.initial),
          ];
          assert.ok(
            values.length > 1 && new Set(values).size === field.values.length,
            'Empty or duplicated options for ' + id + '/' + field.label,
          );
          for (const value of values) {
            const expected = [...defaults];
            expected[i] = value;
            const label = id + '/' + mode + '/' + field.label + '/' + value;
            if (value !== current && mode === 'HTML')
              await lab
                .locator('iframe')
                .evaluate((frame) =>
                  frame.contentDocument.documentElement.setAttribute('data-qa-stale', ''),
                );
            await control.choose(current, value);
            current = value;
            const sample = await readSample(page, lab, mode, renders, expected, {
              family: id,
              group: field.label,
              label,
              value,
            });
            if (value === field.initial) baseline = sample;
            const configuration = JSON.stringify([field.label, value]);
            if (mode === 'HTML') nativeControls.set(configuration, sample.controls);
            else
              assert.deepEqual(
                sample.controls,
                nativeControls.get(configuration),
                label + ' controls differ between HTML and React',
              );
            assert.ok(
              !sources.has(sample.source),
              label + ' produces the same copied source as another option',
            );
            assert.ok(
              !outputs.has(sample.output),
              label + ' produces the same observable output as another option',
            );
            sources.add(sample.source);
            outputs.add(sample.output);
            options++;
          }
          await reset.click();
          await Promise.all([
            expect(reset).toBeDisabled(),
            expect(lab.locator('pre code').first()).toHaveText(baseline.source, {
              useInnerText: false,
            }),
            control.expectValue(field.initial),
          ]);
          // A reset may navigate the native frame. Wait for the controls above
          // to reflect it before inspecting the new document.
          await expect
            .poll(() => previewRoot(lab, mode).evaluate(publicControls), {
              message: id + '/' + mode + '/' + field.label + ' reset must restore real controls',
              intervals: [16, 32, 64, 100],
            })
            .toEqual(baseline.controls);
        }
      }
      if (id === 'button') assert.deepEqual(await page.evaluate(() => window.resizeErrors), []);
    });
  });
} finally {
  await models.close();
}
console.log(
  'Verified ' +
    options +
    ' option states, copied source, native and React rendering, and reset across ' +
    entries.length +
    ' playgrounds.',
);
