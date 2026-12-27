import { byKey } from '../by-key.js';
import { made } from '../enhance.js';
import { isStill, play, timeOf } from '../motion.js';
import { numberLooks, numbersOf } from '../number-text.js';
import { part } from '../part.js';
import { dialText } from './dial-text.js';
import { levelOf } from './meter.js';

const svg = 'http://www.w3.org/2000/svg';
// The decimals of a place: of the needle, of the ring and of the numbers around it, which have fewer
// steps. To write the same place again costs nothing.
const steps = { i: 4, svg: 3, span: 2 };

/**
 * What React writes by itself: the ring twice, for the ticks that are lit and for the others, and the
 * needle. They have no data-part, because a browser needs twice as long for the style of one that has,
 * and these get a new one in every frame.
 */
function drawFace(doc: Document) {
  const face = made(part(doc, 'span', 'face'));
  face.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 2; i++) {
    const ring = face.appendChild(doc.createElementNS(svg, 'svg'));
    ring.append(doc.createElementNS(svg, 'circle'), doc.createElementNS(svg, 'circle'));
  }
  face.append(doc.createElement('i'));
  return face;
}

/**
 * Shows the native meter in it as a dial. A new value is written at once. Then the needle goes there,
 * and the number counts along.
 */
export function enhanceDial(root: HTMLElement) {
  const meter = root.querySelector('meter')!;
  if (!meter) return () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const said = root.querySelector<HTMLElement>('[data-part="value"]');
  const number = said?.querySelector('b');
  // React has one from the server.
  const drawn = root.querySelector<HTMLElement>(':scope > [data-part="face"]');
  const face = drawn ?? drawFace(doc);
  if (!drawn) root.prepend(face);

  // The needle ends at its range. The number says how far the value went over it.
  // What is not a number, such as NaN, is what the browser makes of it.
  const valueOf = () => {
    const value = parseFloat(meter.getAttribute('value')!);
    return Number.isFinite(value) ? value : meter.value;
  };
  const shareOf = (value: number) => {
    const { min, max } = meter;
    return max > min ? Math.max(0, Math.min((value - min) / (max - min), 1)) : 0;
  };

  // In the units of the meter, and `speed` in those of a millisecond.
  let to = valueOf();
  let at = to;
  let light = to; // What lights up the ticks. It follows the needle.
  let speed = 0;
  let frame = 0;
  let last = -Infinity;
  let isAlone = true; // The one before it was a while ago.
  let most = 0; // The characters of the longest number so far, so the number keeps its size.
  let times: number[] | undefined;
  let isRising = false;
  let isSeen = false;

  const wordsOf = (text = '') => said?.textContent.trim().replace(/\s+/g, ' ') || text;
  let words = wordsOf();
  /** Writes what is true now. What stands there already stays, so nothing is taken from React. */
  function write(value: number) {
    const { min, max } = meter;
    const parts = Number(root.dataset.scale ?? 0);
    const { text, count, marks, chars } = dialText(numbersOf(root), { value, min, max }, parts);
    root.style.setProperty('--_place', String(Number(shareOf(value).toFixed(4))));
    most = Math.max(most, chars);
    root.style.setProperty('--_chars', String(most));
    const level = levelOf(meter);
    if (level) root.dataset.level = level;
    else delete root.dataset.level;
    if (number && number.textContent !== text) number.textContent = text;
    // A page can have words of its own for a screen reader, and then they are up to the page.
    const heard = meter.getAttribute('aria-valuetext');
    const next = wordsOf(text);
    if (!heard || heard === words) meter.setAttribute('aria-valuetext', next);
    words = next;
    face.style.setProperty('--_parts', String(parts));
    const old = face.querySelectorAll('span');
    for (let i = 0; i < Math.max(marks.length, old.length); i++) {
      if (!marks[i]) {
        old[i]!.remove();
        continue;
      }
      const mark = old[i] ?? face.appendChild(doc.createElement('span'));
      if (mark.textContent !== marks[i]) mark.textContent = marks[i]!;
      mark.style.setProperty('--_p', String(i / parts));
    }
    return count;
  }
  let count = write(to);

  function show() {
    for (const { style, localName } of face.children as HTMLCollectionOf<HTMLElement>) {
      const digits = steps[localName as keyof typeof steps];
      style.setProperty('--_dial-at', shareOf(at).toFixed(digits));
      if (localName === 'svg') style.setProperty('--_dial-was', shareOf(light).toFixed(digits));
    }
    // The needle goes a little past its value. The number does not.
    const text = count(isRising ? Math.min(at, to) : Math.max(at, to));
    if (number && number.dataset.count !== text) number.dataset.count = text;
  }
  function rest() {
    win.cancelAnimationFrame(frame);
    frame = speed = 0;
    at = light = to;
    for (const { style } of face.children as HTMLCollectionOf<HTMLElement>) {
      style.removeProperty('--_dial-at');
      style.removeProperty('--_dial-was');
    }
    delete number?.dataset.count;
  }
  /**
   * The needle is on a spring. It touches its goal after the first of the times, goes one or two
   * percent of the way past it, and rests at about twice that time. It keeps its speed, so a new value
   * on the way bends its path and does not break it.
   */
  function step(now: number) {
    if (!times) {
      // Asked in the frame and not before, so dials that change together ask for one new style.
      const list = win.getComputedStyle(face).transitionDuration;
      times = [0, 1, 2].map((i) => timeOf(list, i));
      // Also where the page has set a time of its own.
      if (isStill(face)) times[0] = 0;
    }
    const [reach, lag, fade] = times as [number, number, number];
    if (!reach) {
      rest();
      // With less motion nothing travels, and what is new comes up in a short fade. For many values,
      // one after the other, that would be a flicker.
      if (isAlone) play(face, { opacity: [0.3, 1] }, fade, 'ease-out');
      return;
    }
    const time = Math.max(0, now - last);
    last = now;
    const slow = 3.33 / reach;
    const swing = 2.5 / reach;
    const away = at - to;
    const push = (speed + slow * away) / swing;
    const [cos, sin] = [Math.cos(swing * time), Math.sin(swing * time)];
    const left = Math.exp(-slow * time);
    at = to + left * (away * cos + push * sin);
    speed = left * ((push * swing - away * slow) * cos - (away * swing + push * slow) * sin);
    light = at + (light - at) * Math.exp(-time / lag);
    const near = (meter.max - meter.min || 1) / 2000;
    if (!isSeen || Math.abs(at - to) + Math.abs(speed) * reach < near) return rest();
    show();
    frame = win.requestAnimationFrame(step);
  }

  const observer = new MutationObserver((changes) => {
    const next = valueOf();
    if (changes.some(({ attributeName }) => attributeName !== 'value')) most = 0;
    count = write(next);
    if (next === to) return;
    to = next;
    isRising = at < to;
    if (!isSeen || byKey()) return rest();
    times = undefined;
    // It is still where it was, until the next frame.
    show();
    if (frame) return;
    const now = win.performance.now();
    isAlone = now - last > 1000;
    last = now;
    frame = win.requestAnimationFrame(step);
  });
  // A page that was saved on the way brings the number of that moment.
  rest();
  observer.observe(meter, { attributeFilter: ['value', 'min', 'max', 'low', 'high', 'optimum'] });
  observer.observe(root, { attributeFilter: ['data-scale', ...numberLooks] });
  // Out of view it is simply there.
  const seeing = new win.IntersectionObserver((all) => (isSeen = all.at(-1)!.isIntersecting));
  seeing.observe(root);
  return () => {
    observer.disconnect();
    seeing.disconnect();
    rest();
    if (!drawn) face.remove();
  };
}
