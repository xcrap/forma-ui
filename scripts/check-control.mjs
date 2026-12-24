// Sets every documented style variable, and every size a component documents, on the live examples
// in HTML and in React. One that changes nothing on screen is a promise the stylesheet does not keep.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { expect } from '@playwright/test';
import {
  catalogEntries,
  previewRoot,
  selectLanguage,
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
 * Components that are only there once something shows them: how to show them, and the element that
 * carries their variables.
 */
const scenes = {
  toast: {
    carrier: 'toast-region',
    async show(root) {
      const toasts = root.locator("[data-ui='toast']:not([data-state='closing'])");
      // Two where they stack, because the gap is between them.
      for (let clicks = 0; clicks < 2 && (await toasts.count()) < 2; clicks++)
        await root.getByRole('button').first().click({ timeout: 2500 });
      // The pointer on one of them stops their clocks.
      await toasts.first().hover();
      await root.evaluate((node) =>
        Promise.allSettled(node.getAnimations({ subtree: true }).map((move) => move.finished)),
      );
    },
  },
};
const carrierOf = (id) => scenes[id]?.carrier ?? id;

/** Everything the browser computed for the component, its parts and their generated content. */
function look(container) {
  const read = (element, pseudo) => {
    const style = getComputedStyle(element, pseudo);
    if (pseudo && style.content === 'none') return '';
    let text = '';
    for (const name of style) text += style.getPropertyValue(name) + ';';
    return text;
  };
  return [...container.querySelectorAll('*')]
    .filter((element) => !element.closest('script, style, link'))
    .map((element) => {
      const { width, height } = element.getBoundingClientRect();
      const parts = [undefined, '::before', '::after', '::backdrop', '::placeholder', '::marker'];
      return parts.map((part) => read(element, part)).join('|') + width + 'x' + height;
    });
}

function put(container, [id, knob, where, carrier]) {
  const doc = container.ownerDocument;
  const components = [...container.querySelectorAll(`[data-ui='${id}']`)];
  for (const element of components)
    for (const [name, value] of Object.entries(knob.when ?? {})) element.setAttribute(name, value);
  const carriers = container.querySelectorAll(`[data-ui='${carrier}']`);
  const targets = where === 'on the component' ? carriers : [doc.documentElement];
  for (const element of targets) element.style.setProperty(knob.name, knob.sample);
  return targets.length;
}

function clear(container, [carrier, knob]) {
  const doc = container.ownerDocument;
  for (const element of [
    doc.documentElement,
    ...container.querySelectorAll(`[data-ui='${carrier}']`),
  ])
    element.style.removeProperty(knob.name);
}

function setWhen(container, [id, when]) {
  for (const element of container.querySelectorAll(`[data-ui='${id}']`))
    for (const [name, value] of Object.entries(when)) element.setAttribute(name, value);
}

/** Parts only the browser can reach, such as a slider's thumb, show up in the picture alone. */
async function picture(root) {
  // A badge on a corner takes no room, and alone it leaves nothing to photograph.
  if (await root.evaluate((node) => !node.offsetWidth || !node.offsetHeight)) return '';
  return (await root.screenshot({ animations: 'disabled', caret: 'hide' })).toString('base64');
}

const still = (root) =>
  root.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );

async function roots(page, id, language) {
  const sections = [page.locator('[data-playground]')];
  for (const slug of await page
    .locator('[data-doc-example]')
    .evaluateAll((all) => all.map((node) => node.dataset.docExample)))
    sections.push(page.locator(`[data-doc-example="${slug}"]`));
  return sections.map((section) => ({ section, root: previewRoot(section, language), id }));
}

async function changes(page, places, id, knob, where) {
  for (const { section, root } of places) {
    if (!(await section.count())) continue;
    await section.scrollIntoViewIfNeeded();
    try {
      await scenes[id]?.show(root);
      await expect(root.locator(`[data-ui='${id}']`).first()).toBeAttached({ timeout: 2500 });
    } catch {
      continue;
    }
    if (knob.when) await root.evaluate(setWhen, [id, knob.when]);
    await still(root);
    const [before, drawn] = [await root.evaluate(look), await picture(root)];
    await root.evaluate(put, [id, knob, where, carrierOf(id)]);
    await still(root);
    const after = await root.evaluate(look);
    const changed = String(before) !== String(after) || drawn !== (await picture(root));
    await root.evaluate(clear, [carrierOf(id), knob]);
    if (changed) return true;
  }
  return false;
}

const entries = (await catalogEntries()).filter(({ id }) => styling[id]?.length);
const known = new Set((await catalogEntries()).map(({ id }) => id));
if (process.argv.length === 2)
  assert.deepEqual(
    Object.keys(styling).filter((id) => !known.has(id)),
    [],
    'Style variables for components that do not exist',
  );
let tried = 0;
await withCatalog((browser, origin) =>
  visitEntries(browser, origin, entries, async (page, { id }) => {
    const silent = [];
    for (const language of ['HTML', 'React']) {
      await selectLanguage(page, language);
      const places = await roots(page, id, language);
      for (const knob of styling[id])
        for (const where of ['on the component', 'on the page']) {
          tried++;
          if (!(await changes(page, places, id, knob, where)))
            silent.push(`${knob.name} ${where} in ${language}`);
        }
    }
    assert.deepEqual(silent, [], 'Variables that change nothing');
  }),
);
console.log(
  `${tried} settings of ${entries.reduce((sum, { id }) => sum + styling[id].length, 0)} style variables in ${entries.length} components all show.`,
);
