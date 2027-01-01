import { byKey } from '../by-key.js';
import { addStop } from '../f6.js';
import { curveOf, isStill, play, timeOf } from '../motion.js';
import {
  answersEscape,
  around,
  askOpen,
  createFocusReturn,
  focusedIn,
  noteOutside,
  trackOpen,
} from '../overlay-state.js';
import { speak } from '../voice.js';
import { word } from '../words.js';

/*
  One small body that says what is going on, and grows with what it has to say. An activity is on
  while it is not hidden. That is the whole interface: the page shows and hides them, or puts them in
  and takes them out, and the body follows. The newest one speaks, and the one before it stands beside
  it as a circle.

  The styles carry a body from size to size. This measures, and takes what has the same name in the
  pill and in the panel from one to the other.
*/

/**
 * Where a body stands, in pixels from the middle of the root, and how large it is. An open one can
 * be moved up or down, to stay in the window.
 */
interface Box {
  x: number;
  w: number;
  h: number;
  y: number;
}
interface Pair {
  name: string;
  from: HTMLElement;
  to: HTMLElement;
  /** What is seen of the first one, at the moment that it sets off, and how clearly both are. */
  was: DOMRect;
  clear: string[];
}

/** Between an open panel and the edge of the window. */
const AIR = 12;
/** Who came when. Outlives a mount, because StrictMode repeats that. */
const born = new WeakMap<Element, number>();
let clock = 0;

const faceOf = (activity: HTMLElement, name: 'pill' | 'panel') =>
  activity.querySelector<HTMLElement>(`:scope > [data-part="${name}"]`);

// A Timer has all three, and calls them by other names.
const inTimer: Record<string, string> = { leading: 'ring', label: 'label', value: 'time' };
const partOf = (face: HTMLElement, name: string) =>
  face.querySelector<HTMLElement>(`:scope > [data-part="${name}"]`) ??
  face.querySelector<HTMLElement>(`:scope > [data-fui="timer"] > [data-part="${inTimer[name]}"]`);
/** What can be seen of a part: the thing in the box for it, and of a Timer in there only its ring. */
const inkOf = (node: HTMLElement, name: string) =>
  (name === 'leading' && (node.querySelector('[data-part="ring"]') ?? node.firstElementChild)) ||
  node;

/** Safari starts each move at its own time, and edges next to each other have to move as one. */
function together(runs: Animation[], { currentTime }: DocumentTimeline) {
  for (const run of runs) if (run.startTime === null) run.startTime = currentTime;
}

/** What stands in both faces goes from one to the other, and its size with it. */
function travel(activity: HTMLElement, pairs: Pair[]) {
  const style = getComputedStyle(activity);
  const time = timeOf(style.transitionDuration);
  const easing = curveOf(style, 'ease-settle');
  const side = style.direction === 'rtl' ? 'right' : 'left';
  // All is read before anything moves.
  const trips = pairs.map(({ name, from, to, was, clear }) => {
    const isLeading = name === 'leading';
    const [old, next] = [from, to].map((node) => inkOf(node, name).getBoundingClientRect());
    const spot = (box: DOMRect) => [
      isLeading ? box.left + box.width / 2 : box[side],
      box.top + box.height / 2,
    ];
    const letters = (node: Element) => parseFloat(getComputedStyle(node).fontSize);
    const grows = isLeading ? next!.width / old!.width : letters(to) / letters(from);
    // How large it was drawn on a way that is only half done.
    const scale = (isLeading ? was.width / old!.width : was.height / old!.height) || 1;
    const way = (start: DOMRect, end: DOMRect, size: number) => {
      const [x, y] = spot(end).map((place, at) => place - spot(start)[at]!);
      return `translate(${x}px, ${y}px) scale(${size})`;
    };
    return {
      from,
      to,
      clear,
      origin: isLeading ? 'center' : side + ' center',
      isSame: isLeading || from.textContent.trim() === to.textContent.trim(),
      isFar: grows > 3 || grows < 1 / 3,
      old: [way(old!, was, scale), way(old!, next!, grows)],
      next: [way(next!, was, scale / grows), 'none'],
    };
  });
  for (const { from, to, clear, origin, isSame, isFar, old, next } of trips) {
    const go = (node: HTMLElement, transform: string[], opacity: Keyframe[]) => {
      const move = { transform, transformOrigin: [origin, origin] };
      const runs = [play(node, move, time, easing, { id: 'live' })];
      // A part of a Timer fades with all of it.
      if (node.parentElement!.parentElement === activity)
        runs.push(play(node, opacity, time, 'linear', { id: 'live' }));
      together(runs, node.ownerDocument.timeline);
    };
    // The new one covers the old one before that goes, so nothing gets thin in between.
    const isCovered = isSame && !isFar;
    go(from, old, [
      { opacity: clear[0] },
      { opacity: clear[0], offset: isCovered ? 0.3 : 0 },
      { opacity: 0, offset: isCovered ? 0.45 : 0.25 },
      { opacity: 0 },
    ]);
    go(to, next, [
      { opacity: clear[1] },
      { opacity: clear[1], offset: isFar ? 0.35 : 0 },
      { opacity: 1, offset: isFar ? 0.65 : isSame ? 0.25 : 0.5 },
      { opacity: 1 },
    ]);
  }
}

export function enhanceLiveActivity(root: HTMLElement) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const isOurs = (node: Element) =>
    node.parentElement === root && (node as HTMLElement).dataset.part === 'activity';
  const activities = () =>
    Array.from(root.children as HTMLCollectionOf<HTMLElement>).filter(
      (one) => isOurs(one) && faceOf(one, 'pill'),
    );
  const pillOf = (one: HTMLElement) => faceOf(one, 'pill')!;

  /** The one that speaks and the circle, as they are now. */
  let stage: HTMLElement[] = [];
  let opened: HTMLElement | undefined;
  /** The one whose button the page has not answered yet. */
  let asked: HTMLElement | undefined;
  /** The one that opened or closed last. */
  let turned: HTMLElement | undefined;
  /** What has been said of each one that is on. */
  let said: Map<HTMLElement, string> | undefined;
  const places = new WeakMap<Element, Box>();
  // The page has taken these out. They leave first, as the ones that it hides.
  const ghosts = new Set<HTMLElement>();
  let isSwapping = false;
  /** The two as they stood in the page. Who has been taken out does not know that any more. */
  let row: HTMLElement[] = [];
  /** Whether the page shows the root. Without that there is nothing to measure. */
  const isShown = () => root.getClientRects().length > 0;
  let isSeen = isShown();

  // ---- Where everything stands.
  const write = (node: HTMLElement, values: Record<string, number>) => {
    for (const [name, value] of Object.entries(values))
      node.style.setProperty('--_' + name, value + 'px');
  };
  function put(one: HTMLElement, x: number, w: number, h: number, y = 0) {
    const box = { x, w, h, y };
    places.set(one, box);
    write(one, { ...box });
  }
  /** Where it is now, also half way. */
  function boxOf(one: HTMLElement) {
    const { marginInlineStart, inlineSize, blockSize, translate } = getComputedStyle(one);
    const [x, w, h, y] = [marginInlineStart, inlineSize, blockSize, translate.split(' ')[1]!].map(
      parseFloat,
    );
    return { x: x!, w: w!, h: h!, y: y || 0 };
  }
  const gap = () => parseFloat(getComputedStyle(root).columnGap) || 0;
  const highOf = (one: HTMLElement) => pillOf(one).offsetHeight;
  const isBefore = (one: Node, other: Node) =>
    Boolean(one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING);
  /** As small as a circle, next to another one. Who comes or goes does it from there. */
  function besides(one: HTMLElement, isFirst: boolean, box?: Box) {
    const high = highOf(one);
    if (!box) put(one, high / -2, high, high);
    else put(one, isFirst ? box.x - gap() - high : box.x + box.w + gap(), high, high);
  }

  /** While the page scrolls an open one goes along with it, and stays as far from its place. */
  function measure(scrolls = false) {
    const [main, side] = stage;
    if (!main) return;
    const { clientWidth, clientHeight } = doc.documentElement;
    const { top, bottom, left, right, width } = root.getBoundingClientRect();
    const center = (root.matches(':dir(rtl)') ? clientWidth - right : left) + width / 2;
    // Where the styles cannot hold on to the root by themselves.
    write(root, { top, bottom: clientHeight - bottom, center });
    for (const one of stage) write(one, { p: pillOf(one).offsetWidth });
    // On whole pixels, or the words would tremble while the body moves around them.
    const startOf = (wide: number) => Math.round(center - wide / 2) - center;
    const wide = pillOf(main).offsetWidth;
    const high = highOf(main);
    const isFirst = side && isBefore(side, main);
    if (main === opened) {
      const panel = faceOf(main, 'panel')!;
      panel.toggleAttribute('data-tall', panel.scrollHeight > panel.clientHeight);
      const { offsetWidth, offsetHeight } = panel;
      const most = clientWidth - offsetWidth - AIR - center;
      const start = Math.max(AIR - center, Math.min(startOf(offsetWidth), most));
      const isBelow = root.dataset.placement === 'bottom';
      const over = isBelow
        ? Math.max(0, AIR + offsetHeight - bottom)
        : Math.min(0, clientHeight - AIR - offsetHeight - top);
      const y = scrolls ? places.get(main)!.y : over;
      put(main, start, offsetWidth, offsetHeight, y);
      // The other one waits behind it, at the end where it comes back.
      if (side) put(side, startOf(wide) + (isFirst ? 0 : wide - high), high, high);
      return;
    }
    const start = startOf(side ? wide + gap() + high : wide);
    put(main, start + (isFirst ? high + gap() : 0), wide, high);
    if (side) put(side, start + (isFirst ? 0 : wide + gap()), high, high);
  }

  // ---- Who is on, and how one body becomes the next.
  const isOn = (one: HTMLElement) => !one.hidden;
  const isRest = (one: HTMLElement) => one.hasAttribute('data-rest');
  function onNow() {
    const on = activities().filter(isOn);
    const busy = on.filter((one) => !isRest(one));
    return busy.length ? busy : on.slice(0, 1);
  }

  function arrange(atOnce = byKey()) {
    root.toggleAttribute('data-instant', atOnce);
    // What was open has nothing to show any more. It goes on as a pill, or as a line to read.
    const bare = opened && !faceOf(opened, 'panel') ? opened : undefined;
    if (bare) opened = undefined;
    const now = onNow();
    for (const one of [...activities(), ...stage]) if (!now.includes(one)) born.delete(one);
    // Of several that begin together, the first one on the page speaks.
    for (const one of [...now].reverse()) if (!born.has(one)) born.set(one, ++clock);
    const before = stage;
    const age = (one: HTMLElement) => (one === opened ? Infinity : born.get(one)!);
    stage = now.sort((a, b) => age(b) - age(a)).slice(0, 2);
    const came = stage.filter((one) => !before.includes(one));
    const gone = before.filter((one) => !stage.includes(one));
    // Who comes as another one goes takes over the body, so it is one body that changes.
    const heirOf = (one: HTMLElement) =>
      came.find((other) => stage.indexOf(other) === before.indexOf(one));
    const closes = opened && gone.includes(opened) ? opened : undefined;
    if (closes) {
      const heir = heirOf(closes);
      // What is done leads on from what was going on. That nothing is going on does not.
      opened = heir && !isRest(heir) && faceOf(heir, 'panel') ? heir : undefined;
      turned = opened ?? turned;
    }

    for (const one of came) {
      const old = gone.find((other) => heirOf(other) === one);
      const from = (old ?? before[0]) && boxOf((old ?? before[0])!);
      one.dataset.role = one === stage[0] ? 'main' : 'side';
      one.toggleAttribute('data-heir', Boolean(old));
      // It was still on its way out, and turns round where it is.
      if (one.hasAttribute('data-leaving')) one.removeAttribute('data-leaving');
      else {
        one.toggleAttribute('data-tucked', !old);
        one.setAttribute('data-placing', '');
        if (old) put(one, from!.x, from!.w, from!.h, from!.y);
        else besides(one, before[0] ? isBefore(one, before[0]) : false, from);
      }
    }
    // One look at all of them, and from there they set off.
    void root.offsetWidth;
    for (const one of came) one.removeAttribute('data-placing');

    for (const one of stage) {
      const isMain = one === stage[0];
      const isOpen = one === opened;
      one.dataset.role = isMain ? 'main' : 'side';
      // While it opens and closes its words stay in the middle, and else where the body starts.
      if (!isMain) one.removeAttribute('data-turning');
      else if (isOpen !== one.hasAttribute('data-open')) one.setAttribute('data-turning', '');
      one.toggleAttribute('data-open', isOpen);
      // A button that stands in what it opens says this for itself in no browser.
      if (faceOf(one, 'panel')) pillOf(one).ariaExpanded = String(isOpen);
      one.toggleAttribute('data-tucked', Boolean(opened) && !isOpen);
    }
    root.toggleAttribute('data-pair', stage.length > 1);
    measure();
    for (const one of gone) {
      const heir = heirOf(one);
      const next = heir ?? stage[0];
      const box = next && places.get(next);
      // It goes back in for as long as it takes to leave.
      if (!one.isConnected && root.isConnected) {
        ghosts.add(one);
        one.hidden = one.inert = true;
        root.append(one);
        observer.takeRecords();
        // It has to be seen as it was, or there is nothing that it can leave from.
        void one.offsetWidth;
      }
      // An alert that asks about it would keep the whole page closed, and nobody could see it.
      for (const dialog of one.querySelectorAll<HTMLDialogElement>('dialog:modal')) dialog.close();
      one.dataset.leaving = heir ? 'over' : 'under';
      if (heir) put(one, box!.x, box!.w, box!.h, box!.y);
      else besides(one, row.length > 1 && row[0] === one, box);
    }
    row = [...stage].sort((a, b) => (isBefore(a, b) ? -1 : 1));
    const shut = closes ?? bare;
    if (shut) {
      swap(() => {
        if (shut.popover && shut.matches(':popover-open')) shut.hidePopover();
        opened?.showPopover();
      });
      // One that has left the page says nothing about it.
      report();
    }
    if (isLost || (held && gone.some((one) => one.contains(held!)))) {
      isLost = false;
      const now = focusedIn(root) ?? doc.activeElement;
      // The page can have given the focus to something else already.
      if (!now || around(root).includes(now) || gone.some((one) => one.contains(now))) {
        const next = stop();
        if (next) next.focus({ preventScroll: true });
        else back.restoreLost();
      }
    }
    watch();
    const all = [...stage, ...gone];
    if (atOnce) void root.offsetWidth;
    root.removeAttribute('data-instant');
    together(
      all.flatMap((one) => one.getAnimations()),
      doc.timeline,
    );
    for (const one of all) void land(one);
  }

  /** On its way a body cuts off what does not fit yet. Who has left is gone when it stands still. */
  async function land(one: HTMLElement) {
    const runs = one.getAnimations();
    one.toggleAttribute('data-moving', runs.length > 0);
    await Promise.allSettled(runs.map(({ finished }) => finished));
    if (signal.aborted) return;
    // What the page has just done comes before what happens here.
    follow(observer.takeRecords());
    if (one.getAnimations().length) return land(one);
    for (const name of ['data-moving', 'data-heir']) one.removeAttribute(name);
    if (!one.hasAttribute('data-open')) one.removeAttribute('data-turning');
    if (one.hasAttribute('data-leaving')) clear(one);
  }
  function clear(one: HTMLElement) {
    for (const name of ['role', 'leaving', 'open', 'turning', 'tucked', 'heir', 'moving'])
      delete one.dataset[name];
    for (const name of ['x', 'w', 'h', 'y', 'p']) one.style.removeProperty('--_' + name);
    pillOf(one).ariaExpanded = null;
    if (!ghosts.delete(one)) return;
    one.remove();
    observer.takeRecords();
    one.hidden = one.inert = false;
  }

  // ---- Open and close. The browser closes it on a press outside, and when something else opens.
  /** One takes the panel over from another, and that is nothing to tell. */
  function swap(run: () => void) {
    isSwapping = true;
    run();
    isSwapping = false;
  }
  const isShut = () => Boolean(opened) && !opened!.matches(':popover-open');
  /** Safari says nothing when a dialog closes it, and no browser does when the page moves it. */
  function settle() {
    if (isShut()) turn(opened!, false);
    report();
  }
  function turn(one: HTMLElement, isOpen: boolean) {
    const [pill, panel] = [pillOf(one), faceOf(one, 'panel')!];
    const [old, next] = isOpen ? [pill, panel] : [panel, pill];
    const pairs: Pair[] = [];
    for (const name of byKey() || isStill(root) ? [] : Object.keys(inTimer)) {
      const [from, to] = [partOf(old, name), partOf(next, name)];
      const was = from && inkOf(from, name).getBoundingClientRect();
      if (!from || !to || !was?.width) continue;
      const clear = [from, to].map((node) => getComputedStyle(node).opacity);
      pairs.push({ name, from, to, was, clear });
    }
    for (const run of one.getAnimations({ subtree: true })) if (run.id === 'live') run.cancel();
    // A circle that is pressed speaks from now on.
    if (isOpen && one !== stage[0]) born.set(one, ++clock);
    opened = isOpen ? one : undefined;
    turned = one;
    arrange();
    if (!isOpen && focusedIn(panel)?.closest('[data-part="panel"]') === panel)
      pill.focus({ preventScroll: true });
    travel(one, pairs);
  }
  const report = trackOpen(root, {
    isOpen: () => Boolean(opened),
    show() {
      const one = asked && stage.includes(asked) ? asked : stage[0];
      asked = undefined;
      if (one && !opened && faceOf(one, 'panel')) one.showPopover();
    },
    hide: () => opened?.hidePopover(),
    signal,
    about: () => ({ target: turned }),
  });
  root.addEventListener(
    'beforetoggle',
    (event) => {
      const one = event.target as HTMLElement;
      if (isSwapping || !isOurs(one)) return;
      // The page can open one that has begun in this very moment.
      follow(observer.takeRecords());
      const isOpen = event.newState === 'open';
      if (isOpen && !onNow().includes(one)) return event.preventDefault();
      noteOutside(root, event);
      if (isOpen !== (one === opened)) turn(one, isOpen);
    },
    { capture: true, signal },
  );
  // The document does not hear what happens in a shadow root.
  for (const place of [root, doc])
    place.addEventListener('toggle', settle, { capture: true, signal });
  root.addEventListener(
    'click',
    (event) => {
      const pill = (event.target as Element).closest<HTMLElement>('[data-part="pill"]')!;
      const one = pill?.parentElement;
      if (!one || !isOurs(one) || !faceOf(one, 'panel')) return;
      // Safari does not focus a button that is pressed, and would not know where to go back to.
      pill.focus({ preventScroll: true });
      asked = one;
      if (!askOpen(root, one !== opened, 'trigger', { target: one })) return event.preventDefault();
      asked = undefined;
      if (!isShut()) return;
      // The browser would open it.
      event.preventDefault();
      settle();
    },
    { signal },
  );
  doc.addEventListener(
    'keydown',
    (event) => {
      if (!opened || !answersEscape(event, root, opened)) return;
      event.preventDefault();
      if (!askOpen(root, false, 'escape', { target: opened })) return;
      if (isShut()) settle();
      else opened.hidePopover();
    },
    { signal },
  );

  // ---- The focus. It can be in one that ends.
  const back = createFocusReturn(root, signal);
  let held: Element | undefined;
  /** The page has drawn anew what had the focus. */
  let isLost = false;
  root.addEventListener(
    'focusin',
    ({ target, relatedTarget }) => {
      held = target as Element;
      if (relatedTarget && !root.contains(relatedTarget as Node))
        back.remember(relatedTarget as Element);
    },
    { signal },
  );
  root.addEventListener(
    'focusout',
    () =>
      // Chrome says it just before it takes something out.
      queueMicrotask(() => {
        if (held?.isConnected && !root.contains(focusedIn(root))) held = undefined;
      }),
    { signal },
  );
  /** The first one that can be pressed. Others are a line to read. */
  const stop = () => stage.map(pillOf).find((pill) => pill.matches('button'));
  addStop(doc, { holder: root, target: stop }, signal);

  // ---- A button names one Timer. The others in its activity show the same time, and go along.
  let isPassing = false;
  root.addEventListener(
    'command',
    (event) => {
      const { target, command, source } = event as CommandEvent;
      const timer = target as HTMLElement;
      const one = timer.closest('[data-part="activity"]');
      if (isPassing || !one || timer.dataset.fui !== 'timer') return;
      isPassing = true;
      for (const other of one.querySelectorAll('[data-fui="timer"]'))
        if (other !== timer) other.dispatchEvent(new CommandEvent('command', { command, source }));
      isPassing = false;
    },
    { capture: true, signal },
  );

  /** Without a label, its name or its own words. A figure would be heard at every change. */
  const nameOf = (pill: HTMLElement) =>
    partOf(pill, 'label')?.textContent.trim() ??
    pill.ariaLabel ??
    Array.from(pill.childNodes as NodeListOf<HTMLElement>)
      .filter(({ dataset }) => !dataset?.part)
      .map(({ textContent }) => textContent)
      .join('')
      .trim();

  /*
    What matters is said, and only that: what an activity is called when it begins and when that
    changes, and that it has ended when nothing takes its place. Figures have a part of their own.
  */
  function tell() {
    const now = new Map(onNow().map((one) => [one, nameOf(pillOf(one))]));
    const before = said;
    said = now;
    if (!before) return;
    const news = Array.from(now).filter(
      ([one, name]) => name !== before.get(one) && (before.has(one) || !isRest(one)),
    );
    const over = Array.from(before).filter(([one]) => !now.has(one) && !isRest(one));
    for (const [, name] of news) if (name) speak(root, name);
    if (!news.length) for (const [, name] of over) speak(root, word(root, 'endedLabel', { name }));
  }

  function follow(records: MutationRecord[]) {
    if (!records.length) return;
    // The page wants one back that is still on its way out.
    for (const one of records.flatMap(({ addedNodes }) =>
      Array.from(addedNodes as NodeListOf<HTMLElement>),
    ))
      if (ghosts.delete(one)) one.hidden = one.inert = false;
    isLost ||= records.some(
      ({ target, removedNodes }) =>
        held &&
        Array.from(removedNodes).some((node) => node.contains(held!)) &&
        isOurs(target as Element),
    );
    // To move it in the page closes it, and nobody has asked for that.
    if (
      isShut() &&
      records.some(({ addedNodes }) => Array.from(addedNodes).includes(opened!)) &&
      onNow().includes(opened!) &&
      faceOf(opened!, 'panel')
    )
      swap(() => opened!.showPopover());
    if (
      records.some(({ type, target }) =>
        // An activity can get a panel later on.
        type === 'characterData' ? false : target === root || isOurs(target as Element),
      )
    )
      arrange();
    tell();
  }
  const observer = new win.MutationObserver(follow);
  // Longer words, another font, a larger window.
  const sizes = new win.ResizeObserver(() => {
    const was = isSeen;
    isSeen = isShown();
    // It comes back as it is, and does not grow out of nothing.
    if (!was && isSeen) return arrange(true);
    if (!isSeen) return;
    measure();
    for (const one of stage) void land(one);
  });
  const watched = new Set<Element>();
  /** Only what is new. To watch something again reports it again. */
  function watch() {
    const faces = stage.flatMap((one) => Array.from(one.children));
    for (const face of watched)
      if (!faces.includes(face)) {
        sizes.unobserve(face);
        watched.delete(face);
      }
    for (const face of faces)
      if (!watched.has(face)) {
        sizes.observe(face);
        watched.add(face);
      }
  }

  opened = activities().find((one) => one.matches(':popover-open'));
  root.setAttribute('data-ready', '');
  arrange(true);
  tell();
  observer.observe(root, {
    attributeFilter: ['hidden', 'data-rest'],
    childList: true,
    characterData: true,
    subtree: true,
  });
  sizes.observe(root);
  win.addEventListener('resize', () => measure(), { signal });
  const scrolled = () => opened && measure(true);
  doc.addEventListener('scroll', scrolled, { capture: true, passive: true, signal });
  return () => {
    life.abort();
    observer.disconnect();
    sizes.disconnect();
    if (opened?.matches(':popover-open')) opened.hidePopover();
    for (const one of [...activities(), ...ghosts]) clear(one);
    for (const name of ['data-ready', 'data-pair']) root.removeAttribute(name);
    for (const name of ['top', 'bottom', 'center']) root.style.removeProperty('--_' + name);
  };
}
