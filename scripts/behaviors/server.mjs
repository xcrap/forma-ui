import { readdir, readFile } from 'node:fs/promises';
import { only, showExample } from '../catalog-browser.mjs';

/**
 * What a server does to a page that is already running, tried with the markup of an example: the
 * page was saved and is shown again, its markup is morphed into the page, a part is replaced. Each
 * time the component has to end up as it is on a new page.
 */
async function change(_, [markup, part]) {
  // The markup can be in the frame before the preview module starts watching it.
  if (!window.drawn && document.readyState !== 'complete')
    await new Promise((resolve) => window.addEventListener('load', resolve, { once: true }));
  await window.drawn;
  const { whenReady } = await import('/forma/src/index.js');
  const box = document.createElement('div');
  document.body.append(box);
  const original = document.createElement('div');
  original.innerHTML = markup;
  for (const script of original.querySelectorAll('script')) script.remove();
  // Every element with the names of its attributes, because ids and measures differ. A field marks a
  // control that has come later with the first focus.
  const names = (element) => element.getAttributeNames().filter((name) => name !== 'aria-invalid');
  const settle = async () => {
    // Let the mutation observer mount the new markup, then give measurements and
    // ResizeObserver callbacks a paint and their follow-up frame before comparing.
    await whenReady();
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await whenReady();
    return Array.from(box.querySelectorAll('*'), (element) =>
      [element.localName, element.dataset.part, ...names(element).sort()].join(' '),
    );
  };
  function morph(from, to) {
    for (const name of from.getAttributeNames())
      if (!to.hasAttribute(name)) from.removeAttribute(name);
    for (const { name, value } of to.attributes)
      if (from.getAttribute(name) !== value) from.setAttribute(name, value);
    let next = from.firstChild;
    const drop = () => ([next] = [next.nextSibling, next.remove()]);
    for (const wanted of to.childNodes) {
      while (next && next.nodeName !== wanted.nodeName) drop();
      if (!next) from.append(wanted.cloneNode(true));
      else if (wanted.localName) morph(next, wanted);
      else if (next.data !== wanted.data) next.data = wanted.data;
      next = next?.nextSibling;
    }
    while (next) drop();
  }

  const copy = () => Array.from(original.cloneNode(true).childNodes);
  box.replaceChildren(...copy());
  const results = { fresh: await settle() };
  const saved = box.innerHTML;
  box.innerHTML = saved;
  results.restored = await settle();
  box.replaceChildren(...copy());
  await settle();
  morph(box, original);
  results.morphed = await settle();
  if (part) {
    box.querySelector(part).replaceWith(original.querySelector(part).cloneNode(true));
    results.replaced = await settle();
  }
  box.remove();
  return results;
}

/** The part that a component holds on to, and that a server can replace. */
const components = {
  'action-bar': undefined,
  autocomplete: 'datalist',
  calendar: 'input',
  'card-stack': 'details',
  carousel: '[data-part="track"]',
  chart: 'table',
  'color-picker': 'input[type="color"]',
  command: '[data-part="actions"]',
  'contents-rail': 'ol',
  'date-picker': 'input',
  'datetime-picker': 'input',
  dial: 'meter',
  'file-picker': 'input',
  'file-upload': 'input',
  gallery: '[data-part="items"]',
  heatmap: 'table',
  'hold-button': undefined,
  knob: 'input',
  'live-activity': '[data-part="activity"]',
  'otp-input': 'input',
  'password-input': 'input',
  pillbox: '[data-part="choices"]',
  popover: '[popover]',
  resizable: '[data-part="panel"]',
  ruler: 'input',
  select: undefined,
  signature: 'input',
  slider: 'input',
  'swipe-list': 'li',
  tabs: '[role="tabpanel"]',
  'tags-input': 'datalist',
  textarea: undefined,
  'time-picker': 'input',
  tree: 'li',
  'week-planner': 'section',
  wheel: 'select',
  'work-steps': 'details',
};

// All of them, because one that adds nothing today can do so tomorrow. Of the parts of an accordion
// only one is open, also when its copy stands on the same page.
const snippets = await readdir(new URL('../../catalog/snippets/', import.meta.url));
const all = snippets
  .filter((file) => file.endsWith('.html') && file !== 'accordion.html')
  .map((file) => file.slice(0, -5));

export default Object.fromEntries(
  all.map((id) => [
    id,
    only('HTML', async ({ page, example, assert }) => {
      await showExample(page, 'overview');
      const markup = await readFile(
        new URL(`../../catalog/snippets/${id}.html`, import.meta.url),
        'utf8',
      );
      const { fresh, ...later } = await example().evaluate(change, [markup, components[id]]);
      for (const [name, elements] of Object.entries(later))
        assert.deepEqual(elements, fresh, `${id} is not like new after it was ${name}`);
    }),
  ]),
);
