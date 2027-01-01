import { scrollersOf } from '../advanced-forms/flyout.js';
import { byKey, byPointer } from '../by-key.js';
import type { BehaviorList } from '../enhance.js';
import { curveOf, isStill, play, timeOf } from '../motion.js';

/*
  The bar at the bottom of a phone, floating. Its links are links, and the page or its router sets
  aria-current, as on every navbar. This adds what the styles cannot know: where the places are, which
  way the page scrolls, and where a menu beside it has to stand to grow out of its button.
*/

/** So many pixels of scrolling draw it together. */
const REACH = 88;
/** What is left of its size then. The same number is in the styles. */
const SMALL = 0.86;
/** What a finger needs, in pixels. A word gets what the other places leave it. */
const FINGER = 44;
/** A second tap of a hurried finger comes within this time, and means the button. */
const HURRY = 250;

const ACTIONS = ':scope > [data-part="actions"]';
const MENU = ACTIONS + ' > [data-fui="dropdown"] > [data-part="panel"]';

/** A page without the place in it, which for some routers is the page. */
const addressOf = (url: string) => url.replace(/#(?!\/).*/, '');
const clamp = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));

function enhanceFloating(nav: HTMLElement) {
  const links = nav.querySelector<HTMLElement>(':scope > [data-part="links"]')!;
  if (!links) return () => {};
  const doc = nav.ownerDocument;
  const win = doc.defaultView!;
  // A page can add it later, or take it away.
  const actionsOf = () => nav.querySelector<HTMLElement>(ACTIONS);
  const life = new AbortController();
  const { signal } = life;
  const capture = { capture: true, signal };
  const style = win.getComputedStyle(nav);
  const places = () =>
    (Array.from(links.children) as HTMLElement[]).filter((place) => !place.hidden);
  const current = () => links.querySelector<HTMLElement>(':scope > [aria-current="page"]');
  const paint = (node: HTMLElement, values: Record<string, number>) => {
    for (const [name, value] of Object.entries(values))
      node.style.setProperty('--_' + name, value + 'px');
  };
  /** Runs without any transition, also none that would begin in the next frame. */
  function atOnce(run: () => void) {
    const was = nav.hasAttribute('data-instant');
    nav.setAttribute('data-instant', '');
    run();
    nav.getBoundingClientRect();
    nav.toggleAttribute('data-instant', was);
  }

  // ---- Sizes. Worked out and not read from the links, which may be on their way.
  function measure() {
    const all = places();
    nav.style.setProperty('--_places', String(all.length));
    const wide = links.offsetWidth;
    if (!wide) return;
    const now = current();
    const at = now ? all.indexOf(now) : 0;
    const { paddingLeft, columnGap } = win.getComputedStyle(links);
    const inset = parseFloat(paddingLeft);
    const between = parseFloat(columnGap) || 0;
    const room = wide - 2 * inset - (all.length - 1) * between;
    let each = room / all.length;
    let chosen = each;
    nav.removeAttribute('data-narrow');
    nav.removeAttribute('data-cut');
    if (nav.dataset.labels === 'current' && now) {
      const range = doc.createRange();
      const label = now.querySelector('[data-part="label"]');
      if (label) range.selectNodeContents(label);
      const scale = links.getBoundingClientRect().width / wide;
      const word = Math.ceil(range.getBoundingClientRect().width / scale);
      paint(links, { word });
      // The icon, its word and the air around both, as the styles say.
      const whole = parseFloat(win.getComputedStyle(now).maxWidth);
      chosen = Math.min(whole, room - (all.length - 1) * FINGER);
      // The first letters of a word are no help.
      if (chosen < whole - word / 2) {
        nav.setAttribute('data-narrow', '');
        chosen = each;
      } else {
        nav.toggleAttribute('data-cut', chosen < whole);
        each = (room - chosen) / (all.length - 1 || 1);
      }
    }
    const isRtl = style.direction === 'rtl';
    const side = isRtl ? -1 : 1;
    const start = inset + at * (each + between);
    const left = isRtl ? wide - start - chosen : start;
    const right = wide - left - chosen;
    const from = left + chosen / 2;
    // Drawn together, the chosen place and the buttons stand in the middle, side by side.
    const bar = links.offsetLeft;
    const actions = actionsOf();
    const own = actions?.offsetWidth ?? 0;
    const beside = actions?.offsetLeft ?? 0;
    const apart = own && (isRtl ? bar - beside - own : beside - bar - wide);
    const middle = bar + (wide + side * (apart + own)) / 2;
    const small = (chosen + 2 * inset) * SMALL;
    const total = small + apart + own * SMALL;
    paint(nav, {
      top: links.offsetTop,
      left: bar,
      wide,
      tall: links.offsetHeight,
      'cut-left': left - inset,
      'cut-right': right - inset,
      'mark-left': left,
      'mark-wide': now ? chosen : 0,
      each,
      chosen,
      from,
      go: middle - (side * (total - small)) / 2 - bar - from,
    });
    for (const [i, place] of all.entries())
      paint(place, { in: (i < at ? side : -side) * (Math.abs(i - at) - 0.5) * (each + between) });
    if (!actions || !own) return;
    paint(actions, {
      from: own / 2,
      go: middle + (side * (total - own * SMALL)) / 2 - beside - own / 2,
      // The end of the bar is scaled and cut, so it moves on a slight curve. This keeps the gap.
      bend: side * (1 - SMALL) * ((isRtl ? left : right) - inset),
    });
    place(actions);
  }
  /** For a menu in the top layer, which has no place in the bar any more. */
  function place(actions = actionsOf()) {
    if (!actions) return;
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = actions;
    const { left, top } = nav.getBoundingClientRect();
    const { clientWidth, clientHeight } = doc.documentElement;
    paint(nav, {
      end:
        style.direction === 'rtl'
          ? left + offsetLeft
          : clientWidth - left - offsetLeft - offsetWidth,
      bottom: clientHeight - top - offsetTop - offsetHeight,
    });
  }

  // ---- The page goes down and the bar draws itself together. It follows, and comes to rest.
  let box: Element | undefined;
  /** Nothing, until somebody has scrolled there. */
  let last: number | undefined;
  let goal = 0;
  let isDown = true;
  /** Near the top and the end of the page there is no room to be small. */
  let room = 0;
  let resting: number | undefined;

  function settle(to: number, instant = byKey()) {
    win.clearTimeout(resting);
    nav.removeAttribute('data-scrolls');
    nav.toggleAttribute('data-instant', instant);
    goal = to;
    nav.style.setProperty('--_navbar-shut', String(to));
    nav.toggleAttribute('data-shut', to === 1);
  }
  const restSoon = (time: number) => {
    win.clearTimeout(resting);
    resting = win.setTimeout(
      () => settle(room < 1 ? 0 : Number(goal > (isDown ? 0.25 : 0.75)), false),
      time,
    );
  };
  const isOpen = () => Boolean(nav.querySelector(MENU + ':popover-open'));
  function follow() {
    const { scrollTop, scrollHeight, clientHeight } = box!;
    const end = scrollHeight - clientHeight;
    // Safari goes past both ends and springs back.
    const y = clamp(scrollTop, 0, end);
    const by = y - (last ?? y);
    last = y;
    if (!by || isOpen() || !current() || isStill(nav)) return;
    // Who is there with the keyboard has to see where.
    if (nav.querySelector(':focus-visible')) return;
    const now = nav.hasAttribute('data-scrolls')
      ? goal
      : Number(style.getPropertyValue('--_navbar-shut'));
    room = clamp(Math.min(y, end - y) / REACH, 0, 1);
    // No hand scrolls that far at once. A page that is sent to its top or its end has the whole bar.
    if (Math.abs(by) > clientHeight / 2) return room < 1 && settle(0);
    isDown = by > 0;
    goal = clamp(now + by / REACH, 0, room);
    nav.removeAttribute('data-instant');
    nav.setAttribute('data-scrolls', '');
    nav.style.setProperty('--_navbar-shut', goal.toFixed(3));
    restSoon('onscrollend' in win ? 600 : 140);
  }
  const isMine = ({ target }: Event) =>
    target === box || (target === doc && box === doc.scrollingElement);
  // A document hears nothing of what scrolls in a shadow root.
  for (const root of new Set([doc, nav.getRootNode()])) {
    root.addEventListener(
      'scroll',
      (event) => {
        if (isOpen()) place();
        if (isMine(event)) follow();
      },
      { ...capture, passive: true },
    );
    root.addEventListener(
      'scrollend',
      // A wheel ends after every notch, and there may be more to come.
      (event) => isMine(event) && nav.hasAttribute('data-scrolls') && restSoon(90),
      capture,
    );
  }

  // ---- From place to place.
  /** Whether it leads to a place further down in this page. The browser goes there by itself. */
  function isFurtherDown(link: HTMLAnchorElement) {
    const there = doc.getElementById(link.getAttribute('href')!.split('#')[1] ?? '');
    if (!there?.getClientRects().length) return false;
    const from = box === doc.scrollingElement ? 0 : box!.getBoundingClientRect().top;
    return there.getBoundingClientRect().top - from + box!.scrollTop > box!.clientHeight;
  }
  links.addEventListener(
    'click',
    (event) => {
      // Who presses here is done with scrolling.
      nav.removeAttribute('data-scrolls');
      const link = current()?.closest<HTMLAnchorElement>('a[href]');
      if (!link?.contains(event.target as Node) || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (goal > 0.5) {
        // Drawn together, the chosen place brings the others back and does nothing else.
        event.preventDefault();
        event.stopImmediatePropagation();
        settle(0);
      } else if (addressOf(link.href) === addressOf(doc.URL) && !isFurtherDown(link)) {
        event.preventDefault();
        box!.scrollTo({ top: 0, behavior: byKey() || isStill(nav) ? 'instant' : 'smooth' });
      }
    },
    capture,
  );
  // Who comes with the keyboard finds the whole bar.
  nav.addEventListener(
    'focusin',
    ({ target }) => {
      if (goal && (target as Element).matches(':focus-visible')) settle(0);
    },
    { signal },
  );
  const chosen = new win.MutationObserver((all) => {
    // A key, the page itself: only what a hand has pressed is seen on its way.
    nav.toggleAttribute('data-instant', !byPointer());
    measure();
    if (all.every(({ attributeName }) => attributeName !== 'aria-current')) return;
    // A page can mark its places as they come by. The hand goes on scrolling, and so does the bar.
    if (nav.hasAttribute('data-scrolls')) return;
    // Another page stands somewhere else. Nobody has scrolled there.
    last = undefined;
    settle(0, !byPointer());
  });
  const attributeFilter = ['aria-current', 'data-labels', 'hidden'];
  chosen.observe(nav, { attributeFilter, childList: true });
  // In another language a word has another width.
  chosen.observe(links, { attributeFilter, childList: true, characterData: true, subtree: true });

  // ---- A menu beside it, which grows out of its button.
  let moves: Animation[] = [];
  function land(menu: HTMLElement) {
    for (const move of moves) move.cancel();
    moves = [];
    menu.removeAttribute('data-moving');
  }
  function grow(menu: HTMLElement, opens: boolean) {
    const wasMoving = menu.hasAttribute('data-moving');
    const now = [menu.offsetWidth, menu.offsetHeight];
    land(menu);
    const look = win.getComputedStyle(menu);
    const button = actionsOf()!.offsetHeight;
    // From where it is, also if it was on its way back.
    const from = opens && !wasMoving ? [button, button] : now;
    const to = opens ? [menu.offsetWidth, menu.offsetHeight] : [button, button];
    const round = win.getComputedStyle(menu.previousElementSibling ?? menu).borderRadius;
    const corner = look.borderRadius;
    const ease = curveOf(look, 'ease-settle');
    const time = timeOf(look.transitionDuration, opens ? 1 : 2);
    const rows = Array.from(menu.children).reverse() as HTMLElement[];
    // The words keep their lines, and the rows stand on the edge that stays.
    paint(menu, { rows: Math.max(0, ...rows.map((row) => row.offsetWidth)) });
    menu.setAttribute('data-moving', '');
    const shape = {
      inlineSize: [from[0] + 'px', to[0] + 'px'],
      blockSize: [from[1] + 'px', to[1] + 'px'],
      borderRadius: opens ? [round, corner] : [corner, round],
    };
    // Held at its end until the styles have it back.
    const move = play(menu, shape, time, ease, { fill: 'both' });
    moves = [move];
    move.onfinish = () => {
      menu.removeAttribute('data-moving');
      move.cancel();
    };
    if (!opens) return;
    for (const [at, row] of rows.entries()) {
      const frames = { opacity: [0, 1], translate: ['0 0.5rem', '0 0'] };
      moves.push(play(row, frames, time, ease, { delay: 40 + Math.min(at, 3) * 30 }));
    }
  }
  let opened = -HURRY;
  nav.addEventListener(
    'beforetoggle',
    (event) => {
      const menu = event.target as HTMLElement;
      if (menu !== nav.querySelector(MENU)) return;
      const opens = (event as ToggleEvent).newState === 'open';
      if (opens) {
        opened = event.timeStamp;
        place();
      }
      settle(opens ? 0 : goal);
      if (byKey() || isStill(nav)) return land(menu);
      // Before the first frame, but not before there is something to measure.
      if (opens) win.requestAnimationFrame(() => isOpen() && grow(menu, true));
      else grow(menu, false);
    },
    capture,
  );
  nav.addEventListener(
    'click',
    (event) => {
      if (event.timeStamp - opened > HURRY || !event.detail || !isOpen()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    capture,
  );

  /** What the page has written there stays. */
  let padded: HTMLElement | undefined;
  const begin = () =>
    atOnce(() => {
      // In a box that is fixed to the window it is the page that goes by under it.
      box = scrollersOf(nav)[0] ?? doc.scrollingElement!;
      nav.dataset.ready = '';
      measure();
      // What gets the focus further down comes up to above the bar.
      const page = box as HTMLElement;
      const look = win.getComputedStyle(page);
      if (page === padded || look.scrollPaddingBottom === 'auto') {
        padded = page;
        page.style.scrollPaddingBottom = nav.offsetHeight - links.offsetTop + 'px';
      }
      // The bar itself is in that room, and the page would go on with every key in it.
      paint(nav, { room: parseFloat(look.scrollPaddingBottom) || 0 });
    });
  const sizes = new win.ResizeObserver(begin);
  for (const node of [nav, links]) sizes.observe(node);
  win.addEventListener('resize', () => place(), { signal });
  // Words have another width in the font of the page.
  void doc.fonts?.ready.then(() => signal.aborted || begin());
  begin();
  return () => {
    life.abort();
    chosen.disconnect();
    sizes.disconnect();
    win.clearTimeout(resting);
    for (const move of moves) move.cancel();
    for (const name of ['ready', 'instant', 'scrolls', 'shut', 'narrow', 'cut'])
      delete nav.dataset[name];
    nav.style.removeProperty('--_navbar-shut');
    padded?.style.removeProperty('scroll-padding-bottom');
  };
}

export const floatingNavbarBehaviors: BehaviorList = [
  ['[data-fui="navbar"][data-placement="bottom"][data-appearance="floating"]', enhanceFloating],
];
