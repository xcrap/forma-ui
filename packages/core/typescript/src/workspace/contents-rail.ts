import { byKey, followInput } from '../by-key.js';
import { composing } from '../composing.js';
import { made } from '../enhance.js';
import { around, focusedIn } from '../focus.js';
import { isLate } from '../late.js';
import { curveOf, play, timeOf } from '../motion.js';
import { part } from '../part.js';
import { sway, type Reed } from '../sway.js';
import { word } from '../words.js';

/*
  The contents of a long text, as a line for each heading. The links are those of the page, or are
  made from its headings. The page scrolls as always, and a link goes where the browser says. This
  only makes the way there visible. A scroll writes to the two lines that change, and not to the
  rail: with sixty headings that would be most of a frame.
*/

/** So far below the upper edge somebody reads, in pixels, or below where a link leads to. */
const LINE = 96;
const BELOW = 24;
/** Over this way one heading hands over to the next. */
const TURN = 72;
/** So far apart they are at least. */
const NEXT = 8;
/** What scrolls is as narrow as a phone, in rem. The styles have the same for the list. */
const SMALL = 36;
/** From how far the lines feel the pointer, and how many pixels of them do to each side of it. */
const NEAR = 112;
const SPREAD = 44;
/** What the lines and the list need of the room beside the text, the lines in rem. */
const LINES = 3;
const LEAST = 176;
const AIR = 12;

interface Row extends Reed {
  node: HTMLAnchorElement;
  head?: HTMLElement;
  /** How far the page has scrolled when its text is being read. */
  mark: number;
  /** How much of its line is lit, up to 1. */
  on?: number;
}

/** What a heading says, without the sign of a link to itself. */
function textOf(head: HTMLElement) {
  const copy = head.cloneNode(true) as HTMLElement;
  for (const sign of copy.querySelectorAll('[aria-hidden="true"], button')) sign.remove();
  return copy.textContent.trim().replace(/\s+/g, ' ');
}

const levelOf = (head: Element) =>
  Number(head.getAttribute('aria-level') ?? /^h(\d)$/.exec(head.localName)?.[1] ?? 2);

/** The name in an address, as an id has it. */
function plain(hash: string) {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return hash.slice(1);
  }
}

/** What scrolls around an element. The page itself is the root of its document. */
function scrollerOf(node: Element, doc: Document) {
  const page = doc.scrollingElement ?? doc.documentElement;
  const box = around(node.parentElement).find(
    (box) =>
      box !== doc.body &&
      box !== doc.documentElement &&
      /auto|scroll/.test(getComputedStyle(box).overflowY),
  );
  return (box ?? page) as HTMLElement;
}

let count = 0;
/** Headings that have had a name from here. The address has led to them once. */
const met = new WeakSet<Element>();

export function enhanceContentsRail(root: HTMLElement) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const tree = root.getRootNode() as Document | ShadowRoot;
  const life = new AbortController();
  const { signal } = life;
  const style = getComputedStyle(root);
  const painted = new Set<string>();
  const paint = (name: string, value: string | number) => {
    painted.add(name);
    root.style.setProperty(name, String(value));
  };
  const clean = (node: HTMLElement, names: Iterable<string>) => {
    for (const name of names) node.style.removeProperty(name);
    if (!node.style.length) node.removeAttribute('style');
  };
  const written = root.querySelector<HTMLElement>(':scope > ol:not([data-made])');
  const list = written ?? root.appendChild(made(doc.createElement('ol')));

  // ---- The button of a phone: where one is, and how far.
  const here = part(doc, 'span', 'here');
  const pill = part(doc, 'button', 'pill');
  pill.type = 'button';
  pill.ariaExpanded = 'false';
  const shape = (tag: string, looks: Record<string, string | number>) => {
    const node = doc.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(looks)) node.setAttribute(name, String(value));
    return node;
  };
  const ring = shape('svg', { 'data-part': 'ring', viewBox: '0 0 18 18', 'aria-hidden': 'true' });
  const circle = { cx: 9, cy: 9, r: 7, pathLength: 100 };
  const done = shape('circle', circle) as SVGElement;
  ring.append(shape('circle', circle), done);
  pill.append(ring, here);
  // Before the list, so Tab goes on from it into the list that it opens.
  root.prepend(made(pill));
  const hadLabel = root.hasAttribute('aria-label') || root.hasAttribute('aria-labelledby');
  if (!hadLabel) root.ariaLabel = word(root, 'label');
  const own = 'fui-contents-' + ++count;
  const hadId = Boolean(root.id);
  root.id ||= own;
  here.id = own + '-here';
  const title = root.getAttribute('aria-labelledby') ?? root.id;
  pill.setAttribute('aria-labelledby', title + ' ' + here.id);
  // The styles say how long an answer and a fade take.
  const pace = getComputedStyle(pill);
  const time = (at: 0 | 1) => (byKey() ? 0 : timeOf(pace.transitionDuration, at));

  // ---- The rows, and the heading of each.
  let rows: Row[] = [];
  /** Those that lead to something on this page. */
  let known: (Row & { head: HTMLElement })[] = [];
  let scroller = doc.documentElement;
  let isPage = true;
  const named = new Set<Element>();
  const article = () => {
    const { article } = root.dataset;
    return article ? tree.getElementById(article) : undefined;
  };

  function nameOf(head: HTMLElement) {
    if (!head.id) {
      const words = textOf(head)
        .toLowerCase()
        .match(/[\p{L}\p{M}\p{N}]+/gu) ?? ['section'];
      const name = words.join('-');
      let id = name;
      for (let n = 2; tree.getElementById(id); n++) id = name + '-' + n;
      head.id = id;
      named.add(head);
    }
    return '#' + encodeURIComponent(head.id);
  }
  let outline = '';
  /** Writes the list from the headings that can be seen. One that only got other words stays. */
  function write() {
    let again: HTMLElement | undefined;
    const pattern = root.dataset.headings || 'h1, h2, h3';
    const heads = Array.from(article()?.querySelectorAll<HTMLElement>(pattern) ?? [], (head) => ({
      head,
      level: Math.max(2, levelOf(head)),
      text: textOf(head),
    })).filter(({ head, text }) => text && head.getClientRects().length && !isLate(head));
    const links = heads.map(({ head }) => nameOf(head));
    const next = heads.map(({ level }, i) => level + links[i]).join();
    if (next !== outline) {
      outline = next;
      // Somebody can be in the list while the text still grows.
      const focused = focusedIn(root);
      const held = focused && list.contains(focused) && focused.getAttribute('href');
      list.replaceChildren();
      const open = [{ list, level: heads[0]?.level ?? 2 }];
      heads.forEach(({ level }, i) => {
        while (open.length > 1 && open.at(-1)!.level > level) open.pop();
        const last = open.at(-1)!.list.lastElementChild;
        if (last && level > open.at(-1)!.level)
          open.push({ list: last.appendChild(doc.createElement('ol')), level });
        const row = open.at(-1)!.list.appendChild(doc.createElement('li'));
        row.appendChild(doc.createElement('a')).href = links[i];
      });
      again = held ? list.querySelectorAll('a')[links.indexOf(held)] : undefined;
    }
    list.querySelectorAll('a').forEach((node, i) => {
      if (node.textContent !== heads[i].text) node.textContent = heads[i].text;
    });
    again?.focus({ preventScroll: true });
  }
  const isHere = (link: HTMLAnchorElement) =>
    link.getAttribute('href')?.startsWith('#') ||
    link.href.split('#')[0] === win.location.href.split('#')[0];
  /** Finds the rows again. Says whether there are others than before. */
  function read() {
    if (!written) write();
    const next = Array.from(list.querySelectorAll('a'), (node): Row => {
      const head = (isHere(node) && tree.getElementById(plain(node.hash))) || undefined;
      return { node, head: head?.getClientRects().length ? head : undefined, mark: 0 };
    });
    const isSame =
      next.length === rows.length &&
      next.every(({ node, head }, i) => node === rows[i].node && head === rows[i].head);
    if (isSame) return false;
    for (const { node } of rows) release(node);
    rows = next;
    known = rows.filter((row): row is (typeof known)[number] => !!row.head);
    rows.forEach(({ node }, i) => node.style.setProperty('--_i', String(i)));
    paint('--_count', rows.length);
    current = rest = undefined;
    return true;
  }
  const release = (node: HTMLElement) => {
    clean(node, ['--_i', '--_on', '--_grow']);
    node.removeAttribute('aria-current');
  };

  // ---- Where one is.
  let mode = '';
  let last = 0;
  let current: Row | undefined;
  let seen = 0;
  let strip = 0;
  /** The heading one is on the way to. Those in between do not call. */
  let goal: Row | undefined;
  /** Where a link has led. Its line stays lit there, also where several headings are in sight. */
  let rest: { row: Row; top: number } | undefined;

  function measure() {
    const box = scrollerOf(known[0]?.head ?? article() ?? root, doc);
    if (box !== scroller || !listening) listen(box);
    root.toggleAttribute('data-ready', rows.length > 0);
    const { clientWidth, clientHeight, scrollHeight, scrollTop } = scroller;
    const rem = parseFloat(getComputedStyle(doc.documentElement).fontSize);
    const isSmall = clientWidth < SMALL * rem;
    strip = LINES * rem;
    const isPill = isSmall || sides().room < strip + AIR;
    mode = style.getPropertyValue('--_list').trim() ? 'list' : isPill ? 'pill' : 'lines';
    root.dataset.mode = mode;
    const above = parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0;
    const edge = isPage ? 0 : scroller.getBoundingClientRect().top + scroller.clientTop;
    paint('--_view', clientHeight - above + 'px');
    paint('--_head', above + 'px');
    paint('--_foot', isPage ? '100dvh' : '100%');
    // A page that fits can still be a fraction too high.
    last = scrollHeight - clientHeight;
    if (last < 2) last = 0;
    for (const row of known) {
      const margin = parseFloat(getComputedStyle(row.head).scrollMarginTop) || 0;
      const line = Math.max(LINE, above + margin + BELOW);
      row.mark = row.head.getBoundingClientRect().top - edge + scrollTop - line;
    }
    if (known[0]) known[0].mark = 0;
    // One right below a title has its turn after it, or the line of the title would never be lit.
    known.forEach((row, i) => i && (row.mark = Math.max(row.mark, known[i - 1].mark + NEXT)));
    // What can never get up to the line has its turn in what is left of the way, if there is any.
    const late = known.findIndex(({ mark }) => mark > last - 1);
    if (late > 0) {
      const from = Math.max(0, known[late - 1].mark);
      const share = (last - from) / (known.length - late);
      known.slice(late).forEach((row, i) => (row.mark = from + share * (i + 1) || Infinity));
    }
    list.toggleAttribute('data-long', list.scrollHeight > list.clientHeight + 1);
    fit();
    follow();
  }

  /** While one heading hands over to the next, both lines share the light. */
  function light(now: number, index: number) {
    const one = known[index];
    const next = known[index + 1];
    const from = next && Math.max(one.mark, next.mark - TURN);
    const share = next && !rest ? Math.max(0, now - from) / (next.mark - from || 1) : 0;
    for (const row of rows) {
      const on = Math.round((row === one ? 1 - share : row === next ? share : 0) * 100) / 100;
      if (on !== (row.on ?? 0)) row.node.style.setProperty('--_on', String((row.on = on)));
    }
  }
  function follow() {
    const now = (seen = scroller.scrollTop);
    if (rest && Math.abs(rest.top - now) > 1) rest = undefined;
    const index = Math.max(
      0,
      known.findLastIndex((row) => (rest ? row === rest.row : row.mark <= now + 1)),
    );
    if (!known.length) return;
    light(now, index);
    // The ring of a phone is as full as the page is read.
    if (mode === 'pill') done.style.strokeDasharray = Math.min(1, now / (last || 1)) * 100 + ' 200';
    const next = goal ?? known[index];
    if (next === current) return;
    const isFirst = !current;
    if (!isFirst) followInput(root);
    current?.node.removeAttribute('aria-current');
    next.node.setAttribute('aria-current', 'location');
    current = next;
    here.textContent = next.node.textContent.trim();
    if (mode === 'pill') {
      fitPill();
      if (!isFirst) play(here, { opacity: [0.3, 1] }, time(1), 'ease');
    }
    // The list goes along, unless a hand is in it.
    const { offsetTop, offsetHeight } = next.node;
    const { scrollTop, clientHeight } = list;
    const isSeen =
      offsetTop - offsetHeight >= scrollTop &&
      offsetTop + 2 * offsetHeight <= scrollTop + clientHeight;
    if (!isSeen && (isOpen || mode === 'list') && !list.matches(':hover'))
      toMiddle(next.node, isFirst || !time(0) ? 'instant' : 'smooth');
  }
  function toMiddle(node: HTMLElement, behavior: ScrollBehavior = 'instant', y?: number) {
    const middle = y === undefined ? list.clientHeight / 2 : y - list.getBoundingClientRect().top;
    list.scrollTo({ top: node.offsetTop + node.offsetHeight / 2 - middle, behavior });
  }

  // ---- The room around it.
  const fitPill = () => paint('--_pill', pill.offsetWidth + 'px');
  /** The edges on the side of the lines, measured outwards, so both sides are one. */
  function sides() {
    const isRight = (root.dataset.placement === 'start') === (style.direction === 'rtl');
    const edgeOf = ({ left, right }: DOMRect) => (isRight ? right : -left);
    const view = isPage
      ? isRight
        ? scroller.clientWidth
        : 0
      : edgeOf(scroller.getBoundingClientRect());
    const text = Math.max(...known.map(({ head }) => edgeOf(head.getBoundingClientRect())));
    return { view, text, room: view - text, stands: edgeOf(root.getBoundingClientRect()) };
  }
  /**
   * The list covers what somebody reads only when there is no other room. The lines stand at the edge
   * of what the nav is in, or beside the text if that is all there is.
   */
  function fit() {
    if (mode === 'pill') {
      paint('--_tall', list.offsetHeight + 'px');
      return fitPill();
    }
    if (mode === 'list' || !known.length) return;
    const { view, text, stands } = sides();
    let edge = stands;
    // Not over the text if there is room beside it, and never at the very edge of what scrolls.
    if (edge - text < strip) edge = Math.max(stands, text + 2 * AIR + strip);
    edge = Math.min(edge, view - AIR);
    paint('--_fit', '100vw');
    const inside = edge - text - AIR;
    const outside = view - edge + strip - AIR;
    const wide = list.offsetWidth;
    const isOut = inside < wide && outside > inside && outside >= Math.min(wide, LEAST);
    const room = isOut ? outside : inside;
    if (room < wide && room >= LEAST) paint('--_fit', room + 'px');
    paint('--_shift', edge - stands + 'px');
    root.toggleAttribute('data-out', isOut);
    paint('--_wide', list.offsetWidth + 'px');
  }

  // ---- The lines feel the pointer.
  let pointer: number | undefined;
  /** At which row a height is, with parts of rows. */
  function rowAt(y: number) {
    const [first, second] = rows.slice(0, 2).map(({ node }) => node.getBoundingClientRect());
    const pitch = second ? second.top - first.top : first.height;
    return { at: (y - first.top - first.height / 2) / pitch, pitch };
  }
  function feel(event?: PointerEvent) {
    pointer = undefined;
    // After a system menu or a drag nobody has told of the release.
    if (event && !event.buttons) isBack();
    if (!rows.length || mode === 'pill') return;
    const isWide = isOpen || mode === 'list';
    const isInside = !!event?.composedPath().includes(root);
    if (!event || event.pointerType === 'touch' || (isWide && !isInside)) return sway(rows);
    const { clientX: x, clientY: y } = event;
    const { left, right } = rows[0].node.getBoundingClientRect();
    const isRight = style.getPropertyValue('--_way').trim() === '1';
    const away = isRight
      ? Math.max(right - strip - x, x - right, 0)
      : Math.max(left - x, x - left - strip, 0);
    const { at, pitch } = rowAt(y);
    // Folded, the lines feel it from afar. In the open list only its neighbors do.
    const spread = isWide ? 1.7 : SPREAD / pitch;
    const beyond = Math.max(-at, at - rows.length + 1, 0) / spread;
    const near = isInside ? 1 : 1 - (away / NEAR) ** 1.5;
    if (isInside) pointer = y;
    sway(rows, at, time(0) && Math.max(0, near) * Math.max(0, 1 - beyond), spread);
  }

  // ---- It opens and folds.
  let isOpen = false;
  let timer: ReturnType<typeof setTimeout>;
  function show(open: boolean) {
    clearTimeout(timer);
    if (open === isOpen || mode === 'list' || !rows.length) return;
    isOpen = open;
    // One that is still folding keeps its place.
    if (open && list.hasAttribute('data-long') && !rows[0].node.getAnimations().length) {
      root.setAttribute('data-instant', '');
      // What the pointer is at stays under it. By a key it is the link that has the focus.
      const held = byKey() ? rows.find(({ node }) => node === focusedIn(root)) : undefined;
      const near = pointer === undefined ? undefined : nearest(pointer);
      if (held || !near) toMiddle((held ?? current ?? rows[0]).node);
      else toMiddle(near.node, 'instant', pointer);
      paint('--_seen', list.scrollTop + 'px');
      // The lines stay where they are, and set out from there.
      void getComputedStyle(rows[0].node).transform;
    }
    followInput(root);
    // So much the folded lines have to come down.
    paint('--_seen', list.scrollTop + 'px');
    root.toggleAttribute('data-open', open);
    pill.ariaExpanded = String(open);
  }
  const nearest = (y: number) =>
    rows[Math.min(rows.length - 1, Math.max(0, Math.round(rowAt(y).at)))];
  const later = (open: boolean, wait: number) => {
    clearTimeout(timer);
    timer = setTimeout(show, wait, open);
  };
  const byHand = ({ pointerType }: PointerEvent) => pointerType !== 'touch' && mode === 'lines';
  root.addEventListener('pointerenter', (event) => byHand(event) && later(true, 70), { signal });
  root.addEventListener(
    'pointerleave',
    (event) => {
      if (byHand(event) && !list.querySelector(':focus-visible')) later(false, 180);
    },
    { signal },
  );
  root.addEventListener(
    'focusin',
    ({ target }) => {
      if (mode === 'lines' && (target as Element).matches(':focus-visible')) show(true);
    },
    { signal },
  );
  root.addEventListener(
    'focusout',
    ({ relatedTarget }) => {
      if (!relatedTarget || root.contains(relatedTarget as Node)) return;
      if (mode === 'pill' || !root.matches(':hover')) show(false);
    },
    { signal },
  );
  pill.addEventListener('click', () => show(!isOpen));
  doc.addEventListener(
    'pointerdown',
    (event) => {
      if (event.composedPath().includes(root)) return;
      // Who selects text goes past the end of a line, and does not mean what stands there.
      if (event.pointerType !== 'touch') root.setAttribute('data-away', '');
      show(false);
    },
    { signal, capture: true },
  );
  const isBack = () => root.removeAttribute('data-away');
  doc.addEventListener('pointerup', isBack, { signal, capture: true });
  doc.addEventListener(
    'keydown',
    (event) => {
      if (!isOpen || event.key !== 'Escape' || composing(event)) return;
      event.preventDefault();
      const held = focusedIn(root);
      if (mode === 'pill') pill.focus({ preventScroll: true });
      // A folded link cannot be seen, so the keys go back to the text.
      else if (held && list.contains(held) && current?.head) focusOn(current.head);
      show(false);
    },
    { signal, capture: true },
  );
  function focusOn(head: HTMLElement) {
    if (!head.hasAttribute('tabindex')) {
      head.tabIndex = -1;
      head.addEventListener('blur', () => head.removeAttribute('tabindex'), { once: true });
    }
    head.focus({ preventScroll: true });
  }

  // ---- It goes to a heading.
  let pressed = '';
  root.addEventListener('pointerdown', ({ pointerType }) => (pressed = pointerType), { signal });
  root.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element;
      if (pill.contains(target) || event.defaultPrevented || event.button) return;
      let node = target.closest('a');
      // While the list opens its rows still lie on one another, and the browser takes the upper one.
      const isMoving = node
        ?.getAnimations()
        .some((one) => (one as CSSTransition).transitionProperty === 'transform');
      const near = isMoving && event.detail ? nearest(event.clientY).node : node;
      if (near && near !== node) {
        event.preventDefault();
        near.dispatchEvent(new win.MouseEvent('click', event));
        return;
      }
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      // Safari does not say with a click what has pressed.
      const isTouch = !byKey() && pressed === 'touch';
      // A finger opens the folded lines first. A mouse can be faster than the list.
      if (!node && mode === 'lines' && !isOpen && isTouch) return show(true);
      if (!node && mode === 'lines') node = nearest(event.clientY)?.node;
      const row = known.find((row) => row.node === node);
      if (!row) return;
      event.preventDefault();
      go(row, isTouch);
    },
    { signal },
  );

  const jump = (top: number, box: Element = scroller) => box.scrollTo({ top, behavior: 'instant' });
  // The browser keeps the place of a page for the way back, but not that of a box in it.
  const places = new Map<string, number>();
  const entryOf = () => win.navigation?.currentEntry?.key ?? win.location.href;
  let entry = entryOf();
  win.addEventListener(
    'popstate',
    () => {
      const next = entryOf();
      if (next === entry) return;
      // Safari has already gone to the heading of the address.
      places.set(entry, seen);
      trip?.abort();
      rest = undefined;
      const place = places.get((entry = next));
      if (!isPage && place !== undefined) jump(place);
      follow();
    },
    { signal },
  );

  function go(row: (typeof known)[number], isTouch: boolean) {
    trip?.abort();
    const wasKey = byKey();
    const from = scroller.scrollTop;
    const boxes = [...around(scroller)];
    // In a frame the browser moves the page around it too.
    for (let out = win.frameElement; out; out = out.ownerDocument.defaultView!.frameElement)
      boxes.push(...around(out));
    const stood = (boxes as HTMLElement[]).map((box) => {
      const { scrollBehavior } = box.style;
      return { box, top: box.scrollTop, scrollBehavior };
    });
    // The browser goes there first, so the address, the way back, :target and where the next Tab
    // starts are its own. Nobody sees it, because all of it is put back before the next picture.
    for (const { box } of stood) box.style.scrollBehavior = 'auto';
    const leaving = entry;
    win.location.assign(win.location.href.split('#')[0] + row.node.hash);
    // Only now, because Safari sends its popstate while it goes.
    places.set(leaving, from);
    entry = entryOf();
    // It does not look for a heading in a shadow root.
    if (tree !== doc) row.head.scrollIntoView();
    let to = scroller.scrollTop;
    for (const { box, top, scrollBehavior } of stood) {
      if (box.scrollTop !== top) jump(top, box);
      box.style.scrollBehavior = scrollBehavior;
      if (!box.style.length) box.removeAttribute('style');
    }
    // Near the end the browser cannot get a heading up to the top. Then it stops where its line is.
    const next = known[known.indexOf(row) + 1];
    if (next) to = Math.min(to, Math.max(Math.ceil(row.mark), next.mark - TURN));
    // The title is the top of the page, with what stands above it.
    if (row === known[0] && to < 2 * LINE) to = 0;
    travel(Math.max(0, to), row);
    if (mode === 'pill' || wasKey || isTouch) show(false);
  }

  /*
    The smooth scrolling of a browser takes 200 ms for a whole page in Safari, and 700 in Chrome. This
    takes as long as the way is far, and whoever scrolls on the way takes over.
  */
  let trip: AbortController | undefined;
  function travel(to: number, row: Row) {
    const from = scroller.scrollTop;
    const way = Math.abs(to - from);
    const answer = time(0);
    const arrive = () => {
      rest = { row, top: scroller.scrollTop };
    };
    if (!answer || way < 2) {
      jump(to);
      arrive();
      return follow();
    }
    trip = new AbortController();
    const { signal } = trip;
    goal = row;
    follow();
    const clock = play(
      root,
      [],
      answer * Math.min(4.75, 2 + way / 640),
      curveOf(style, 'ease-settle'),
    );
    signal.addEventListener('abort', () => {
      clock.cancel();
      goal = undefined;
      follow();
    });
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
      win.addEventListener(type, () => trip!.abort(), { signal, passive: true, capture: true });
    const step = () => {
      if (signal.aborted) return;
      const { progress } = clock.effect!.getComputedTiming();
      jump(from + (to - from) * (progress ?? 1));
      if (progress === null) {
        arrive();
        return trip!.abort();
      }
      win.requestAnimationFrame(step);
    };
    step();
  }

  // ---- What the page changes.
  let listening: AbortController | undefined;
  let frame = 0;
  let isOther = false;
  /** In the next picture, and for a page that only writes something only if that changes the list. */
  const soon = (isSure = true) => {
    isOther ||= isSure;
    frame ||= win.requestAnimationFrame(() => {
      frame = 0;
      if (read() || isOther) measure();
      isOther = false;
    });
  };
  const sizes = new win.ResizeObserver(() => soon());
  const changes = new win.MutationObserver((records) => {
    // Something new in the box that scrolls has a size of its own.
    if (!isPage && records.some(({ target }) => target === scroller)) {
      listen(scroller);
      soon();
    }
    if (records.some(({ target }) => !root.contains(target) || written?.contains(target)))
      soon(false);
  });
  function listen(box: HTMLElement) {
    listening?.abort();
    // Safari forgets what AbortSignal.any() returns, so the end of the rail says it to this one too.
    listening = new AbortController();
    const { signal } = listening;
    scroller = box;
    isPage = box === (doc.scrollingElement ?? doc.documentElement);
    const place = isPage ? doc : box;
    const passive = { signal, passive: true };
    place.addEventListener('scroll', follow, passive);
    place.addEventListener('pointermove', (event) => feel(event as PointerEvent), passive);
    (isPage ? doc.documentElement : box).addEventListener('pointerleave', () => feel(), passive);
    sizes.disconnect();
    for (const one of new Set([box, ...(isPage ? [doc.body] : box.children), list, root]))
      sizes.observe(one);
  }

  root.setAttribute('data-instant', '');
  read();
  measure();
  // All of the page, because the text itself can be replaced.
  changes.observe(tree, {
    childList: true,
    subtree: true,
    characterData: true,
    attributeFilter: ['id', 'hidden', 'href'],
  });
  // A name that was given here is new to the browser, so the address did not lead to it yet.
  const asked = known.find(
    ({ head }) => named.has(head) && !met.has(head) && head.id === plain(win.location.hash),
  );
  for (const head of named) met.add(head);
  if (asked && !scroller.scrollTop) asked.head.scrollIntoView({ behavior: 'instant' });
  win.addEventListener('resize', () => soon(), { signal });
  root.addEventListener('fui:refresh', () => soon(), { signal });
  const looks = new win.MutationObserver(() => soon());
  looks.observe(root, {
    attributeFilter: [
      'data-article',
      'data-headings',
      'data-placement',
      'data-layout',
      'data-face',
    ],
  });

  return () => {
    life.abort();
    listening?.abort();
    trip?.abort();
    clearTimeout(timer);
    win.cancelAnimationFrame(frame);
    for (const one of [sizes, changes, looks]) one.disconnect();
    for (const { node } of rows) release(node);
    for (const head of named) head.removeAttribute('id');
    pill.remove();
    if (!written) list.remove();
    list.removeAttribute('data-long');
    if (!hadLabel) root.removeAttribute('aria-label');
    if (!hadId) root.removeAttribute('id');
    clean(root, painted);
    for (const name of ['ready', 'mode', 'open', 'out', 'away', 'instant'])
      delete root.dataset[name];
  };
}
