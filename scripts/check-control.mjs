// Sets every documented style variable, and every size a component documents, on the live examples
// in HTML and in React. One that changes nothing on screen is a promise the stylesheet does not keep.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { expect } from './patience.mjs';
import {
  catalogEntries,
  previewRoot,
  selectLanguage,
  share,
  visitEntries,
  withCatalog,
} from './catalog-browser.mjs';

const bundle = await build({
  entryPoints: ['catalog/styling/index.ts'],
  bundle: true,
  write: false,
  format: 'esm',
});
const { styling } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
);

/**
 * What has to happen before a variable can show, for components that have such: how to get there, the
 * way back where it matters, what to photograph if the sample alone is not enough, and the element
 * that carries the variables if it is another one.
 */
const scenes = {
  // Only an open one has something behind it.
  dialog: {
    // Not by its button, which is in a closed menu in one of the examples.
    show: (root) =>
      root
        .locator('dialog')
        .first()
        .evaluate((dialog) => dialog.showModal()),
    hide: (root) => root.locator('dialog[open]').evaluate((dialog) => dialog.close()),
    // It covers the button that opened it. What is behind it shows around it, on the stage.
    area: (root) =>
      root.locator('xpath=ancestor::*[self::body or contains(@class, "detail-stage")][1]'),
  },
  // Only with a card in front is there a gap below it.
  'card-stack': {
    show: (root) =>
      root
        .locator("[data-fui='card-stack'] details")
        .evaluateAll(([card]) => card && (card.open = true)),
  },
  // Only an open picture has a ground behind it.
  gallery: {
    async show(root) {
      const viewer = root.locator('[data-fui="gallery"][data-viewer]').first();
      const picture = viewer.locator('a[data-part="picture"]').first();
      if (!(await picture.count())) return;
      await picture.click();
      await expect(viewer.locator('dialog')).toBeVisible();
    },
    hide: (root) =>
      root.locator('dialog[open]').evaluateAll((all) => all.forEach((dialog) => dialog.close())),
  },
  // The tiles show beside a row that is pulled. This hand pulls it all the way, and then stays.
  'swipe-list': {
    async show(root) {
      const row = root.locator('[data-fui="swipe-list"] > li').first();
      await row.scrollIntoViewIfNeeded();
      const { x, y, width, height } = await row.boundingBox();
      const { mouse } = row.page();
      await mouse.move(x + width - 8, y + height / 2);
      await mouse.down();
      await mouse.move(x + 8, y + height / 2, { steps: 4 });
      await expect(row.locator('[data-taken]')).toBeAttached();
    },
    async hide(root) {
      const row = root.locator('[data-fui="swipe-list"] > li').first();
      const { x, y, width, height } = await row.boundingBox();
      const { mouse } = row.page();
      await mouse.move(x + width - 8, y + height / 2, { steps: 4 });
      await mouse.up();
    },
  },
  // Only a typed name has a size.
  signature: {
    async show(root) {
      const draft = root.locator('[data-part="draft"]:read-write').first();
      if (await draft.isVisible()) await draft.fill('Ana Reis');
    },
  },
  table: {
    show: (root) =>
      root
        .locator('tbody tr')
        .first()
        .evaluate((row) => row.setAttribute('aria-selected', 'true')),
  },
  toast: {
    carrier: 'toast-region',
    async show(root) {
      const toasts = root.locator("[data-fui='toast']:not([data-state='closing'])");
      // Two where they stack, because the gap is between them.
      for (let clicks = 0; clicks < 2 && (await toasts.count()) < 2; clicks++)
        await root.getByRole('button').first().click();
      // The pointer on one of them stops their clocks.
      await toasts.first().hover();
      await root.evaluate((node) =>
        Promise.allSettled(node.getAnimations({ subtree: true }).map((move) => move.finished)),
      );
    },
  },
};
const carrierOf = (id) => scenes[id]?.carrier ?? id;

/** Sets variables on an example and tells which of them show. Runs in the page of the example. */
function workbench(container, [id, carrier]) {
  const root = container.ownerDocument.documentElement;
  const undo = [];
  // Reading a style takes long, so of the parts that only some elements have, only those are read.
  const parts = [
    [undefined, '*'],
    ['::before', '*'],
    ['::after', '*'],
    ['::backdrop', 'dialog, [popover]'],
    ['::placeholder', 'input, textarea'],
    ['::marker', 'li, summary'],
  ];
  // Variables are listed too. Setting one that nobody reads must not count as a change. The names
  // are the same for every element, and to ask for them each time takes most of a minute.
  const names = [...getComputedStyle(root)].filter((name) => !name.startsWith('--'));
  const read = (element, pseudo) => {
    const style = getComputedStyle(element, pseudo);
    if (pseudo && style.content === 'none') return '';
    let text = '';
    for (const name of names) text += style.getPropertyValue(name) + ';';
    return text;
  };
  /** All computed properties, including generated content, and the size on screen. */
  function inspect(element) {
    const own = parts.filter(([, those]) => element.matches(those));
    return () => {
      const { width, height } = element.getBoundingClientRect();
      return own.map(([part]) => read(element, part)).join('|') + width + 'x' + height;
    };
  }
  const all = (name) => container.querySelectorAll(`[data-fui='${name}']`);
  const frames = () =>
    new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  /** Gives the component the attributes that a variable needs. */
  async function dress({ when = {} }) {
    for (const element of all(id))
      for (const [name, value] of Object.entries(when)) {
        const old = element.getAttribute(name);
        undo.push(() =>
          old === null ? element.removeAttribute(name) : element.setAttribute(name, old),
        );
        element.setAttribute(name, value);
      }
    await frames();
    return undo.length;
  }
  function put({ name, sample, where }) {
    for (const { style } of where === 'on the page' ? [root] : all(carrier)) {
      const old = style.getPropertyValue(name);
      style.setProperty(name, sample);
      undo.push(() => (old ? style.setProperty(name, old) : style.removeProperty(name)));
    }
  }
  function clear(left = 0) {
    while (undo.length > left) undo.pop()();
  }
  /** The settings that change nothing here. */
  async function silent(settings) {
    const found = [];
    let previous, measures, before;
    for (const setting of settings) {
      const when = JSON.stringify(setting.when ?? {});
      if (previous !== when) {
        clear();
        await dress(setting);
        // No frames or DOM edits between settings in the same scene. Only their inline
        // variable changes, so each element starts with the same computed properties.
        measures = [...container.querySelectorAll('*')]
          .filter((element) => !element.closest('script, style, link'))
          .map(inspect);
        before = measures.map((measure) => measure());
        previous = when;
      }
      const dressed = undo.length;
      put(setting);
      // A single reversible difference proves the setting shows. Check the entire
      // element again after restoring it, and keep looking if it moved on its own.
      const shows = measures.some((measure, i) => {
        if (measure() === before[i]) return false;
        clear(dressed);
        const again = measure();
        if (again === before[i]) return true;
        before[i] = again;
        put(setting);
        return false;
      });
      clear(dressed);
      if (!shows) found.push(setting);
    }
    clear();
    return found;
  }
  // Change, settle and measure in one browser call. A badge on a corner
  // takes no room, and alone it leaves nothing to photograph.
  let dressed;
  async function prepare({ step, setting }) {
    if (step === 'before') {
      clear();
      dressed = await dress(setting);
    } else {
      if (step === 'after') put(setting);
      else clear(dressed);
      await frames();
    }
    if (!container.isConnected) throw new Error('Detached preview during style check');
    return Boolean(container.offsetWidth && container.offsetHeight);
  }
  return { clear, prepare, silent };
}

/**
 * Two pictures of the same thing differ at the edges now and then. Over all pixels that adds up to a
 * few thousand steps of color, and the smallest change that a variable makes to some 20,000.
 */
async function differ(page, a, b) {
  if (a === b || !a || !b) return a !== b;
  return page.evaluate(
    async (sources) => {
      const [one, other] = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = 'data:image/png;base64,' + source;
          await image.decode();
          const pen = new OffscreenCanvas(image.width, image.height).getContext('2d');
          pen.drawImage(image, 0, 0);
          return pen.getImageData(0, 0, image.width, image.height);
        }),
      );
      if (one.width !== other.width || one.height !== other.height) return true;
      // Differences only add up. The rest of the pixels cannot undo this decision.
      let difference = 0;
      for (let i = 0; i < one.data.length; i++) {
        difference += Math.abs(one.data[i] - other.data[i]);
        if (difference > 10_000) return true;
      }
      return false;
    },
    [a, b],
  );
}

/** Parts only the browser can reach, such as a slider's thumb, show up in the picture alone. */
async function silentPictures({ page, area, bench }, settings) {
  async function picture(step, setting) {
    if (!(await bench.evaluate((bench, action) => bench.prepare(action), { step, setting })))
      return '';
    return (await area.screenshot({ animations: 'disabled', caret: 'hide' })).toString('base64');
  }
  const found = [];
  let previous, before;
  for (const setting of settings) {
    const when = JSON.stringify(setting.when ?? {});
    if (previous !== when) {
      before = await picture('before', setting);
      previous = when;
    }
    const after = await picture('after', setting);
    const again = await picture('again');
    if (!(await differ(page, before, after)) || (await differ(page, before, again)))
      found.push(setting);
    // This restored image is also the starting image for the next variable in the same scene.
    before = again;
  }
  await bench.evaluate((bench) => bench.clear());
  return found;
}

/** Every example of a component, once it is on the page and has started. */
async function* examples(page, { id, variants }, language) {
  const sections = page.locator('[data-playground], [data-doc-example]');
  await expect(sections).toHaveCount(variants.length + 2);
  for (const section of await sections.all()) {
    await section.scrollIntoViewIfNeeded();
    if (language === 'HTML') await expect(section.locator('[data-drawn]')).toBeAttached();
    const root = previewRoot(section, language);
    await expect(root.locator('> *').first()).toBeAttached();
    await scenes[id]?.show(root);
    if (!(await root.locator(`[data-fui='${id}']`).count())) continue;
    try {
      const bench = await root.evaluateHandle(workbench, [id, carrierOf(id)]);
      yield { page, root, area: scenes[id]?.area?.(root) ?? root, bench };
    } finally {
      await scenes[id]?.hide?.(root);
    }
  }
}

/** The settings that change nothing in any example of a component. */
async function silentIn(page, entry, language, settings) {
  for (const look of [
    ({ bench }, left) => bench.evaluate((bench, left) => bench.silent(left), left),
    silentPictures,
  ])
    for await (const example of examples(page, entry, language)) {
      settings = await look(example, settings);
      // The made-up ones always stay.
      if (settings.every(({ name }) => name === madeUp)) break;
    }
  return settings;
}

/** Nobody reads this one. A check that sees it change something would never find a silent one. */
const madeUp = '--fui-nobody-reads-this';
const places = ['on the component', 'on the page'];

const catalog = await catalogEntries();
const entries = share(catalog.filter(({ id }) => styling[id]?.length));
const known = new Set(catalog.map(({ id }) => id));
if (process.argv.length === 2)
  assert.deepEqual(
    Object.keys(styling).filter((id) => !known.has(id)),
    [],
    'Style variables for components that do not exist',
  );
let tried = 0;
await withCatalog((browser, origin) =>
  visitEntries(browser, origin, entries, async (page, entry) => {
    const { id } = entry;
    const [silent, seen] = [[], []];
    const knobs = [{ name: madeUp, sample: '3px' }, ...styling[id]];
    const settings = knobs.flatMap(({ name, sample, when }) =>
      places.map((where) => ({ name, sample, when, where })),
    );
    for (const language of ['HTML', 'React']) {
      await selectLanguage(page, language);
      const left = await silentIn(page, entry, language, settings);
      const real = left.filter(({ name }) => name !== madeUp);
      if (left.length - real.length !== places.length) seen.push(language);
      tried += settings.length - places.length;
      silent.push(...real.map(({ name, where }) => `${name} ${where} in ${language}`));
    }
    assert.deepEqual(seen, [], 'A made-up variable shows, so the check proves nothing');
    assert.deepEqual(silent, [], 'Variables that change nothing: ' + silent.join(', '));
  }),
);
console.log(
  `${tried} settings of ${entries.reduce((sum, { id }) => sum + styling[id].length, 0)} style variables in ${entries.length} components all show.`,
);
