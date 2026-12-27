import { byKey } from '../by-key.js';
import type { ShowOptions } from './lightbox.js';
import { starting } from '../enhance.js';
import { isLate } from '../late.js';
import { retry } from '../retry.js';

const videoFiles = /\.(?:mp4|m4v|mov|webm|ogv)$/i;
const isVideo = (link: HTMLAnchorElement) =>
  link.dataset.kind ? link.dataset.kind === 'video' : videoFiles.test(link.pathname);
const pictures = /\.(?:avif|bmp|gif|jpe?g|png|svg|webp)$/i;

/** The links of a group that lead to a picture. One with data-viewer="false" goes its own way. */
const linksOf = (root: HTMLElement) =>
  Array.from(
    root.querySelectorAll<HTMLAnchorElement>(
      'a[href]:not([data-viewer="false"], [data-part="viewer"] *)',
    ),
  )
    .filter((link) => link.closest<HTMLElement>('[data-viewer]') === root)
    .filter(
      (link) =>
        link.dataset.part === 'picture' ||
        link.dataset.kind === 'image' ||
        pictures.test(link.pathname) ||
        isVideo(link),
    );

/** The name of a picture for the page: that of its link or its item, or else its number. */
const valueOf = (link: HTMLAnchorElement, index: number) =>
  link.dataset.value ??
  link.closest<HTMLElement>('[data-part="item"]')?.dataset.value ??
  (link.id || String(index + 1));

const load = /* @__PURE__ */ retry(() => import('./lightbox.js'));

/**
 * Opens the links to pictures in this group at full size. The viewer itself comes with the first
 * sign that somebody wants it. Until then, and without it, a link does what links do.
 */
export function enhanceViewer(root: HTMLElement) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  let viewer: ReturnType<typeof import('./lightbox.js').createLightbox> | undefined;

  /*
    With `data-address` the address names the open picture, as in #photo=sunset. It can be sent to
    somebody, and the Back button closes the viewer. To step through the pictures adds nothing.
  */
  const hashOf = (link: HTMLAnchorElement, index: number) =>
    '#' + (root.dataset.address || 'picture') + '=' + encodeURIComponent(valueOf(link, index));
  const named = 'address' in root.dataset;
  // The address before this one is the page without a picture.
  let pushed = false;
  let currentHash: string | null | undefined;
  let restoration: ScrollRestoration;
  const indexNow = () =>
    linksOf(root).findIndex((link, index) => hashOf(link, index) === win.location.hash);
  function write(hash?: string | null) {
    const { history, location } = win;
    // A rename or removal can leave the open picture's old address out of the list.
    const ours = currentHash === location.hash || indexNow() >= 0;
    currentHash = hash;
    if (!hash) {
      if (!ours) return;
      if (pushed) return history.back();
      return history.replaceState(history.state, '', location.pathname + location.search);
    }
    if (location.hash === hash) return;
    if (ours) return history.replaceState(history.state, '', hash);
    // Back leads to the picture that was seen last, and not to where the page stood before.
    restoration = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    history.pushState(history.state, '', hash);
    pushed = true;
  }
  function follow(instant?: boolean) {
    const index = indexNow();
    if (index >= 0) return void show(index, { instant });
    if (pushed) win.history.scrollRestoration = restoration;
    pushed = false;
    currentHash = undefined;
    leave();
  }

  function onChange(index: number | null, link?: HTMLAnchorElement) {
    const value = link ? valueOf(link, index!) : null;
    const detail = { index, value, href: link?.href ?? null };
    root.dispatchEvent(new CustomEvent('fui:view-change', { bubbles: true, detail }));
    if (named && !signal.aborted) write(link && hashOf(link, index!));
  }

  // The viewer can still be on its way when something else is asked for. The last one counts.
  let asked = 0;
  async function show(index: number, options?: ShowOptions) {
    const turn = ++asked;
    const key = byKey();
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
        viewer = createLightbox(root, { onChange, linksOf, valueOf, isVideo });
      }
      viewer.show(index, { ...options, key });
    } catch (error) {
      reportError(error);
      // The picture is a page of its own as well.
      if (options!.reason === 'trigger') win.location.assign(link.href);
    }
  }

  function leave() {
    asked += 1;
    viewer?.leave();
  }

  const listen = <K extends keyof HTMLElementEventMap>(
    type: K,
    run: (event: HTMLElementEventMap[K]) => void,
    options?: AddEventListenerOptions,
  ) => root.addEventListener(type, run, { signal, ...options });
  const linkAt = ({ target }: Event) => {
    const link = (target as HTMLElement).closest?.<HTMLAnchorElement>('a[href]');
    return link && linksOf(root).includes(link) ? link : undefined;
  };
  let coming: Promise<typeof import('./lightbox.js') | undefined> | undefined;
  const prepare = (event: Event) => {
    if (coming || !linkAt(event)) return;
    coming = load().catch(() => (coming = undefined));
  };
  for (const type of ['pointerover', 'focusin'] as const) listen(type, prepare);
  listen('pointerdown', (event) => {
    // A finger may only scroll the page, and would load every picture that it touches.
    const link = !event.button && event.pointerType !== 'touch' && linkAt(event);
    // The time between the press and the click is enough for many pictures.
    if (link && !isVideo(link)) new win.Image().src = link.href;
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
  const own = root.querySelector<HTMLDialogElement>('dialog[data-part="viewer"]')!;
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
    for (const type of ['popstate', 'hashchange'] as const)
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
