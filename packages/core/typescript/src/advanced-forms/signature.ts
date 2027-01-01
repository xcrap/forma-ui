import type { Listen } from '../events.js';
import { byKey, followInput } from '../by-key.js';
import { made } from '../enhance.js';
import { focusedIn } from '../focus.js';
import { onInput } from '../form-scope.js';
import { curveOf, play, timeOf } from '../motion.js';
import { forgive, judgeTogether } from '../validation.js';
import { speak } from '../voice.js';
import { word } from '../words.js';
import { inkOf, type Nib, type Spot } from './ink.js';
import { boxOf, SCALE, strokesIn, textOf } from './ink-text.js';
import { partId } from './flyout.js';
import { byFinger, formScope, part, writeInput } from './shared.js';
import { describe, standIn } from './stand-in.js';

/** Pixels of ink that make a signature. Less is a mark that came by chance. */
const ENOUGH = 40;
/** How far ink may hang over the edge of the paper. */
const SOFT = 10;

interface Stroke {
  node: SVGPathElement;
  /** Its shape. */
  path: string;
  /** Where the pen was. A saved stroke does not know it any more. */
  spots?: Spot[];
  nib?: Nib;
}
interface Held extends Required<Omit<Stroke, 'path'>> {
  id: number;
  /** When its last point came, on the clock of the page. */
  seen: number;
}

const { abs, max, min, sign } = Math;
const clamp = (value: number, low: number, high: number) => min(high, max(low, value));
const wayOf = (spots: Spot[]) =>
  spots.reduce(
    (way, { x, y }, i) => way + Math.hypot(x - spots[i - 1]?.x || 0, y - spots[i - 1]?.y || 0),
    0,
  );

/**
 * The input of the page stays in the form and holds the value: a typed name, or the drawing as the
 * text of an SVG. In front of it lie the paper and a text field for those who type.
 */
export function enhanceSignature(root: HTMLElement) {
  const holder = root.querySelector<HTMLInputElement>('input:not([data-part="draft"])')!;
  if (!holder) return () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const paper = made(part(doc, 'div', 'paper'));
  const svg = (name: 'svg' | 'g' | 'path') =>
    doc.createElementNS('http://www.w3.org/2000/svg', name);
  const ink = svg('svg') as SVGSVGElement;
  ink.dataset.part = 'ink';
  ink.dataset.instant = '';
  const sheet = ink.appendChild(svg('g'));
  const draft = part(doc, 'input', 'draft');
  draft.type = 'text';
  draft.id = partId('draft');
  const line = part(doc, 'span', 'line');
  const ruler = part(doc, 'span', 'ruler');
  for (const node of [ink, line, ruler]) node.setAttribute('aria-hidden', 'true');
  paper.append(ink, draft, line, ruler);
  const about = made(part(doc, 'span', 'about'));
  about.id = draft.id + '-about';
  about.hidden = true;
  const tools = made(part(doc, 'div', 'tools'));
  tools.setAttribute('role', 'group');
  const button = (name: string) => {
    const node = part(doc, 'button', name);
    node.type = 'button';
    Object.assign(node.dataset, { fui: 'button', variant: 'ghost', size: 'sm', inset: 'start' });
    tools.append(node);
    return node;
  };
  const [undoing, clearing, turning] = ['undo', 'clear', 'turn'].map(button);

  let strokes: Stroke[] = [];
  let held: Held | undefined;
  let frame = 0;
  // What the page was told last, and whether it still waits for the `change` of a typed name.
  let told: string;
  let unsaid = false;
  let typing = root.dataset.mode === 'type';
  /** Where the line starts on the paper, and how much smaller the drawing is than it was drawn. */
  let at = { x: 0, y: 0, fit: 1 };
  /** Whether the paper has another size than when `at` was counted, because a stroke was under way. */
  let isStale = false;
  /** Whether somebody did something in here last, so a shortcut is meant for it. */
  let mine = false;
  // Signed by somebody before, so a form that starts again does not open it.
  const wasSigned = root.hasAttribute('data-signed');

  const isSigned = () => root.hasAttribute('data-signed');
  const locked = () => holder.matches(':disabled') || holder.readOnly || isSigned();
  const look = (name: string) => Number(win.getComputedStyle(root).getPropertyValue('--_' + name));
  const pathsNow = () => strokes.map(({ path }) => path);
  const say = (node: Node, name: string) => {
    const text = name && word(root, name);
    // Only what is new: Safari drops a click when the words change between press and release.
    if (node.textContent !== text) node.textContent = text;
  };
  const send = (name: string, detail: unknown, cancelable = false) =>
    root.dispatchEvent(new CustomEvent('fui:' + name, { bubbles: true, cancelable, detail }));
  const emit = (type: string) => holder.dispatchEvent(new Event(type, { bubbles: true }));

  function valueNow() {
    const paths = pathsNow();
    if (!paths.length) return draft.value.trim();
    // The way round a stroke is twice as long as the stroke.
    return boxOf(paths).way / 2 / SCALE < ENOUGH ? '' : textOf(paths);
  }
  const stateNow = () => (!told ? 'empty' : strokes.length ? 'drawn' : 'typed');

  /** Tell the page what the field holds now. `done` is false in the middle of a word. */
  function tell(done: boolean) {
    const value = valueNow();
    const isNew = value !== told;
    const before = stateNow();
    told = value;
    if (isNew) {
      writeInput(holder, value);
      emit('input');
    }
    if (done && (isNew || unsaid)) emit('change');
    unsaid = !done;
    render();
    if (isNew) send('signature-change', { value, state: stateNow() });
    if (before !== 'drawn' && stateNow() === 'drawn') speak(draft, word(root, 'drawnLabel'));
  }

  function stroke(path = '') {
    const node = sheet.appendChild(svg('path')) as SVGPathElement;
    node.setAttribute('d', path);
    return node;
  }
  /** Show a value from the page. Of a drawing only the numbers of its strokes are taken over. */
  function show(text: string) {
    told = text;
    unsaid = false;
    held = undefined;
    sheet.replaceChildren();
    const saved = strokesIn(text);
    strokes = (saved ?? []).map((path) => ({ path, node: stroke(path) }));
    const name = saved ? '' : text;
    if (draft.value !== name) draft.value = name;
    place();
  }

  function render(had: unknown = focusedIn(root)) {
    const off = locked();
    const hasInk = Boolean(strokes.length || held);
    const isTyping = !hasInk && Boolean(typing || draft.value);
    describe(root, 'data-state', stateNow());
    root.toggleAttribute('data-ink', hasInk);
    root.toggleAttribute('data-typing', isTyping);
    root.toggleAttribute('data-writing', Boolean(held));
    say(about, hasInk ? (told ? 'drawnLabel' : '') : told ? '' : 'howLabel');
    stand.update(about.id);
    // What was drawn is not written over by a key that was pressed by chance.
    draft.toggleAttribute('readonly', off || hasInk);
    // A finger that wants to draw needs no keyboard over half of the page.
    if (!isTyping && byFinger(root)) draft.inputMode = 'none';
    const asksName = isTyping || (focusedIn(root) === draft && !byFinger(root));
    const hint = off || hasInk ? '' : word(root, asksName ? 'nameLabel' : 'signLabel');
    if (draft.placeholder !== hint) draft.placeholder = hint;

    const hide = (node: Element, isHidden: boolean) => node.toggleAttribute('hidden', isHidden);
    hide(undoing, isSigned() ? root.dataset.signed !== 'undoable' : off || !hasInk);
    hide(clearing, off || !(hasInk || draft.value));
    hide(turning, off || hasInk || Boolean(draft.value));
    say(undoing, 'undoLabel');
    say(clearing, 'clearLabel');
    say(turning, isTyping ? 'drawLabel' : 'typeLabel');
    for (const name of ['aria-label', 'aria-labelledby'])
      describe(tools, name, draft.getAttribute(name));
    // The button that was pressed is gone, so the focus needs a place.
    if (had instanceof win.HTMLElement && had.hidden) {
      const next = isSigned() ? undoing : isTyping ? draft : turning;
      (next.hidden ? draft : next).focus({ preventScroll: true });
    }
    fitName();
    if (byKey()) atOnce();
  }
  /** Ends the fades of what has just come. */
  function atOnce() {
    for (const node of [paper, tools])
      for (const move of node.getAnimations({ subtree: true })) move.finish();
  }
  function sync(reset?: boolean | Event) {
    if (reset === true) {
      typing = root.dataset.mode === 'type';
      if (isSigned() && !wasSigned) reopen();
    }
    // A mark that was not enough is not known to the page, and a reset takes it away as well.
    if (reset === true || holder.value !== told) show(holder.value);
    render();
  }

  /** A typed name is as large as the line allows. It is measured when it, the line or the face is new. */
  function fitName(isNew: unknown = ruler.textContent !== draft.value) {
    if (!isNew) return;
    ruler.textContent = draft.value;
    if (!draft.value) return;
    // Measured at its full size. From a size of nothing, as while it was hidden, no way leads back.
    paper.style.removeProperty('--_most');
    const size = parseFloat(win.getComputedStyle(ruler).fontSize);
    // With a little room for the strokes that hang over.
    const most = (paper.clientWidth * size) / (ruler.offsetWidth + 0.3 * size);
    paper.style.setProperty('--_most', most.toFixed(1) + 'px');
  }
  /**
   * The start of the line stays the start of the drawing. On a narrower paper, as when a phone is
   * turned, it moves over or gets smaller, in the same shape.
   */
  function place() {
    const { clientWidth: width, clientHeight: height } = paper;
    isStale = Boolean(held);
    if (!width || held) return;
    const y = line.offsetTop;
    const isRtl = win.getComputedStyle(root).direction === 'rtl';
    const start = isRtl ? width : 0;
    const paths = pathsNow();
    at = { x: start, y, fit: 1 };
    let moved = '';
    if (paths.length) {
      const box = boxOf(paths);
      const [left, right, top, bottom] = [
        box.left,
        box.left + box.width,
        box.top,
        box.top + box.height,
      ].map((side) => side / SCALE);
      // At its edges the paper gives way a little, so that much is no reason.
      const fit = min(1, (width + 2 * SOFT) / (right - left));
      at.fit = min(fit, (y + SOFT) / -min(top, -1), (height - y + SOFT) / max(bottom, 1));
      const [from, to] = [start + left * at.fit, start + right * at.fit];
      at.x += max(0, -SOFT - from) - max(0, to - width - SOFT);
      // Signed: it goes to the start of the line, in a size that suits the words around it.
      const size = parseFloat(win.getComputedStyle(root).fontSize) * 4.25;
      const scale = clamp(size / ((bottom - top) * at.fit), 0.4, 1);
      const x = isRtl ? width - (at.x + right * at.fit) * scale : -(at.x + left * at.fit) * scale;
      // Ink far above the line, or below it, comes to it.
      const low = bottom * at.fit * scale;
      const down = y - y * scale + clamp(low, -3, 14) - low;
      moved = `translate(${x.toFixed(1)}px, ${down.toFixed(1)}px) scale(${scale.toFixed(3)})`;
    }
    ink.style.transform = isSigned() ? moved : '';
    sheet.setAttribute('transform', `translate(${at.x} ${at.y}) scale(${at.fit / SCALE})`);
  }

  function trace({ node, spots, nib }: Omit<Held, 'id' | 'seen'>, now?: number) {
    const path = inkOf(spots, nib, SCALE, now);
    node.setAttribute('d', path);
    return path;
  }
  /** Every frame draws the whole stroke again, so its last bit can still get better. */
  function paint() {
    frame = 0;
    if (!held) return;
    const last = held.spots.at(-1)!.t;
    // Counted on from the last point, because the clock of events is not always that of the page.
    const now = last + performance.now() - held.seen;
    trace(held, now);
    // A pen that rests lets the ink run, for a moment.
    if (now - last < 220) wake();
  }
  const wake = () => (frame ||= win.requestAnimationFrame(paint));
  /** Where the pen is, counted from the start of the line in the size that was drawn in. */
  function spotsOf(events: PointerEvent[]) {
    const box = paper.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = paper;
    const zoom = box.width / width || 1;
    // A wide stroke turns at the edge, and is not cut there.
    const inside = (value: number, end: number) => {
      const over = value - clamp(value, 0, end);
      return value - over + (sign(over) * SOFT * abs(over)) / (abs(over) + 30);
    };
    return events.map(({ clientX, clientY, timeStamp, pressure }) => ({
      x: (inside((clientX - box.left) / zoom, width) - at.x) / at.fit,
      y: (inside((clientY - box.top) / zoom, height) - at.y) / at.fit,
      t: timeStamp,
      p: pressure,
    }));
  }
  function press(event: PointerEvent) {
    const { pointerType, pointerId } = event;
    const isPen = pointerType === 'pen';
    if (event.button || event.ctrlKey || !event.isPrimary || locked()) return;
    if (typing || draft.value) return;
    // The hand that holds the pen lies on the paper, before the first stroke and between them.
    if (held && (!isPen || held.nib.presses)) return;
    if (pointerType === 'touch' && strokes.some(({ nib }) => nib?.presses)) return;
    held?.node.remove();
    held = undefined;
    event.preventDefault();
    if (!strokes.length) place();
    // On a narrow paper people write smaller, so the line is finer too.
    const fine = clamp(paper.offsetWidth / 440, 0.75, 1);
    held = {
      id: pointerId,
      spots: spotsOf([event]),
      nib: { thin: look('thin') * fine, thick: look('thick') * fine, presses: isPen },
      seen: performance.now(),
      node: stroke(),
    };
    paper.setPointerCapture(pointerId);
    render();
    wake();
  }
  function move(event: PointerEvent) {
    if (held?.id !== event.pointerId) return;
    const all = event.getCoalescedEvents?.() ?? [];
    for (const spot of spotsOf(all.length ? all : [event])) {
      spot.t = max(spot.t, held.spots.at(-1)!.t);
      held.spots.push(spot);
    }
    held.seen = performance.now();
    wake();
  }
  function letGo({ type, pointerId, timeStamp }: PointerEvent) {
    if (held?.id !== pointerId) return;
    const { node, spots, nib } = held;
    held = undefined;
    const last = spots.at(-1)!;
    spots.push({ ...last, t: max(last.t, timeStamp) });
    const way = wayOf(spots);
    const isTap = !strokes.length && way < 5;
    const isLocked = locked();
    // The system took the finger back, as for a swipe from the edge, or it was a tap on the field, or
    // the page has closed the field in the meantime.
    if (isTap || isLocked || (type !== 'pointerup' && way < 12)) {
      node.remove();
      if (isStale) place();
      render();
      if (isTap && !isLocked) draft.focus({ preventScroll: true });
      return;
    }
    strokes.push({ node, spots, nib, path: trace({ node, spots, nib }) });
    if (isStale) place();
    tell(true);
  }

  /** The line goes back the way it came. */
  function undo() {
    if (isSigned()) return reopen();
    const last = strokes.pop();
    if (!last) return;
    takeBack(last);
    startAgain();
  }
  function startAgain() {
    tell(true);
    if (!told) forgive(holder);
  }
  function takeBack({ node, spots, nib }: Stroke) {
    const style = win.getComputedStyle(ink);
    const time = byKey() ? 0 : timeOf(style.transitionDuration, 2);
    if (!time || !spots || !nib) return fade(node);
    // The browser's own clock for the curve, and a frame for each look at it.
    const clock = play(node, { opacity: [1, 1] }, time, curveOf(style, 'ease-settle'));
    clock.onfinish = () => node.remove();
    const step = () => {
      if (!node.isConnected) return;
      const share = clock.effect!.getComputedTiming().progress ?? 1;
      // The curve ends slowly, and a dot would stay behind for that long.
      if (share > 0.97) return clock.finish();
      trace({ node, nib, spots: spots.slice(0, max(2, spots.length * (1 - share))) });
      win.requestAnimationFrame(step);
    };
    step();
  }
  function fade(node: Element) {
    const time = byKey() ? 0 : timeOf(win.getComputedStyle(ink).transitionDuration, 1);
    if (!time) return node.remove();
    play(node, { opacity: 0 }, time, 'ease-out', { fill: 'forwards' }).onfinish = () =>
      node.remove();
  }
  /** It can be signed again. The page may keep it closed. */
  function reopen() {
    if (send('signature-reopen', null, true)) root.removeAttribute('data-signed');
  }

  holder.after(paper);
  paper.after(about);
  const row = root.querySelector(':scope > [data-part="actions"]');
  if (row) row.prepend(tools);
  else root.append(tools);
  root.dataset.enhanced = '';
  const stand = standIn(holder, draft, ['autocomplete', 'enterkeyhint', 'maxlength']);
  const scope = formScope(root, holder, sync);
  const { signal } = scope.options;
  const listen: Listen = (node, type, handler, options) =>
    node.addEventListener(type, handler as EventListener, { signal, ...options });
  show(holder.value);
  render();
  // What comes later fades in. At the start it is there at once.
  atOnce();

  listen(paper, 'pointerdown', press);
  listen(paper, 'pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    listen(paper, type, letGo);
  // Without this an Apple Pencil writes into the text field, and a second tap zooms.
  listen(paper, 'touchmove', (event) => held && event.preventDefault(), { passive: false });
  // The focus stays where it is, so a finger that draws does not close or open a keyboard.
  listen(paper, 'mousedown', (event) => {
    if (event.target === draft) return;
    event.preventDefault();
    // Where a name is typed, all of the paper is the text field.
    if (root.hasAttribute('data-typing') && !locked()) draft.focus({ preventScroll: true });
  });
  listen(tools, 'mousedown', (event) => event.preventDefault());

  listen(undoing, 'click', undo);
  listen(clearing, 'click', () => {
    for (const { node } of strokes) fade(node);
    strokes = [];
    draft.value = '';
    startAgain();
  });
  const turn = () => {
    typing = !typing;
    render();
    if (typing) return draft.focus({ preventScroll: true });
    // The hint is the one for a hand again, and a phone closes its keyboard.
    forgive(holder);
    draft.blur();
  };
  listen(turning, 'click', turn);
  // While drawing no pointer gets through to it, so this is a screen reader on a phone.
  listen(draft, 'click', () => typing || draft.readOnly || turn());
  listen(draft, 'input', () => tell(false));
  listen(draft, 'change', () => tell(true));
  for (const type of ['focus', 'blur'] as const) listen(draft, type, () => render());
  // Also where the page hides its own button, as after signing.
  listen(root, 'focusout', ({ target, relatedTarget }) => {
    // React writes the field after the button in it.
    if (!relatedTarget && (target as HTMLElement).hidden) queueMicrotask(() => render(target));
  });
  // Its label, `autofocus` and a script can still give it the focus.
  listen(holder, 'focus', () => draft.focus());
  if (focusedIn(root) === holder) draft.focus();
  onInput(holder, sync, scope.options);
  listen(holder, 'change', sync);
  judgeTogether(root, [holder], signal);

  // A stroke leaves the focus where it was, as in another field, and still Ctrl or Cmd with Z is
  // meant for it, until somebody goes on elsewhere.
  for (const type of ['pointerdown', 'focusin', 'input'] as const)
    listen(doc, type, (event: Event) => (mine = event.composedPath().includes(root)), {
      capture: true,
    });
  listen(doc, 'keydown', (event) => {
    if (event.key.toLowerCase() !== 'z' || event.shiftKey || event.altKey) return;
    if (!(event.metaKey || event.ctrlKey) || event.defaultPrevented) return;
    if (!mine || !strokes.length || locked()) return;
    event.preventDefault();
    undo();
  });

  const measure = () => {
    ink.toggleAttribute('data-instant', true);
    place();
    fitName(true);
  };
  const resized = new win.ResizeObserver(measure);
  resized.observe(paper);
  // The paper of a printer has another width, and the observer does not hear of it.
  listen(win.matchMedia('print'), 'change', measure);
  // A font of the page can arrive when the first letters need it.
  if (doc.fonts) listen(doc.fonts, 'loadingdone', fitName);
  const observer = new win.MutationObserver((changes) => {
    if (changes.some(({ attributeName }) => attributeName === 'data-signed')) {
      followInput(ink);
      place();
    }
    render();
  });
  observer.observe(root, { attributeFilter: ['data-signed'] });
  observer.observe(holder, {
    attributeFilter: ['aria-describedby', 'aria-invalid', 'aria-label', 'required'],
  });
  return () => {
    win.cancelAnimationFrame(frame);
    resized.disconnect();
    observer.disconnect();
    stand.dispose();
    scope.dispose();
    for (const node of [paper, about, tools]) node.remove();
    for (const name of ['enhanced', 'state', 'ink', 'typing', 'writing']) delete root.dataset[name];
  };
}
