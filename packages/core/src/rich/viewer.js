import { starting } from '../enhance.js';
import { isLate } from '../late.js';
import { retry } from '../retry.js';

const pictures = /\.(?:avif|bmp|gif|jpe?g|png|svg|webp)$/i;

/** The links of a group that lead to a picture. One with data-viewer="false" goes its own way. */
const linksOf = (root) =>
  Array.from(root.querySelectorAll('a[href]:not([data-viewer="false"], [data-part="viewer"] *)'))
    .filter((link) => link.closest('[data-viewer]') === root)
    .filter((link) => link.dataset.part === 'picture' || pictures.test(link.pathname));

/** The name of a picture for the page: that of its link or its item, or else its number. */
const valueOf = (link, index) =>
  link.dataset.value ??
  link.closest('[data-part="item"]')?.dataset.value ??
  (link.id || String(index + 1));

const load = /* @__PURE__ */ retry(() => import('./lightbox.js'));

/**
 * Opens the links to pictures in this group at full size. The viewer itself comes with the first
 * sign that somebody wants it. Until then, and without it, a link does what links do.
 */
export function enhanceViewer(root) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const life = new AbortController();
  const { signal } = life;
  let viewer;

  /*
    With `data-address` the address names the open picture, as in #photo=sunset. It can be sent to
    somebody, and the Back button closes the viewer. To step through the pictures adds nothing.
  */
  const hashOf = (link, index) =>
    '#' + (root.dataset.address || 'picture') + '=' + encodeURIComponent(valueOf(link, index));
  const named = 'address' in root.dataset;
  // The address before this one is the page without a picture.
  let pushed = false;
  let restoration;
  const indexNow = () =>
    linksOf(root).findIndex((link, index) => hashOf(link, index) === win.location.hash);
  function write(hash) {
    const { history, location } = win;
    if (!hash) {
      if (indexNow() < 0) return;
      if (pushed) return history.back();
      return history.replaceState(history.state, '', location.pathname + location.search);
    }
    if (location.hash === hash) return;
    if (indexNow() >= 0) return history.replaceState(history.state, '', hash);
    // Back leads to the picture that was seen last, and not to where the page stood before.
    restoration = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    history.pushState(history.state, '', hash);
    pushed = true;
  }
  function follow(instant) {
    const index = indexNow();
    if (index >= 0) return void show(index, { instant });
    if (pushed) win.history.scrollRestoration = restoration;
    pushed = false;
    leave();
  }

  function onChange(index, link) {
    const value = link ? valueOf(link, index) : null;
    const detail = { index, value, href: link?.href ?? null };
    root.dispatchEvent(new CustomEvent('fui:view-change', { bubbles: true, detail }));
    if (named && !signal.aborted) write(link && hashOf(link, index));
  }

  // The viewer can still be on its way when something else is asked for. The last one counts.
  let asked = 0;
  async function show(index, options) {
    const turn = ++asked;
    const link = linksOf(root)[index];
    if (!link) return;
    try {
      if (viewer && !viewer.isWhole) {
        viewer.destroy();
        viewer = undefined;
      }
      if (!viewer) {
        const { createLightbox } = await load();
        if (turn !== asked || signal.aborted) return;
        viewer = createLightbox(root, { onChange, linksOf, valueOf });
      }
      viewer.show(index, options);
    } catch (error) {
      reportError(error);
      // The picture is a page of its own as well.
      if (options.reason === 'trigger') win.location.assign(link.href);
    }
  }

  function leave() {
    asked += 1;
    viewer?.leave();
  }

  const listen = (type, run, options) => root.addEventListener(type, run, { signal, ...options });
  const linkAt = ({ target }) => {
    const link = target.closest?.('a[href]');
    return link && linksOf(root).includes(link) ? link : undefined;
  };
  let coming;
  const prepare = (event) => {
    if (coming || !linkAt(event)) return;
    coming = load().catch(() => (coming = undefined));
  };
  for (const type of ['pointerover', 'focusin']) listen(type, prepare);
  listen('pointerdown', (event) => {
    // A finger may only scroll the page, and would load every picture that it touches.
    const link = !event.button && event.pointerType !== 'touch' && linkAt(event);
    // The time between the press and the click is enough for many pictures.
    if (link) new win.Image().src = link.href;
  });
  listen('click', (event) => {
    if (event.defaultPrevented || event.button) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = linkAt(event);
    if (!link) return;
    event.preventDefault();
    show(linksOf(root).indexOf(link), { reason: 'trigger' });
  });
  listen('fui:set-view', ({ target, detail }) => {
    if (target !== root) return;
    if (detail.index == null) leave();
    else show(detail.index, detail);
  });
  // The page can open the dialog that it wrote by itself, before any picture.
  const own = root.querySelector('dialog[data-part="viewer"]');
  const begin = () => {
    if (!own.open || viewer) return;
    if (linksOf(root).length) show(0, {});
    else own.close();
  };
  const opened = new win.MutationObserver(begin);
  if (own) {
    // A button with data-dialog-open looks for it.
    if (!isLate(own)) own.dataset.fui = 'dialog';
    opened.observe(own, { attributeFilter: ['open'] });
    begin();
  }
  if (named) {
    for (const type of ['popstate', 'hashchange'])
      win.addEventListener(type, () => follow(), { signal });
    if (indexNow() >= 0) starting(show(indexNow(), { instant: true }));
  }
  return () => {
    life.abort();
    opened.disconnect();
    viewer?.destroy();
    if (pushed) win.history.scrollRestoration = restoration;
  };
}
