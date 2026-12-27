// How far every component can be made one's own: the class of an author wins, every element has a name
// to reach it by, props and refs arrive where they should, every built-in word can be replaced, and
// each component works with nothing but its own behavior loaded.
import { openDocument } from '../behavior-fixture.mjs';
import { engine } from '../engine.mjs';
import { readdir, readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { partProps } from '../../catalog/prop-types.ts';
import { parts, selectorOf } from '../../catalog/styling/parts.ts';

const snippets = new URL('../../catalog/snippets/', import.meta.url);
const ids = (await readdir(snippets))
  .filter((file) => file.endsWith('.html'))
  .map((file) => file.slice(0, -5));

/** Every way that the docs show a component in HTML, the first one before the variants. */
async function versionsOf(id) {
  const folder = new URL('../../catalog/variants/' + id + '/', import.meta.url);
  const files = (await readdir(folder).catch(() => [])).filter((file) => file.endsWith('.html'));
  const all = [new URL(id + '.html', snippets), ...files.map((file) => new URL(file, folder))];
  return Promise.all(
    all.map(async (file) => ({
      name: file.pathname.split('/').at(-1),
      markup: await readFile(file, 'utf8'),
    })),
  );
}

const core = new URL('../../packages/core/', import.meta.url);
const sources = (await readdir(core, { recursive: true })).filter(
  (file) => /^(src|styles|admin)\/.*\.(js|css)$/.test(file) && !/engine|polyfill/.test(file),
);
const code = (await Promise.all(sources.map((file) => readFile(new URL(file, core), 'utf8')))).join(
  '\n',
);

const entry = {
  HTML: `
    import { english, setWords } from 'formafui/words';
    import * as registry from 'formafui/behaviors';
    import { bracket } from './customize-scenes.jsx';
    const { enhanceWith, ...lists } = registry;
    window.start = ({ only, words }) => {
      if (words) setWords(bracket(english));
      for (const element of document.querySelectorAll('main *')) element.fromAuthor = true;
      const main = document.querySelector('main');
      window.authorText = (main.outerHTML + main.textContent).replace(/\\s+/g, ' ');
      const chosen = only ? lists[only] : Object.values(lists).flat();
      if (chosen) enhanceWith(chosen);
      return Boolean(chosen);
    };`,
  React: `
    import { StrictMode, createRef } from 'react';
    import { createRoot } from 'react-dom/client';
    import { flushSync } from 'react-dom';
    import { english, setWords } from 'formafui/words';
    import { bracket, scenes } from './customize-scenes.jsx';
    window.start = ({ id }) => {
      setWords(bracket(english));
      const asked = new Set();
      window.held = new Set();
      window.heard = new Set();
      const parts = new Proxy({}, {
        get(_, name) {
          if (typeof name !== 'string') return undefined;
          asked.add(name);
          // The outer element has the class of the component.
          return name === 'root'
            ? { 'data-mine-part': name }
            : {
                className: 'mine-part',
                'data-mine-part': name,
                style: { '--part': '1px' },
                ref: (element) => void (element && window.held.add(name)),
                onClick: () => window.heard.add(name + ' click'),
                onChange: () => window.heard.add(name + ' change'),
                onFocus: () => window.heard.add(name + ' focus'),
              };
        },
      });
      const ref = createRef();
      window.ref = ref;
      window.asked = asked;
      const own = { className: 'mine', style: { '--mine': '1px' }, 'data-mine': 'yes', ref, onFocus: () => window.heard.add('own focus') };
      const root = createRoot(document.querySelector('main'));
      flushSync(() => root.render(<StrictMode>{scenes[id](own, parts)}</StrictMode>));
    };`,
};
const bundles = {};
const bundle = (mode) =>
  (bundles[mode] ??= build({
    stdin: { contents: entry[mode], loader: 'jsx', resolveDir: import.meta.dirname },
    bundle: true,
    write: false,
    format: 'iife',
    minifyWhitespace: true,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    logLevel: 'silent',
  }).then(({ outputFiles }) => outputFiles[0].text));

// Serve the same bundle to every scene without sending megabytes through Playwright per example.
export const plugins = [
  {
    name: 'customize-scripts',
    configurePreviewServer(server) {
      for (const mode of Object.keys(entry))
        server.middlewares.use('/__customize-' + mode + '.js', (_request, response, next) => {
          response.setHeader('content-type', 'text/javascript; charset=utf-8');
          response.setHeader('cache-control', 'private, max-age=3600');
          bundle(mode).then((code) => response.end(code), next);
        });
    },
  },
];

/** A page with one component on it, before anything has run. The names of days are not in English. */
async function openScene(page, origin, mode, id, markup = '') {
  const html = markup.replace('data-locale="en"', 'data-locale="ja"');
  await openDocument(
    page,
    `<!doctype html><html lang="ja"><title>${id}</title><link rel="icon" href="data:," />
        <link rel="stylesheet" href="/forma/styles/index.css" />
        <style>
          *, ::before, ::after { transition: none !important; animation: none !important; }
          .author { color: rgb(1 2 3); background-color: rgb(4 5 6); border-radius: 7px;
            padding: 9px; font-size: 17px; }
        </style><main>${html}</main><script defer src="/__customize-${mode}.js"></script>`,
    { origin },
  );
}

/** Open what opens, so that the parts a script makes on demand are there too. */
async function openAll(page) {
  await page.evaluate(async () => {
    const openers =
      'summary, [aria-haspopup]:not([data-sidebar-toggle]), [popovertarget], [data-dialog-open]';
    for (const opener of document.querySelectorAll(openers))
      if (!opener.closest('[role="menu"], [popover]')) opener.click();
    for (const input of document.querySelectorAll('input[role="combobox"], [data-command-open]'))
      input.click?.();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

/** Words that neither the author nor the word list has written. */
const englishLeft = () => {
  const main = document.querySelector('main');
  const plain = (text) => text.replace(/\s+/g, ' ').trim();
  const known = window.authorText ?? '';
  // Names of keys and of formats, which stay as they are in other languages. A Mac has signs for the
  // keys that are held, and other systems say Ctrl+Alt+0.
  const same = /^(Esc|H2|B|I|K|((Ctrl|Alt|Shift)(\+(?=.)|$))+(Enter|Esc|.)?|PT|\d.*)$/;
  const left = new Set();
  const judge = (text, where) => {
    // The name of what a heatmap counts comes from the author, in an attribute.
    const measure = main.querySelector('[data-measure]')?.dataset.measure;
    const said = plain(text?.replace(measure, '') ?? '');
    if (!said || !/[A-Za-z]{2,}/.test(said) || /[~⟦⟧]/.test(said) || same.test(said)) return;
    if (!known.includes(said)) left.add(where + ': ' + said);
  };
  const names = ['aria-label', 'aria-valuetext', 'aria-description', 'placeholder', 'title', 'alt'];
  for (const element of [main, ...main.querySelectorAll('*')]) {
    // What stands in a text area is its value.
    if (element.matches('script, style, textarea')) continue;
    const name = element.dataset.part ?? element.dataset.fui ?? element.localName;
    for (const attribute of names) {
      const said = element.getAttribute(attribute);
      // A chart puts the words and the numbers of a row one after the other, and those of its total.
      const list = attribute === 'aria-valuetext' || element.matches('[data-part="legend"]');
      const words = list ? said?.split(', ') : [said];
      for (const word of words ?? []) judge(word, name + ' ' + attribute);
    }
    for (const node of element.childNodes) if (node.nodeType === 3) judge(node.data, name);
  }
  return [...left];
};

/** Use every button and field in a part, and see whether its style, ref and handlers are there. */
const lostOnParts = () => {
  const lost = new Set();
  const samples = {
    date: '2026-07-09',
    'datetime-local': '2026-07-09T08:30',
    time: '08:30',
    color: '#123456',
    number: '7',
    range: '40',
  };
  for (const element of document.querySelectorAll('main .mine-part')) {
    const name = element.dataset.minePart;
    if (!element.style.getPropertyValue('--part')) lost.add(name + ' style');
    if (!window.held.has(name)) lost.add(name + ' ref');
    // The component's own props can go to the same element. Neither side takes the place of the other.
    if (!element.dataset.mine) continue;
    window.heard.clear();
    element.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    for (const one of [name, 'own'])
      if (!window.heard.has(one + ' focus')) lost.add(one + ' focus');
  }
  for (const element of document.querySelectorAll('main .mine-part:is(button, input, select)')) {
    if (element.disabled || !element.isConnected || element.type === 'file') continue;
    const presses = element.matches('button, [type="checkbox"], [type="radio"]');
    const event = element.localName === 'button' ? ' click' : ' change';
    if (element.type === 'radio' && element.checked) continue;
    window.heard.clear();
    if (presses) element.click();
    else {
      // React listens for values that the property itself has not told it about.
      const { set } = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value');
      const other = [...(element.options ?? [])].find(({ selected }) => !selected)?.value;
      // A code of figures takes no letters.
      const text = element.inputMode === 'numeric' ? '7' : 'Pico';
      set.call(element, other ?? samples[element.type] ?? text);
      for (const type of ['input', 'change'])
        element.dispatchEvent(new Event(type, { bubbles: true }));
    }
    if (!window.heard.has(element.dataset.minePart + event))
      lost.add(element.dataset.minePart + event);
  }
  return [...lost];
};

const checks = {
  async HTML({ page, origin, assert }, id) {
    const versions = await versionsOf(id);
    const listed = (parts[id] ?? []).map((part) => ({
      name: part.name,
      script: part.script,
      bare: part.element || `[data-part='${part.name}']`,
      selector: selectorOf(id, part),
    }));
    const made = new Set();
    const seen = new Set();
    const reached = new Set();
    const homes = [id, ...(parts[id] ?? []).flatMap(({ inside }) => inside ?? [])];
    const known = (parts[id] ?? []).flatMap(({ element }) => element || []);
    for (const { name, markup } of versions) {
      await openScene(page, origin, 'HTML', id, markup);
      await page.evaluate(() => window.start({ words: true }));
      await openAll(page);
      assert.deepEqual(
        await page.evaluate(englishLeft),
        [],
        'Words that cannot be replaced, in ' + name,
      );

      // An element that a script makes has no markup to put a class in. It needs a name, or a selector
      // that the docs give for it.
      // Take one snapshot of the live parts before applying the author's styles.
      const { unnamed, there, own } = await page.evaluate(
        ({ known, listed, homes }) => {
          const main = document.querySelector('main');
          const named = [
            // The options of a hidden select only feed the list that people see.
            '[data-part], [data-fui], [role], [contenteditable] *, svg *, summary, option, optgroup',
            ...known,
          ].join();
          const nameless = [...main.querySelectorAll('*')].filter(
            (element) =>
              !element.fromAuthor &&
              !element.matches(named) &&
              // The color picker asks the browser about a color with it. Nobody sees it.
              !element.matches('i[hidden]:empty'),
          );
          const where = ({ localName, parentElement }) =>
            localName + ' in ' + (parentElement.dataset.part ?? parentElement.localName);
          const there = {
            // Another component in the example can have a part of the same name.
            seen: listed.filter(({ bare, script }) =>
              [...document.querySelectorAll('main ' + bare)].some(
                (element) => !script || !element.fromAuthor,
              ),
            ),
            reached: listed.filter(({ selector }) => document.querySelector(selector)),
          };
          const own = [...document.querySelectorAll('main [data-part]')]
            .filter(
              (element) =>
                !element.fromAuthor &&
                homes.includes(element.parentElement.closest('[data-fui]')?.dataset.fui),
            )
            .map((element) => element.dataset.part);
          return { unnamed: [...new Set(nameless.map(where))], there, own };
        },
        { known, listed, homes },
      );
      assert.deepEqual(unnamed, [], 'Elements of a script without a name, in ' + name);
      for (const part of own) made.add(part);
      for (const { name } of there.seen) seen.add(name);
      for (const { name } of there.reached) reached.add(name);

      const stubborn = await page.evaluate((inSafari) => {
        const wanted = {
          color: 'rgb(1, 2, 3)',
          backgroundColor: 'rgb(4, 5, 6)',
          borderTopLeftRadius: '7px',
          paddingTop: '9px',
          fontSize: '17px',
        };
        // An inline shorthand with a variable in it has no longhands to read.
        const short = { borderTopLeftRadius: 'borderRadius', paddingTop: 'padding' };
        const all = [...document.querySelectorAll('main *')].filter(
          (element) =>
            !element.closest('svg') &&
            !element.matches('option, optgroup, script, style') &&
            // Safari tells the old styles of what is in a closed menu.
            !(inSafari && !element.checkVisibility()),
        );
        for (const element of all) element.classList.add('author');
        const lost = new Set();
        for (const element of all) {
          const style = getComputedStyle(element);
          for (const [property, value] of Object.entries(wanted))
            if (
              style[property] !== value &&
              !element.style[property] &&
              !element.style[short[property]]
            )
              lost.add(
                (element.dataset.part ?? element.dataset.fui ?? element.localName) +
                  ' ' +
                  property +
                  ' ' +
                  style[property],
              );
        }
        return [...lost];
      }, engine === 'webkit');
      assert.deepEqual(stubborn, [], 'Styles of the author that lose, in ' + name);
    }

    assert.deepEqual(
      [...seen].filter((name) => !reached.has(name)),
      [],
      'Parts that are not where their printed selector looks',
    );
    const names = listed.map(({ name }) => name);
    assert.deepEqual(
      // Some are only for screen readers, or hold a value for a form.
      [...made].filter(
        (name) =>
          !names.includes(name) &&
          !/^(announcement|sr-label|speaker|count-words|value)$/.test(name),
      ),
      [],
      'Parts of a script that catalog/styling/parts.ts leaves out',
    );

    // On its own: the same parts appear when only this component's behavior is on the page.
    const list = id.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()) + 'Behaviors';
    const madeBy = async (options) => {
      await openScene(page, origin, 'HTML', id, versions[0].markup);
      const found = await page.evaluate((given) => window.start(given), options);
      await openAll(page);
      const parts = await page.evaluate(
        (id) =>
          [...document.querySelectorAll('[data-fui="' + id + '"] [data-part]')]
            // The parts of a select menu that the example holds come from the behavior of that one.
            .filter((element) => {
              const menu = id !== 'select-menu' && element.closest('[data-fui="select-menu"]');
              return !element.fromAuthor && !menu?.fromAuthor;
            })
            .map((element) => element.dataset.part)
            .sort(),
        id,
      );
      return { found, parts: [...new Set(parts)] };
    };
    const alone = await madeBy({ only: list });
    if (alone.found)
      assert.deepEqual(alone.parts, (await madeBy({})).parts, 'Parts missing when loaded alone');
  },

  async React({ page, origin, assert }, id) {
    await openScene(page, origin, 'React', id);
    await page.evaluate((given) => window.start(given), { id });
    const reach = await page.evaluate(() => {
      const outer = document.querySelectorAll('main .mine');
      const [element] = outer;
      return {
        count: outer.length,
        named: element?.dataset.fui,
        above: element?.parentElement.closest('main [data-fui]')?.dataset.fui,
        style: element?.style.getPropertyValue('--mine'),
        attribute: document.querySelectorAll('main [data-mine="yes"]').length,
        ref: window.ref.current instanceof Element,
        asked: [...window.asked],
        missing: [...window.asked].filter(
          (name) =>
            !document.querySelector('main :is(.mine, .mine-part)[data-mine-part="' + name + '"]'),
        ),
      };
    });
    assert.equal(reach.count, 1, 'className belongs to one element');
    assert.ok(reach.named, 'className is on an element without data-fui');
    const wrappers = {
      dialog: 'dialog-group',
      'alert-dialog': 'alert-dialog',
      table: 'table-scroll',
    };
    assert.equal(reach.above, wrappers[id], 'className is not on the outer element');
    assert.equal(reach.style, '1px', 'style does not arrive');
    // A slider with two handles gives them to both.
    assert.ok(reach.attribute, 'Other attributes do not arrive');
    assert.ok(reach.ref, 'ref does not arrive');
    assert.deepEqual(reach.missing, [], 'Parts that never get their props');
    assert.deepEqual(
      (partProps[id] ?? []).filter((name) => !reach.asked.includes(name)),
      [],
      'Parts that the types promise and the component does not use',
    );

    // The docs list every part that takes props, and no part that is not there.
    const listed = parts[id] ?? [];
    const names = listed.map(({ name }) => name);
    assert.deepEqual(
      reach.asked.filter((name) => !names.includes(name)),
      [],
      'Parts that catalog/styling/parts.ts leaves out',
    );
    // The docs print a selector for each part. It finds the same element as the props do.
    const selectors = listed.map((part) => ({ ...part, selector: selectorOf(id, part) }));
    const { elsewhere, absent } = await page.evaluate(
      (wanted) => ({
        elsewhere: wanted.filter(({ name, selector }) =>
          [...document.querySelectorAll('main [data-mine-part="' + name + '"]')].some(
            (element) => !element.matches(selector),
          ),
        ),
        absent: wanted.filter(
          ({ script, selector }) => !script && !document.querySelector(selector),
        ),
      }),
      selectors,
    );
    const print = ({ name, selector }) => name + ' ' + selector;
    assert.deepEqual(elsewhere.map(print), [], 'Printed selectors that miss the part');
    assert.deepEqual(
      // One that this scene has no room for is still known to a style or a script.
      absent
        .filter(({ name, element }) => element || !new RegExp(`['"]${name}['"]`).test(code))
        .map(print),
      [],
      'Parts in catalog/styling/parts.ts that do not exist',
    );
    assert.deepEqual(
      listed.filter(
        ({ name, element, script }) =>
          script && !element && !new RegExp(`['"]${name}['"]`).test(code),
      ),
      [],
      'Parts that no script makes',
    );
    await openAll(page);
    assert.deepEqual(await page.evaluate(englishLeft), [], 'Words that cannot be replaced');
    assert.deepEqual(await page.evaluate(lostOnParts), [], 'What a part is given and loses');
  },
};

export const fixture = 'blank';
export default Object.fromEntries(ids.map((id) => [id, (scene) => checks[scene.mode](scene, id)]));
