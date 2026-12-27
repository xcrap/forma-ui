import { byKey } from '../by-key.js';
import { isStill } from '../motion.js';
import { glyph } from '../advanced-forms/shared.js';
import { followDialog } from '../dialog.js';
import { made } from '../enhance.js';
import { answersEscape, askOpen } from '../overlay-state.js';
import { fill, wordFor } from '../words.js';
import { playback } from './playback.js';
import { springs } from './springs.js';
import type { OpenReason } from '../events.js';

interface ViewerOptions {
  onChange: (...change: [index: null] | [index: number, link: HTMLAnchorElement]) => void;
  isVideo: (link: HTMLAnchorElement) => boolean;
  linksOf: (root: HTMLElement) => HTMLAnchorElement[];
  valueOf: (link: HTMLAnchorElement, index: number) => string;
}
export interface ShowOptions {
  reason?: OpenReason;
  instant?: boolean;
  speed?: number;
  /** A key asked for it, maybe before this code had loaded. */
  key?: boolean;
}
type Point = { x: number; y: number };
type Middle = Point & { spread: number };
type Box = { width: number; height: number; left: number; top: number };
interface Slide {
  link: HTMLAnchorElement;
  href: string;
  value: string;
  box: HTMLElement;
  frame: HTMLElement;
  picture: HTMLImageElement;
  caption?: HTMLElement;
  video: boolean;
  size?: Pick<Box, 'width' | 'height'> & { known?: boolean };
  at?: Box;
  crop?: Point & { round: number };
  coming?: Promise<void>;
  failed?: boolean;
}
type MeasuredSlide = Slide & Required<Pick<Slide, 'size' | 'at'>>;
type Gesture = 'slide' | 'drop' | 'pinch' | 'pan';
type PinchEvent = Event & Pick<MouseEvent, 'clientX' | 'clientY'> & { scale: number };

/** Between two pictures, in pixels. */
const GAP = 32;
/** A press that moves this far is a gesture, for a mouse and for a finger. */
const REACH = { mouse: 4, touch: 8 };
/** How far something that is let go at a speed still wants to travel, in seconds of that speed. */
const THROW = 0.4;
/** The second tap of a double one comes within this time and this distance. */
const AGAIN = { time: 300, away: 32 };

const clamp = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));
/** Past an end it gives way less and less, so there is no wall to run into. */
const give = (over: number, size: number) => (over * size * 0.55) / (size + 0.55 * Math.abs(over));
const middle = (box: Box) => [box.left + box.width / 2, box.top + box.height / 2];

const textOf = (node: Element | null | undefined) =>
  node?.textContent.trim().replace(/\s+/g, ' ') ?? '';
/** What stands under a picture: words of its own, those of its figure, or the title of its item. */
const captionOf = (link: HTMLAnchorElement) =>
  link.dataset.caption ??
  (textOf(link.closest('figure')?.querySelector('figcaption')) ||
    textOf(
      link
        .closest<HTMLElement>('[data-part="item"]')
        ?.querySelector<HTMLElement>('[data-part="title"]'),
    ) ||
    // A link of words alone.
    (link.querySelector('img') ? '' : textOf(link)));

/**
 * The pictures of a group at full size, in a modal dialog. The page can write that dialog itself, as
 * `<dialog data-part="viewer">` with its own buttons in `data-part="actions"`. What is missing in
 * it is added here.
 */
export function createLightbox(
  root: HTMLElement,
  { onChange, linksOf, valueOf, isVideo }: ViewerOptions,
) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const say = (name: string, values?: Record<string, string | number>) =>
    root.dataset[name]
      ? fill(root.dataset[name], values)!
      : wordFor('gallery', name, values, root.closest<HTMLElement>('[lang]')?.lang)!;

  const own = root.querySelector<HTMLDialogElement>('dialog[data-part="viewer"]');
  const dialog = own ?? made(doc.createElement('dialog'));
  const part = <K extends keyof HTMLElementTagNameMap = 'div'>(
    name: string,
    tag: K = 'div' as K,
  ) => {
    const node = made(doc.createElement(tag));
    node.dataset.part = name;
    return node;
  };
  const control = <K extends 'a' | 'button' = 'button'>(
    name: string,
    icon: string,
    tag: K = 'button' as K,
  ) => {
    const node = part(name, tag);
    if (tag === 'button') node.type = 'button';
    Object.assign(node.dataset, { fui: 'button', variant: 'ghost', iconOnly: '' });
    node.append(glyph(doc, icon));
    node.setAttribute('aria-label', say(name + 'Label'));
    return node;
  };
  const ground = part('ground');
  const stage = part('stage');
  const count = part('count', 'span');
  const tools = part('tools');
  const download = control('download', 'download', 'a');
  const zoom = control('zoomIn', 'plus');
  const close = control('close', 'x');
  const previous = control('previous', 'chevron-left');
  const next = control('next', 'chevron-right');
  const status = part('announcement', 'span');
  zoom.dataset.part = 'zoom';
  status.setAttribute('role', 'status');
  count.setAttribute('aria-hidden', 'true');
  tools.append(download, zoom, close);
  dialog.prepend(ground, stage, count);
  dialog.append(tools, previous, next, status);
  Object.assign(dialog.dataset, { fui: 'dialog', part: 'viewer' });
  dialog.dataset.theme ??= 'dark';
  dialog.tabIndex = -1;
  if (!dialog.hasAttribute('aria-label') && !dialog.hasAttribute('aria-labelledby'))
    dialog.setAttribute('aria-label', say('viewerLabel'));
  // A list can only hold items.
  if (!own && root.matches('ul, ol')) root.after(dialog);
  else if (!own) root.append(dialog);
  const unfollow = followDialog(dialog);

  let links: HTMLAnchorElement[] = [];
  let index = -1;
  let player: ReturnType<typeof playback> | undefined;
  const times = new Map<HTMLAnchorElement, { href: string; time: number }>();
  let leaving = false;
  let slides = new Map<number, Slide>();
  let room = { width: 0, height: 0, left: 0, top: 0 };
  let way = 1;
  /*
    `slide` is how far the row of pictures is from its place, `x`, `y` and `scale` where the picture
    in the middle is, `cut` how much of it is cut off to look like its thumbnail, and `shade` how much
    of the page is covered.
  */
  const state = { slide: 0, x: 0, y: 0, scale: 1, cut: 0, shade: 1 };
  // makeSlide measures each slide before it can become the current picture.
  const here = () => slides.get(index) as MeasuredSlide;
  const stride = () => room.width + GAP;

  function draw() {
    for (const [at, { box, caption }] of slides) {
      const off = (at - index) * stride() * way + state.slide;
      box.style.transform = `translateX(${off}px)`;
      // The words stay where they are, and the next ones come through them.
      if (caption)
        caption.style.cssText = off
          ? `translate: ${-off}px; opacity: ${1 - 2.5 * Math.abs(off / stride())}; transition: none`
          : '';
    }
    const { frame, crop } = here();
    const { x, y, scale, cut } = state;
    frame.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    frame.style.clipPath =
      cut > 0.002 && crop
        ? `inset(${crop.y * cut}px ${crop.x * cut}px round ${crop.round * cut}px)`
        : '';
    (ground.style as { opacity: string | number }).opacity = clamp(state.shade, 0, 1);
    dialog.toggleAttribute('data-moving', Boolean(motion.goal || points.size));
    dialog.toggleAttribute('data-zoomed', zoomed());
  }
  const motion = springs<keyof typeof state>(win, state, {
    root: dialog,
    shares: ['scale', 'cut', 'shade'],
    draw,
    settle,
  });
  const zoomed = () => !here()?.video && state.scale > 1.01 && !state.cut;
  const still = { slide: 0, x: 0, y: 0, scale: 1, cut: 0, shade: 1 };

  /** At rest only the picture and its two neighbors stay. */
  function settle() {
    // One that had left the page is not there to go back to.
    if (links.some((link) => !link.isConnected && link !== here().link)) {
      recount();
      tell();
    }
    for (const [at, { box, frame }] of slides) {
      if (Math.abs(at - index) > 1) {
        box.remove();
        slides.delete(at);
      } else if (at !== index) frame.style.transform = frame.style.clipPath = '';
    }
    showZoom();
  }

  /* The size of a picture, and where it stands. */
  function measure(slide: Slide) {
    const { frame, caption, size } = slide;
    const style = win.getComputedStyle(stage);
    const [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left'].map(
      (side) =>
        parseFloat(style[('padding' + side) as `padding${'Top' | 'Right' | 'Bottom' | 'Left'}`]) ||
        0,
    );
    const words = caption?.offsetHeight ?? 0;
    const width = room.width - left - right;
    const foot = Math.max(bottom, words);
    const bar = slide === here() && player?.bar;
    if (bar) bar.style.bottom = foot + 'px';
    const height = Math.max(1, room.height - top - foot - (bar ? bar.offsetHeight : 0));
    const fit = Math.min(width / size!.width, height / size!.height, size!.known ? 1 : Infinity);
    const box = { width: size!.width * fit, height: size!.height * fit } as Box;
    box.left = left + (width - box.width) / 2;
    box.top = top + (height - box.height) / 2;
    slide.at = box;
    for (const [side, value] of Object.entries(box)) frame.style[side as keyof Box] = value + 'px';
  }
  function measureAll() {
    const { width, height, left, top } = stage.getBoundingClientRect();
    room = { width, height, left, top };
    way = win.getComputedStyle(dialog).direction === 'rtl' ? -1 : 1;
    for (const slide of slides.values()) measure(slide);
  }

  function makeSlide(at: number) {
    const link = links[at];
    const small = link.querySelector('img');
    const box = part('slide');
    const frame = part('frame');
    const picture = doc.createElement('img');
    picture.alt = small?.alt || captionOf(link) || valueOf(link, at);
    picture.draggable = false;
    const { width, height } = link.dataset;
    const slide: Slide = {
      link,
      href: link.href,
      value: valueOf(link, at),
      box,
      frame,
      picture,
      video: isVideo(link),
    };
    slide.size =
      Number(width) && Number(height)
        ? { width: Number(width), height: Number(height), known: true }
        : { width: small?.naturalWidth || 3, height: small?.naturalHeight || 2 };
    // The small picture stands in until the large one has come.
    const { currentSrc } = small ?? {};
    if (slide.video) {
      const poster = link.dataset.poster || currentSrc || small?.src;
      if (poster) picture.src = poster;
      box.dataset.kind = 'video';
    } else if (currentSrc && currentSrc !== link.href) {
      const stand = doc.createElement('img');
      Object.assign(stand, { src: currentSrc, alt: '', draggable: false });
      stand.dataset.part = 'stand-in';
      frame.append(stand);
    } else if (currentSrc) slide.size.known = true;
    if (!slide.video || picture.src) frame.append(picture);
    box.append(frame);
    const words = captionOf(link);
    if (words) {
      slide.caption = part('caption');
      slide.caption.textContent = words;
      box.append(slide.caption);
    }
    if (!slide.video) box.dataset.loading = '';
    stage.append(box);
    slides.set(at, slide);
    measure(slide);
    return slide;
  }

  async function load(slide: Slide, eager?: boolean) {
    if (slide.video) {
      if (!eager || player || slide.failed || !slide.link.isConnected) return;
      const resume = times.get(slide.link);
      player = playback({
        dialog,
        frame: slide.frame,
        link: slide.link,
        name: slide.picture.alt,
        time: resume?.href === slide.href ? resume.time : 0,
        say,
        control,
        measure(width, height) {
          slide.size = { width, height, known: true };
          if (dialog.open) resize(slide);
        },
        fail: () => fail(slide),
      });
      measure(slide);
      return;
    }
    slide.coming ??= (async () => {
      const { picture, link, box, size } = slide;
      picture.fetchPriority = eager ? 'high' : 'low';
      picture.src = link.href;
      const failed = await picture.decode().then(
        () => false,
        () => !picture.naturalWidth,
      );
      delete box.dataset.loading;
      if (failed) return fail(slide);
      const { naturalWidth, naturalHeight } = picture;
      const changed =
        !size!.known || Math.abs(naturalWidth / naturalHeight - size!.width / size!.height) > 0.01;
      if (naturalWidth) slide.size = { width: naturalWidth, height: naturalHeight, known: true };
      if (changed && dialog.open) resize(slide);
      box.dataset.loaded = '';
    })();
    return slide.coming;
  }
  /** The right size is only known now. What is seen grows or shrinks from where it is. */
  function resize(slide: Slide) {
    // One on its way out keeps the size that it left with, or it would miss its thumbnail.
    if (leaving && slide === here()) return;
    const before = slide.at!;
    measure(slide);
    if (slide !== here()) return;
    const factor = before.width / slide.at!.width;
    if (Math.abs(factor - 1) < 0.005 || points.size) return;
    const [x, y] = middle(before);
    const [toX, toY] = middle(slide.at!);
    if (state.cut) aim();
    state.scale *= factor;
    state.x += x - toX;
    state.y += y - toY;
    draw();
    motion.run(still);
  }
  function unload() {
    if (!player) return;
    times.set(here().link, { href: here().href, time: player.destroy() });
    player = undefined;
  }
  const problem = (slide: Slide) => say(slide.video ? 'videoFailedLabel' : 'failedLabel');
  function fail(slide: Slide) {
    if (slide.failed) return;
    if (slide === here()) unload();
    slide.failed = true;
    slide.box.dataset.failed = '';
    const words = part('error');
    words.append(glyph(doc, slide.video ? 'video' : 'image'), problem(slide));
    slide.box.append(words);
    if (slide === here()) tell();
  }

  /** The pictures around this one, the one in the middle first. */
  function fillStage() {
    const around = [index, index + 1, index - 1].filter((at) => links[at]);
    for (const at of around) if (!slides.has(at)) makeSlide(at);
    const shown = here();
    load(shown, true).then(() => {
      if (here() !== shown || !dialog.open) return;
      for (const at of around) if (slides.has(at)) load(slides.get(at)!);
    });
    for (const [at, { box }] of slides) box.inert = at !== index;
  }

  function tell() {
    const { link, failed, picture } = here();
    // One that has left the page is still open, but does not count.
    const there = links.filter((one) => one.isConnected);
    const place = say('positionLabel', {
      index: link.isConnected ? there.indexOf(link) + 1 : Math.min(index + 1, there.length),
      count: there.length,
    });
    const single = links.length < 2;
    count.textContent = place;
    count.hidden = previous.hidden = next.hidden = single;
    const words = failed ? problem(here()) : captionOf(link) || picture.alt;
    const said = (single ? [words] : [place, words]).filter(Boolean).join(', ');
    if (status.textContent !== said) status.textContent = said;
    dialog.dataset.value = valueOf(link, index);
    const file = link.dataset.download ?? root.dataset.download;
    download.hidden = file === undefined;
    download.href = file || link.href;
    download.download = '';
    // A button that is switched off cannot keep the focus, and the keys would go nowhere.
    const held = [previous, next, zoom].find(
      (button) => button === (dialog.getRootNode() as Document | ShadowRoot).activeElement,
    );
    zoom.hidden = here().video;
    zoom.disabled = Boolean(failed);
    previous.disabled = !index;
    next.disabled = index === links.length - 1;
    if (held?.disabled || held?.hidden) dialog.focus({ preventScroll: true });
    showZoom();
  }
  function showZoom() {
    const out = zoomed();
    if (zoom.dataset.out === String(out)) return;
    zoom.dataset.out = String(out);
    zoom.setAttribute('aria-label', say(out ? 'zoomOutLabel' : 'zoomInLabel'));
    zoom.replaceChildren(glyph(doc, out ? 'minus' : 'plus'));
  }

  /* The thumbnail that a picture comes from and goes back to. */
  const smallOf = ({ link }: Slide) => link.querySelector('img') ?? undefined;
  function placeOf(slide: Slide) {
    const small = smallOf(slide);
    const box = small?.getBoundingClientRect();
    if (!box?.width || !box.height || !small!.checkVisibility()) return;
    if (box.bottom <= 0 || box.top >= win.innerHeight) return;
    if (box.right <= 0 || box.left >= win.innerWidth) return;
    return box;
  }
  /** Where the picture has to be, and how much of it has to go, to lie on its thumbnail. */
  function aim() {
    const slide = here();
    const box = placeOf(slide);
    if (!box) return;
    const { at, link } = slide;
    const small = smallOf(slide);
    const looks = win.getComputedStyle(small!);
    const fits = [box.width / at.width, box.height / at.height];
    const scale = looks.objectFit === 'contain' ? Math.min(...fits) : Math.max(...fits);
    const round =
      parseFloat(looks.borderTopLeftRadius) ||
      parseFloat(win.getComputedStyle(link).borderTopLeftRadius) ||
      0;
    slide.crop = {
      x: Math.max(0, (at.width - box.width / scale) / 2),
      y: Math.max(0, (at.height - box.height / scale) / 2),
      round: round / scale,
    };
    const [x, y] = middle(box);
    const [fromX, fromY] = middle(at);
    return { x: x - room.left - fromX, y: y - room.top - fromY, scale, cut: 1 };
  }
  /** Its place in the page stays empty while the picture is out. */
  function lift(slide?: Slide) {
    for (const node of root.querySelectorAll<HTMLElement>('[data-away]'))
      node.removeAttribute('data-away');
    if (slide) smallOf(slide)?.setAttribute('data-away', '');
  }
  /** Bring the thumbnail into view, behind the dark ground where nobody sees the page move. */
  function reveal() {
    const { link } = here();
    if (state.shade > 0.99 && !placeOf(here()))
      link.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }

  function open(at: number, { reason, key }: ShowOptions) {
    if (!askOpen(dialog, true, reason)) return;
    dialog.returnValue = '';
    dialog.showModal();
    begin(at, key ?? byKey());
  }
  function begin(at: number, atOnce?: boolean) {
    index = at;
    leaving = false;
    Object.assign(state, still);
    measureAll();
    fillStage();
    dialog.focus({ preventScroll: true });
    tell();
    changes.observe(root, {
      childList: true,
      subtree: true,
      attributeFilter: ['href', 'id', 'data-kind', 'data-value', 'data-download', 'data-viewer'],
    });
    dialog.setAttribute('data-shown', '');
    lift(here());
    const start = !atOnce && !isStill(dialog) && aim();
    if (start) Object.assign(state, start, { shade: 0 });
    draw();
    if (start) motion.run(still, { pace: 18 });
    onChange(index, here().link);
  }

  /** The page has changed its list while a picture is open, as when more of them have loaded. */
  function recount() {
    const shown = here();
    links = linksOf(root);
    // A list that was sent again has new links to the same pictures.
    const find = ({ link }: Slide, before: number) => {
      const same = links.indexOf(link);
      if (same >= 0) return same;
      const value = valueOf(link, before);
      return links.findIndex((one, at) => one.href === link.href && valueOf(one, at) === value);
    };
    // One that has left the page stays until somebody goes on to the next.
    if (find(shown, index) < 0) {
      unload();
      links = links.toSpliced(index, 0, shown.link);
    }
    const before = slides;
    // A framework may reuse a link for different media. Keep the player and its
    // cached image only while the link still points to the same file.
    const stale = (slide: Slide, link: HTMLAnchorElement) =>
      slide.href !== link.href || slide.video !== isVideo(link);
    const place = find(shown, index);
    if (stale(shown, links[place])) {
      unload();
      if (!leaving) {
        motion.stop();
        Object.assign(state, still);
      }
    }
    slides = new Map<number, Slide>();
    for (const [at, slide] of before) {
      const to = slide === shown ? place : find(slide, at);
      if (to < 0 || (to === place && slide !== shown) || stale(slide, links[to])) {
        slide.box.remove();
        continue;
      }
      slide.link = links[to];
      slide.value = valueOf(slide.link, to);
      slides.set(to, slide);
    }
    index = place;
    fillStage();
  }
  function refresh(all: MutationRecord[], target?: HTMLAnchorElement) {
    if (!here()) return;
    const isWhole = stage.isConnected;
    if (isWhole && all.every(({ target }) => dialog.contains(target))) return;
    // The page has replaced everything around it as well, and nobody can see it any more.
    if (!isWhole) {
      dialog.close();
      return end();
    }
    const previousIndex = index;
    const { href, value } = here();
    recount();
    // A synchronous set-view will announce its own destination.
    if (target && target !== here().link) return;
    draw();
    lift(here());
    tell();
    if (index !== previousIndex || href !== here().href || value !== here().value)
      onChange(index, here().link);
  }
  const changes = new win.MutationObserver((all) => refresh(all));

  /** Another picture. It slides in when it is beside this one and somebody pushed it there. */
  function go(to: number, { instant = true, speed }: ShowOptions = {}) {
    if (to === index || !links[to] || leaving) return;
    unload();
    const step = to - index;
    index = to;
    const sliding = !instant && !byKey() && Math.abs(step) === 1;
    const from = clamp(state.slide + step * stride() * way, -stride(), stride());
    motion.stop();
    Object.assign(state, still, { slide: sliding ? from : 0 });
    fillStage();
    draw();
    lift(here());
    tell();
    if (sliding) motion.run(still, { from: { slide: speed ?? 0 } });
    else settle();
    onChange(index, here().link);
  }

  function leave(reason?: OpenReason, from?: Point) {
    if (!dialog.open || leaving) return;
    if (!askOpen(dialog, false, reason)) {
      dialog.setAttribute('data-shown', '');
      return motion.run(still, { from });
    }
    player?.pause();
    leaving = true;
    reveal();
    dialog.removeAttribute('data-shown');
    // What a key closes is gone with the key.
    if (byKey() || isStill(dialog)) return dialog.close();
    // Without a thumbnail to go to, it sinks a little and is gone.
    const target: Point & { scale: number; cut?: number } = aim() ?? {
      x: state.x,
      y: state.y + 48,
      scale: state.scale * 0.94,
    };
    const slide = here();
    if (!target.cut) slide.frame.dataset.fading = '';
    motion.run(
      { ...target, slide: 0, shade: 0 },
      { from, pace: from ? 20 : 24, then: () => dialog.close() },
    );
  }
  /** It has closed, by this script or by any other. */
  function end() {
    if (index < 0) return;
    const { link } = here();
    unload();
    times.clear();
    motion.stop();
    changes.disconnect();
    hold = undefined;
    points.clear();
    leaving = false;
    index = -1;
    for (const { box } of slides.values()) box.remove();
    slides = new Map<number, Slide>();
    for (const name of ['data-shown', 'data-moving', 'data-zoomed'] as const)
      dialog.removeAttribute(name);
    lift();
    link.focus({ preventScroll: true });
    onChange(null);
  }
  /** Opened by the page, as any other dialog. */
  function opened() {
    links = linksOf(root);
    if (links.length) begin(0);
    else dialog.close();
  }
  dialog.addEventListener(
    'fui:open-change',
    ({ target, detail }) => {
      if (target !== dialog) return;
      if (!detail.open) end();
      else if (index < 0) opened();
    },
    { signal },
  );

  /* Zoom. The point under the pointer or between the fingers stays where it is. */
  const nearest = () => {
    const { size, at } = here();
    // A very long picture is a thin line at first, and can be read once it fills the other side.
    const filled = Math.max(room.width / at.width, room.height / at.height);
    return clamp(size.width / at.width, 2, Math.max(5, filled));
  };
  const largest = () => Math.max(4, nearest() * 1.5);
  /** How far the picture can go each way before its edge comes into the window. */
  function edges(scale: number) {
    const { at } = here();
    const [x, y] = middle(at);
    const range = (size: number, whole: number, center: number): [number, number] => {
      const half = (size * scale) / 2;
      return size * scale <= whole ? [0, 0] : [whole - center - half, half - center];
    };
    return { x: range(at.width, room.width, x), y: range(at.height, room.height, y) };
  }
  const inside = ({ x, y }: Point, scale: number) => {
    const limits = edges(scale);
    return { x: clamp(x, ...limits.x), y: clamp(y, ...limits.y) };
  };
  /** Where the picture is when it grows from `from` to `scale` and `start` moves to `point`. */
  function around(
    point: Point,
    scale: number,
    from: Point & { scale: number } = state,
    start: Point = point,
  ) {
    const [x, y] = middle(here().at);
    const factor = scale / from.scale;
    return {
      x: point.x - room.left - x - (start.x - room.left - x - from.x) * factor,
      y: point.y - room.top - y - (start.y - room.top - y - from.y) * factor,
    };
  }
  const centerOf = () => ({ x: room.left + room.width / 2, y: room.top + room.height / 2 });
  function zoomTo(scale: number, point: Point = centerOf(), instant: boolean = false) {
    if (here().video || here().failed || leaving) return;
    const wanted = clamp(scale, 1, largest());
    const to = { ...still, scale: wanted, ...inside(around(point, wanted), wanted) };
    if (!instant && !byKey()) return motion.run(to);
    motion.stop();
    Object.assign(state, to);
    draw();
    showZoom();
  }
  const toggleZoom = (point?: Point) => zoomTo(zoomed() ? 1 : nearest(), point);

  /* Fingers, a pen and a mouse. The picture is the finger, until that lifts. */
  const points = new Map<number, Point>();
  interface Hold {
    type: keyof typeof REACH;
    goal: typeof motion.goal;
    caption: HTMLElement | null;
    moved: boolean;
    mode?: Gesture;
    start?: Middle;
    from?: typeof state;
    trail?: (Middle & { time: number })[];
  }
  let hold: Hold | undefined;
  const between = () => {
    const all = Array.from(points.values());
    const [a, b = a] = all;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  /** Start again from where everything is now, as when a second finger comes or goes. */
  function grab(mode: Gesture | undefined, time: number) {
    const start = between();
    hold = { ...hold!, mode, start, from: { ...state }, trail: [{ ...start, time }] };
  }
  function modeFor(x: number, y: number) {
    if (points.size > 1) return 'pinch';
    // Caught on its way out of its thumbnail, or back.
    if (state.cut || state.scale < 0.99) return 'drop';
    if (Math.abs(state.slide) > 1) return 'slide';
    if (zoomed()) return 'pan';
    return Math.abs(x) > Math.abs(y) ? 'slide' : 'drop';
  }
  stage.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button || points.size > 1 || !here()) return;
      const caption = (event.target as HTMLElement).closest<HTMLElement>('[data-part="caption"]');
      if (caption && event.pointerType !== 'touch') return;
      const type = event.pointerType === 'touch' ? 'touch' : 'mouse';
      const second = points.size > 0;
      if (second && here().video) return;
      // What it was on its way to, for a press that only stops it. A picture that was leaving stays.
      const goal = second ? hold!.goal : leaving ? still : motion.goal;
      if (leaving) {
        leaving = false;
        dialog.setAttribute('data-shown', '');
        // Its real size can have come in the meantime.
        resize(here());
      }
      motion.stop();
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      stage.setPointerCapture(event.pointerId);
      hold = { type, goal, caption, moved: second };
      grab(second ? 'pinch' : undefined, event.timeStamp);
    },
    { signal },
  );
  stage.addEventListener(
    'pointermove',
    (event) => {
      if (!points.has(event.pointerId) || !hold) return;
      // The button went up somewhere else.
      if (!event.buttons) return lose(event);
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const now = between();
      const x = now.x - hold.start!.x;
      const y = now.y - hold.start!.y;
      if (!hold.mode) {
        if (Math.hypot(x, y) < REACH[hold.type]) return;
        // From here on, so there is no jump over the distance that made it a gesture.
        grab(modeFor(x, y), event.timeStamp);
        hold.moved = true;
        if (hold.mode === 'drop') reveal();
        return;
      }
      hold.moved = true;
      hold.trail!.push({ ...now, time: event.timeStamp });
      if (hold.trail!.length > 12) hold.trail!.shift();
      follow(now, x, y);
      draw();
    },
    { signal },
  );
  function follow(now: Middle, x: number, y: number) {
    // grab has recorded both the starting point and the picture's current transform.
    const { mode, from, start } = hold as Required<Pick<Hold, 'mode' | 'from' | 'start'>>;
    if (mode === 'slide') {
      const to = from.slide + x;
      const first = index === 0 && to * way > 0;
      const last = index === links.length - 1 && to * way < 0;
      state.slide = first || last ? give(to, room.width) : clamp(to, -stride(), stride());
    } else if (mode === 'pan') {
      const limits = edges(state.scale);
      for (const [axis, to, size] of [
        ['x', from.x + x, room.width],
        ['y', from.y + y, room.height],
      ] as const) {
        const held = clamp(to, ...limits[axis]);
        state[axis] = held + give(to - held, size);
      }
    } else if (mode === 'pinch') {
      const wanted = start.spread ? (from.scale * now.spread) / start.spread : from.scale;
      const held = clamp(wanted, 1, largest());
      // Beyond its limits it still gives a little.
      const scale = held * (wanted / held) ** 0.35;
      Object.assign(state, { scale }, around(now, scale, from, start));
    } else if (mode === 'drop') {
      const down = y > 0 ? y : give(y, room.height / 3);
      const far = clamp(Math.abs(down) / room.height, 0, 1);
      const scale = from.scale * (1 - far * 0.35);
      Object.assign(state, { scale }, around({ x: now.x, y: start.y + down }, scale, from, start));
      state.shade = clamp(from.shade - far * 1.6, 0, 1);
      dialog.toggleAttribute('data-shown', far < 0.02);
    }
  }
  /** In pixels per second over the last moments, and none after a rest. */
  function speedNow(time: number) {
    const recent = hold!.trail!.filter((point) => time - point.time < 90);
    const [first, last] = [recent[0], recent.at(-1)];
    const span = last && (last.time - first.time) / 1000;
    if (!span) return { x: 0, y: 0 };
    return { x: (last.x - first.x) / span, y: (last.y - first.y) / span };
  }
  function lose(event: PointerEvent) {
    if (!points.delete(event.pointerId) || !hold || !here()) return;
    // One finger goes on with what two have started.
    if (points.size) return grab(hold.mode && (zoomed() ? 'pan' : 'pinch'), event.timeStamp);
    const { mode } = hold;
    const speed = event.type === 'pointerup' ? speedNow(event.timeStamp) : { x: 0, y: 0 };
    const { goal } = hold;
    hold = { ...hold, mode: undefined };
    if (mode === 'slide') {
      const far = state.slide + speed.x * THROW;
      const step = -Math.sign(far) * way;
      if (Math.abs(far) > Math.min(room.width / 2, 240) && links[index + step])
        go(index + step, { instant: false, speed: speed.x });
      else motion.run(still, { from: { slide: speed.x } });
    } else if (mode === 'drop') {
      if (state.y + speed.y * THROW > Math.min(room.height / 5, 140)) leave('swipe', speed);
      else {
        dialog.setAttribute('data-shown', '');
        motion.run(still, { from: speed });
      }
    } else if (mode === 'pan') {
      const to = { x: state.x + speed.x * 0.12, y: state.y + speed.y * 0.12 };
      motion.run({ ...inside(to, state.scale), slide: 0 }, { from: speed, pace: 10 });
    } else if (mode === 'pinch') {
      const scale = clamp(state.scale, 1, largest());
      motion.run({ ...still, scale, ...inside(state, scale) });
    } else if (goal) motion.run(goal);
    if (!motion.goal && !leaving) draw();
  }
  for (const type of ['pointerup', 'pointercancel'] as const)
    stage.addEventListener(type, lose, { signal });

  // A press that went nowhere. The click comes after the finger has left, so what closes here does
  // not hand it on to the page below.
  let tapped: (Point & { time: number }) | undefined;
  stage.addEventListener(
    'click',
    (event) => {
      const { moved, type, caption, goal } = hold ?? {};
      hold = undefined;
      if (moved || caption || leaving || !here()) return;
      const point = { x: event.clientX, y: event.clientY };
      const box = here().frame.getBoundingClientRect();
      const on =
        point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom;
      if (!on) return leave('outside');
      if (goal) return;
      if (player) return player.toggle(type === 'touch');
      const again =
        tapped &&
        event.timeStamp - tapped.time < AGAIN.time &&
        Math.hypot(point.x - tapped.x, point.y - tapped.y) < AGAIN.away;
      tapped = again ? undefined : { ...point, time: event.timeStamp };
      // One click zooms with a mouse, and the second of a double one is the same wish.
      if (type === 'touch' ? again : !again) toggleZoom(point);
    },
    { signal },
  );
  for (const type of ['dragstart', 'selectstart'] as const)
    stage.addEventListener(type, (event) => points.size && event.preventDefault(), { signal });

  /*
    A wheel with steps zooms, and so does a pinch on a trackpad, which arrives as a wheel with Ctrl.
    Two fingers that scroll there move a picture that is zoomed, and step through the others.
  */
  let pushedAt = 0;
  let turnedAt = -Infinity;
  let steps = false;
  /**
   * On a Mac both say the same of themselves. But a wheel turns by lines of 40 pixels, whole ones or
   * parts that are no whole pixels, and fingers begin with a pixel or two. So the first event of a
   * turn says what it is.
   */
  function hasSteps({
    deltaMode,
    deltaX,
    deltaY,
    wheelDeltaY,
    timeStamp,
  }: WheelEvent & { wheelDeltaY?: number }) {
    if (timeStamp - turnedAt > 160)
      steps = !deltaX && (wheelDeltaY !== -3 * deltaY || !(deltaY % 40)) && Boolean(wheelDeltaY);
    turnedAt = timeStamp;
    return deltaMode === 1 || steps;
  }
  /** The words below a picture that do not fit, when there is still something of them that way. */
  function captionTo(event: (WheelEvent & { key?: never }) | KeyboardEvent) {
    const { caption } = here() ?? {};
    const isThere = event.type === 'keydown' || caption?.contains(event.target as Node | null);
    if (!caption || !isThere || zoomed()) return;
    const down = event.key ? event.key === 'ArrowDown' : (event as WheelEvent).deltaY > 0;
    const rest = caption.scrollHeight - caption.clientHeight;
    return (down ? rest - caption.scrollTop > 1 : caption.scrollTop > 0) ? caption : undefined;
  }
  stage.addEventListener(
    'wheel',
    (event) => {
      // Asked of every one, or a turn that starts on the words below would begin in its middle.
      const inSteps = hasSteps(event);
      if (!event.ctrlKey && captionTo(event)) return;
      event.preventDefault();
      if (leaving || points.size || !here()) return;
      const { deltaX, deltaY, ctrlKey, timeStamp } = event;
      const point = { x: event.clientX, y: event.clientY };
      if (ctrlKey) return zoomTo(state.scale * Math.exp(-deltaY * 0.01), point, true);
      if (inSteps) {
        const now = motion.goal?.scale ?? state.scale;
        return zoomTo(now * (deltaY < 0 ? 1.35 : 1 / 1.35), point);
      }
      if (zoomed()) {
        motion.stop();
        Object.assign(state, inside({ x: state.x - deltaX, y: state.y - deltaY }, state.scale));
        return draw();
      }
      if (Math.abs(deltaX) < 4 || Math.abs(deltaX) < Math.abs(deltaY)) return;
      // One push is one picture. What still rolls on after it is part of the same push.
      const fresh = timeStamp - pushedAt > 160;
      pushedAt = timeStamp;
      if (fresh) go(index + Math.sign(deltaX) * way, { instant: false });
    },
    { signal, passive: false },
  );
  // Safari on a Mac has an event of its own for that pinch. Over a button it would zoom the page.
  let base = 1;
  for (const type of ['gesturestart', 'gesturechange'] as const)
    dialog.addEventListener(
      type,
      (event) => {
        event.preventDefault();
        if (points.size || leaving || !here()) return;
        if (type === 'gesturestart') base = state.scale;
        else
          zoomTo(
            base * (event as PinchEvent).scale,
            { x: (event as PinchEvent).clientX, y: (event as PinchEvent).clientY },
            true,
          );
      },
      { signal, passive: false },
    );

  // Beyond the pictures too, or the page behind would scroll.
  dialog.addEventListener(
    'wheel',
    (event) => {
      if ((event.target as HTMLElement).closest<HTMLElement>('[data-part="actions"]')) return;
      if (event.ctrlKey || !captionTo(event)) event.preventDefault();
    },
    { signal, passive: false },
  );

  const fields = 'input, textarea, select, [contenteditable], [popover], [role="menu"]';
  dialog.addEventListener(
    'keydown',
    (event) => {
      const { key, target } = event as KeyboardEvent & { target: Element };
      if (event.defaultPrevented || !here()) return;
      if (key === 'Escape') {
        if (!answersEscape(event, dialog)) return;
        // The browser would close it at once, and the picture could not go back to its place.
        event.preventDefault();
        return leave('escape');
      }
      if (event.ctrlKey || event.metaKey || event.altKey || target.closest<HTMLElement>(fields))
        return;
      const on = { ArrowLeft: -way, ArrowRight: way, PageUp: -1, PageDown: 1 }[key];
      const push = {
        ArrowLeft: [1, 0],
        ArrowRight: [-1, 0],
        ArrowUp: [0, 1],
        ArrowDown: [0, -1],
      }[key];
      if (key === ' ' && target.closest<HTMLElement>('button, a')) return;
      if (player && !leaving && (key === ' ' || key.toLowerCase() === 'm')) {
        event.preventDefault();
        if (!event.repeat) key === ' ' ? player.toggle() : player.mute();
        return;
      }
      if (push && zoomed() && !leaving) {
        const { x, y, scale } = { ...state, ...motion.goal };
        const far = 0.2 * Math.min(room.width, room.height);
        const to = inside({ x: x + push[0] * far, y: y + push[1] * far }, scale);
        motion.run(to, { instant: true });
      } else if (on) go(index + on);
      else if (key === 'Home') go(0);
      else if (key === 'End') go(links.length - 1);
      else if (key === '+' || key === '=') zoomTo(state.scale * 1.5);
      else if (key === '-') zoomTo(state.scale / 1.5);
      else if (key === '0') zoomTo(1);
      else if (push) captionTo(event)?.scrollBy({ top: push[1] * -40 });
      else if (key !== ' ') return;
      event.preventDefault();
    },
    { signal },
  );
  // The back gesture of a phone.
  dialog.addEventListener(
    'cancel',
    (event) => {
      if (event.target !== dialog || !event.cancelable) return;
      event.preventDefault();
      leave('escape');
    },
    { signal, capture: true },
  );
  const press = (button: HTMLButtonElement, run: () => void) =>
    button.addEventListener('click', run, { signal });
  press(close, () => leave('close'));
  press(zoom, () => toggleZoom());
  press(previous, () => go(index - 1, { instant: false }));
  press(next, () => go(index + 1, { instant: false }));

  const watch = new win.ResizeObserver(() => {
    if (!here()) return;
    const { width, height } = stage.getBoundingClientRect();
    if (width === room.width && height === room.height) return;
    measureAll();
    if (motion.goal || hold?.mode) return;
    Object.assign(state, inside(state, state.scale));
    draw();
  });
  watch.observe(stage);
  if (dialog.open) opened();

  return {
    /** Not any more when the page has replaced what is around it. */
    get isWhole() {
      return stage.isConnected;
    },
    show(at: number, { reason, instant = true, key }: ShowOptions = {}) {
      const current = linksOf(root);
      if (dialog.open && !leaving) {
        // A page can reorder links and request an index before the observer runs.
        const target = current[at];
        refresh(changes.takeRecords(), target);
        go(links.indexOf(target), { instant });
      } else if (!dialog.open) {
        links = current;
        open(at, { reason, key });
      }
    },
    leave,
    destroy() {
      if (dialog.open) dialog.close();
      end();
      life.abort();
      watch.disconnect();
      unfollow();
      for (const node of [ground, stage, count, tools, previous, next, status]) node.remove();
      if (!own) dialog.remove();
    },
  };
}
